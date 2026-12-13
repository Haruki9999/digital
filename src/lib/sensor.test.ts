import { describe, expect, it } from 'vitest';
import type { SensorReading } from '../api/types';
import {
  daysWithData,
  fmtDuration,
  groupSeries,
  lightKwh,
  liveState,
  onTime,
  readingTime,
  roomLiveStates,
  toSegments,
  transitions,
  unionOn,
} from './sensor';

const r = (time: string, on: boolean, sensor = 'sensor_1', date = '2026-12-10'): SensorReading => ({
  sensor_name: sensor,
  date,
  time,
  building_num: '8',
  room_num: '201',
  isLightOn: on,
});

// 2026-12-10 is a Thursday.
const at = (time: string, date = '2026-12-10') => readingTime({ date, time });

describe('readingTime', () => {
  it('parses local date + time', () => {
    const d = new Date(at('16:32:37'));
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()]).toEqual([
      2026, 11, 10, 16, 32, 37,
    ]);
  });
  it('accepts HH:MM and fractional seconds, rejects garbage', () => {
    expect(Number.isFinite(at('09:05'))).toBe(true);
    expect(new Date(at('09:05:01.5')).getMilliseconds()).toBe(500);
    expect(readingTime({ date: 'x', time: '10:00:00' })).toBeNaN();
  });
});

describe('groupSeries', () => {
  it('groups per sensor, sorts by time, drops malformed rows', () => {
    const s = groupSeries([r('10:00:10', true), r('10:00:00', false), r('10:00:05', true, 'sensor_2'), r('bad', true)]);
    expect(s.map((x) => x.sensor)).toEqual(['sensor_1', 'sensor_2']);
    expect(s[0].points.map((p) => p.on)).toEqual([false, true]);
  });
});

describe('segments and on-time', () => {
  const pts = groupSeries([
    r('10:00:00', false),
    r('10:00:10', true),
    r('10:00:20', true),
    r('10:00:30', false),
    // 1 hour gap → the "off" state must not be stretched beyond MAX_GAP
    r('11:00:30', true),
  ])[0].points;
  const now = at('11:00:40');

  it('merges equal states and caps long gaps', () => {
    const segs = toSegments(pts, now);
    expect(segs.map((s) => s.on)).toEqual([false, true, false, true]);
    expect((segs[1].end - segs[1].start) / 1000).toBe(20);
    expect((segs[2].end - segs[2].start) / 1000).toBe(120); // capped, not 3600
    expect((segs[3].end - segs[3].start) / 1000).toBe(10); // last sample until now
  });

  it('counts on-time and after-hours time', () => {
    const segs = toSegments(pts, now);
    const [from, to] = [at('00:00:00'), at('23:59:59')];
    expect(onTime(segs, from, to, 8, 18)).toEqual({ total: 30, afterHours: 0 });
    // with a 10:00 work end, everything counts as after-hours
    expect(onTime(segs, from, to, 8, 10).afterHours).toBe(30);
  });

  it('splits a segment that crosses the end of the work day', () => {
    const p = groupSeries([r('17:59:00', true), r('18:00:00', true), r('18:01:00', false)])[0].points;
    const t = onTime(toSegments(p, at('18:02:00')), at('00:00:00'), at('23:59:59'), 8, 18);
    expect(t).toEqual({ total: 120, afterHours: 60 });
  });

  it('weekend time is after-hours', () => {
    const p = groupSeries([r('10:00:00', true, 's', '2026-12-12'), r('10:01:00', false, 's', '2026-12-12')])[0].points;
    const t = onTime(toSegments(p, at('10:02:00', '2026-12-12')), at('00:00:00', '2026-12-12'), at('23:59:59', '2026-12-12'), 8, 18);
    expect(t).toEqual({ total: 60, afterHours: 60 });
  });
});

describe('helpers', () => {
  it('lightKwh = hours × W / 1000', () => expect(lightKwh(3600 * 2, 150)).toBeCloseTo(0.3));
  it('liveState is stale when the last sample is old', () => {
    const p = [{ t: 0, on: true }];
    expect(liveState(p, 60_000).state).toBe('on');
    expect(liveState(p, 10 * 60_000).state).toBe('stale');
    expect(liveState([], 0).state).toBe('stale');
  });
  it('transitions lists only changes', () => {
    const p = [
      { t: 1, on: false },
      { t: 2, on: false },
      { t: 3, on: true },
      { t: 4, on: false },
    ];
    expect(transitions(p).map((x) => x.t)).toEqual([3, 4]);
  });
  it('daysWithData newest first', () => {
    const s = groupSeries([r('10:00:00', true, 's', '2026-12-08'), r('10:00:00', true, 's', '2026-12-12')]);
    expect(daysWithData(s)).toEqual(['2026-12-12', '2026-12-08']);
  });
  it('fmtDuration', () => {
    expect(fmtDuration(45)).toBe('45 сек');
    expect(fmtDuration(12 * 60)).toBe('12 мин');
    expect(fmtDuration(3600 + 5 * 60)).toBe('1 ц 05 мин');
  });
});

describe('unionOn', () => {
  it('merges overlapping on-periods of several sensors, ignores off', () => {
    const u = unionOn([
      [
        { start: 0, end: 10, on: true },
        { start: 10, end: 50, on: false },
      ],
      [
        { start: 5, end: 20, on: true },
        { start: 30, end: 40, on: true },
      ],
    ]);
    expect(u).toEqual([
      { start: 0, end: 20, on: true },
      { start: 30, end: 40, on: true },
    ]);
  });
});

describe('roomLiveStates', () => {
  it('room is on if any sensor is on, stale if all are stale', () => {
    const now = at('10:01:00');
    const series = groupSeries([
      r('10:00:30', false, 's1'),
      r('10:00:30', true, 's2'),
      { ...r('09:00:00', true, 's1'), room_num: '302' },
    ]);
    const m = roomLiveStates(series, now);
    expect(m.get('8-201')).toBe('on');
    expect(m.get('8-302')).toBe('stale');
  });
});
