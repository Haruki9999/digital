# API contract (for the server team)

The dashboard calls two read-only JSON endpoints. Set `VITE_API_URL` (e.g.
`https://energy.example.edu`) and the frontend will request
`${VITE_API_URL}/api/...`. When `VITE_API_URL` is empty the dashboard uses the digital twin simulation (`src/api/mock.ts`).

All responses: `Content-Type: application/json`, UTF-8. CORS must allow the
dashboard's origin (GET only).

---

## `GET /api/buildings`

Returns the list of buildings.

```json
[
  { "id": "b7", "name": "Хичээлийн 7-р байр", "computerCount": 160 },
  { "id": "b8", "name": "Хичээлийн 8-р байр", "computerCount": 96 }
]
```

| field           | type   | notes                                         |
|-----------------|--------|-----------------------------------------------|
| `id`            | string | stable id, used as `buildingId` below         |
| `name`          | string | display name (Mongolian)                      |
| `computerCount` | number | number of PCs, pre-fills the savings calculator |

---

## `GET /api/usage`

Query parameters:

| param         | required | example                       | notes                                   |
|---------------|----------|-------------------------------|-----------------------------------------|
| `from`        | yes      | `2025-07-01T00:00:00+08:00`   | ISO 8601, **inclusive**                 |
| `to`          | yes      | `2026-12-12T23:00:00+08:00`   | ISO 8601, **exclusive**                 |
| `granularity` | yes      | `hour` \| `day` \| `month`    | size of each time bucket                |
| `buildingId`  | no       | `b7`                          | omit → all buildings                    |

Response: an array of records, **one record per (time bucket, building, floor)**.
`kwh` is the sum of energy in that bucket.

```json
[
  { "timestamp": "2026-11-01T00:00:00+08:00", "buildingId": "b7", "floor": 1, "kwh": 5321.4 },
  { "timestamp": "2026-11-01T00:00:00+08:00", "buildingId": "b7", "floor": 2, "kwh": 4987.0 }
]
```

| field        | type    | notes                                                                 |
|--------------|---------|-----------------------------------------------------------------------|
| `timestamp`  | string  | ISO 8601 **start** of the bucket, with offset (Asia/Ulaanbaatar, +08:00) |
| `buildingId` | string  | matches `/api/buildings`                                              |
| `floor`      | number? | optional; if present the Analysis page shows a per-floor chart        |
| `roomId`     | string? | optional; currently not displayed                                     |
| `kwh`        | number  | energy in kWh for that bucket (≥ 0)                                    |

Bucketing rules:
- `hour`: bucket starts at `HH:00`.
- `day`: bucket starts at local midnight (UTC+8).
- `month`: bucket starts at the 1st of the month, local midnight.
- If the meter only reports per building, omit `floor`. The frontend sums
  everything per bucket.
- Partial buckets at the edges (e.g. the current month) are fine. The frontend
  treats the current month as "to date".

Errors: return a non-2xx status. The dashboard shows an error state with a
"retry" button.

Typical requests made by the dashboard:

| request                              | used by                   |
|--------------------------------------|---------------------------|
| `granularity=day`, last 18 months    | Overview (incl. SDG section), Analysis (one shared request) |
| `granularity=hour`, last 8 weeks     | Analysis (heatmap, base/peak load) |
| `/api/buildings`                     | all pages                 |

The dashboard always requests all buildings (no `buildingId`) and filters in
the browser, so one response serves every building filter. `granularity=month`
and `buildingId` must still be supported for other clients and future use.

Responses are cached in memory in the browser, so each URL is requested once
per page load. The "↻ Шинэчлэх" button clears the cache.

---

## Light-sensor API (already live)

A separate FastAPI server provides light-sensor data. The dashboard's
**Дижитал ихэр → Мэдрэгч** tab (`/twin?tab=sensors`) reads it. Configure it with `VITE_SENSOR_API_URL`
(currently `http://15.235.162.197:8000`).

### `GET /sensor/get`

Returns **every** sample at once (no query parameters):

```json
[
  { "sensor_name": "sensor_1", "date": "2026-12-12", "time": "16:32:37",
    "building_num": "8", "room_num": "201", "isLightOn": false }
]
```

- `date` / `time` are local time (Asia/Ulaanbaatar), no offset.
- Sensors post a sample every ~7 seconds via `POST /sensor/publish`
  (needs `username` + `token`; used by the sensors only, never by the dashboard).

How the dashboard interprets it (`src/lib/sensor.ts`):
- A sample's state holds until the next sample, but at most **120 s**. Longer
  gaps are shown as "no data" and are not counted.
- Room light is "on" when any sensor in the room is on.
- Estimated energy = on-time × `lightWattsPerSensor` (Settings) per sensor.
- "After hours" = outside weekday `workStartHour`–`workEndHour`, or weekends.

### Requests to the sensor server team

1. **Add time filtering**, e.g. `GET /sensor/get?from=2026-12-12T00:00:00&to=...`.
   The response grows by ~25 000 rows per day (2 sensors × 1 sample / 7 s).
   Without filtering every refresh downloads the full history, which gets slow
   and wasteful. The dashboard refreshes every 5 minutes.
2. **CORS:** currently only `http://localhost:5173` is allowed. Add the
   production origin of the dashboard when it is deployed.
3. **HTTPS:** if the dashboard is served over HTTPS, browsers block calls to an
   `http://` API (mixed content). The API needs HTTPS too.
4. Optionally include a timezone offset in the timestamps.

---

## PC control script API (to be built)

The **Хяналт ба удирдлага → Удирдлага** tab has *Унтраах* (shut down) and
*Асаах* (wake) buttons per room and per building. They call the PC control
script. Configure with `VITE_CONTROL_API_URL`. While it is empty the buttons
are shown but **nothing is sent**; the command log says "Илгээгээгүй".

### `POST /pc/command`

Request body:

```json
{ "action": "shutdown", "building": "8", "room": "201", "delayMinutes": 10 }
```

| field          | type                     | notes                                                         |
|----------------|--------------------------|---------------------------------------------------------------|
| `action`       | `"shutdown"` \| `"wake"` | wake = Wake-on-LAN                                            |
| `building`     | string                   | `"7"` or `"8"` (same as the equipment CSV)                    |
| `room`         | string?                  | room number as in the CSV; **omitted = whole building**       |
| `delayMinutes` | number                   | shutdown only: 0, 5 or 10. Show a warning on the PCs and give users this long to save their work. Always 0 for wake. |

Response `200`:

```json
{ "accepted": true, "affected": 10, "message": "10 PCs scheduled for 18:40" }
```

`accepted: false` or a non-2xx status is shown as "Алдаа" with the message.

### Security – required before connecting

The dashboard has **no login yet**. Anyone who can open the site could press
the buttons. The script server must therefore:

1. Authenticate the caller (e.g. admin login / session cookie, or a reverse
   proxy that only allows the admin network). **Do not put a secret token in
   `VITE_*` variables:** they are compiled into the public JavaScript.
2. Allow only the dashboard's origin in CORS.
3. Log every command (who, when, target) and rate-limit them.
