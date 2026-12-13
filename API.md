# API contract (for the server team)

The dashboard calls two read-only JSON endpoints. Set `VITE_API_URL` (e.g.
`https://energy.example.edu`) and the frontend will request
`${VITE_API_URL}/api/...`. When `VITE_API_URL` is empty the built-in mock data is used.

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
