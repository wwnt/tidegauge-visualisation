# tidegauge-visualisation

Frontend web application for the Tide Gauge Management System, built with **Vue 3 + Vite 8 + TypeScript + Vuetify 4 + Pinia 4 + ECharts 6 + Leaflet**.

## Development

```bash
npm install
npm run dev        # starts Vite dev server on :8080 (proxies /api -> http://localhost:7100)
npm run typecheck  # vue-tsc --noEmit
npm run lint       # ESLint check
npm test           # Vitest unit tests
npm run build      # typecheck + production build into dist/
```

To point the local dev proxy to a remote `tide_server`:

```bash
VITE_PROXY_TARGET=https://oceans.navi-tech.net/api npm run dev
```

## Configuration

- Copy `.env.example` to `.env.local` and set `VITE_MAPBOX_TOKEN` for Mapbox basemap tiles (`.env.local` is gitignored).
- API, WebSocket, sea-height photo, and report base URLs are auto-derived from `window.location` in `src/config/common.ts` (supports root `/` and subpath deployments like `/tide/`). Optional overrides via environment variables:
  - `VITE_API_BASE`
  - `VITE_MAPBOX_TOKEN`
  - `VITE_SEA_HEIGHT_PHOTO_URL`
  - `VITE_REPORT_URL`
- Map defaults live in `src/config/map.ts`.

## Adding a Language

1. Add a new message file under `src/i18n/messages/<code >.ts` following `src/i18n/messages/en.ts`.
2. Register the locale in `src/i18n/index.ts`, `src/plugins/vuetify.ts`, and `src/config/common.ts` (`langs`).
