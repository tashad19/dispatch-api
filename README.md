# Dispatch

Shipment tracking and shipping quotes for Harborline Couriers, in a small zero-dependency TypeScript API.

[![CI](https://github.com/tashad19/dispatch-api/actions/workflows/ci.yml/badge.svg)](https://github.com/tashad19/dispatch-api/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node 22](https://img.shields.io/badge/node-22-339933.svg)](https://nodejs.org/)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=tashad19_dispatch-api&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=tashad19_dispatch-api)

Dispatch is the backend for Harborline Couriers, a fictional regional courier. It tracks parcels through their delivery lifecycle, estimates delivery dates in business days, prices shipments in integer cents and exposes all of it through a minimal JSON API built on `node:http`. It has no runtime dependencies.

## Features

- **Shipment lifecycle**: `created` to `delivered`, with `exception` and `returned` branches. Invalid transitions throw a typed `InvalidTransitionError`.
- **Delivery estimates**: business-day arithmetic that skips weekends and holidays, by service level (economy, standard, express) and zone (1-5).
- **Rate quotes**: weight tiers, zone and service multipliers, fuel surcharge and optional insurance. Money is integer cents and rounds half up.
- **Tracking numbers**: `HL` + 10 digits + Luhn check digit, with generate, validate, normalize and format helpers.
- **Pure router**: request in, response out. Tests call it directly without opening a port.

## Quick start

Requires Node.js 22 or newer.

```bash
npm ci
npm run build
npm start
```

The server listens on `http://127.0.0.1:3000`. Set `PORT` and `HOST` to change that.

## API

| Method | Path                       | Description                                 | Success | Errors   |
| ------ | -------------------------- | ------------------------------------------- | ------- | -------- |
| GET    | `/health`                  | Liveness check                              | 200     |          |
| GET    | `/shipments/:trackingNumber` | Shipment details and scan history         | 200     | 400, 404 |
| POST   | `/quotes`                  | Price a parcel                              | 200     | 400      |

`POST /quotes` takes `weightKg` (number, 0-150), `zone` (integer 1-5), `serviceLevel` (`economy`, `standard` or `express`) and an optional `declaredValue` in integer cents (0-1,000,000). Invalid input returns 400 with a message per field. Malformed JSON returns 400 `invalid_json`; unknown routes return 404 and wrong methods 405.

The in-memory store is seeded with five demo shipments:

| Tracking number | Status             |
| --------------- | ------------------ |
| `HL48291753068` | `delivered`        |
| `HL17509382648` | `in_transit`       |
| `HL60328914571` | `out_for_delivery` |
| `HL33184209758` | `exception`        |
| `HL92055673187` | `created`          |

## Example requests

Responses below were captured from a running server.

```bash
curl -s http://127.0.0.1:3000/health
```

```json
{"status":"ok","service":"dispatch-api"}
```

```bash
curl -s http://127.0.0.1:3000/shipments/HL17509382648
```

```json
{"trackingNumber":"HL17509382648","serviceLevel":"express","zone":4,"origin":"Seattle, WA","destination":"Boise, ID","weightKg":0.8,"estimatedDelivery":"2026-12-22","status":"in_transit","history":[{"status":"created","at":"2026-12-18T08:00:00Z","location":"Seattle, WA"},{"status":"picked_up","at":"2026-12-18T14:05:00Z","location":"Seattle, WA"},{"status":"in_transit","at":"2026-12-18T21:30:00Z","location":"Seattle Hub"}]}
```

```bash
curl -s -X POST http://127.0.0.1:3000/quotes \
  -H "Content-Type: application/json" \
  -d '{"weightKg":3.2,"zone":3,"serviceLevel":"express","declaredValue":20000}'
```

```json
{"currency":"USD","serviceLevel":"express","zone":3,"weightKg":3.2,"baseCents":950,"shippingCents":2244,"fuelSurchargeCents":191,"insuranceCents":200,"totalCents":2635}
```

Invalid quote request (HTTP 400):

```bash
curl -s -X POST http://127.0.0.1:3000/quotes \
  -H "Content-Type: application/json" \
  -d '{"weightKg":-1,"zone":7,"serviceLevel":"overnight"}'
```

```json
{"error":"validation_failed","message":"Request body is invalid","fields":{"weightKg":"must be a number greater than 0 and at most 150","zone":"must be an integer from 1 to 5","serviceLevel":"must be one of: economy, standard, express"}}
```

## Project structure

```text
.
├── .github/
│   ├── workflows/ci.yml        CI: install, lint, type check, test
│   ├── CODEOWNERS
│   └── pull_request_template.md
├── src/
│   ├── api/
│   │   ├── router.ts           Pure request handler
│   │   ├── seed.ts             Five demo shipments
│   │   ├── store.ts            In-memory shipment store
│   │   └── validate.ts         POST /quotes validation
│   ├── pricing/rates.ts        Rate quotes in integer cents
│   ├── shipments/
│   │   ├── eta.ts              Business-day delivery estimates
│   │   └── status.ts           Lifecycle and transitions
│   ├── tracking/trackingNumber.ts
│   ├── index.ts                Public API
│   ├── server.ts               node:http wrapper
│   └── types.ts                Service levels and zones
├── tests/                      Vitest suites
├── eslint.config.js
├── tsconfig.json
└── tsconfig.build.json
```

## Shipment lifecycle

```mermaid
stateDiagram-v2
    [*] --> created
    created --> picked_up
    created --> exception
    picked_up --> in_transit
    picked_up --> exception
    in_transit --> out_for_delivery
    in_transit --> exception
    in_transit --> returned
    out_for_delivery --> delivered
    out_for_delivery --> exception
    exception --> in_transit
    exception --> returned
    delivered --> [*]
    returned --> [*]
```

## Scripts

| Script              | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run lint`      | ESLint with zero warnings allowed             |
| `npm run typecheck` | `tsc --noEmit` in strict mode                 |
| `npm test`          | Vitest, one run                               |
| `npm run build`     | Compile `src/` to `dist/`                     |
| `npm start`         | Run the compiled server from `dist/server.js` |

## Contributing

1. Branch from `main` (`git switch -c feat/short-description`).
2. Make your change and add tests for new behavior.
3. Run `npm run lint && npm run typecheck && npm test` locally.
4. Open a pull request. CI must be green before it is merged.

## License

[MIT](LICENSE) (c) 2026 tashad19

---

Dispatch is a sample project maintained for demonstrating automated CI-failure investigation. It's not an actual app.
