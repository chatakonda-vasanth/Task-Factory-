# ChartSight Task Factory

A small web application that generates deterministic chart-reading tasks for
multimodal AI models, sends a chart and a question to Gemini through a
server-side endpoint, grades the answer against an independently verified key,
and keeps every graded run in the browser so accuracy can be reviewed.

## Problem statement alignment — Track 2: Visual Task Factory

Track 2 asks for a factory of visual tasks whose answers can be trusted and
whose difficulty can be controlled. ChartSight does exactly that:

| Track 2 requirement                    | How ChartSight answers it                                                                                 |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Tasks are visual                       | The chart is rasterised to a PNG before it is sent; the question text contains no bar values.             |
| Tasks are generated, not hand-labelled | Charts, questions and answers come from a seeded generator.                                               |
| Answers can be verified                | The reference answer is computed from the chart data, never from a model or the image.                    |
| Difficulty is controllable             | Easy (3 bars), medium (5 bars), hard (8 bars in a narrow value band) with question kinds gated per level. |
| Results are measurable                 | Graded runs are stored in IndexedDB, summarised by difficulty and question kind, and exportable.          |

The in-app **Methodology** section explains the same points in plain language;
its copy lives in [`src/content/methodology.ts`](src/content/methodology.ts).

## Features

- Deterministic task generation: same difficulty + seed ⇒ same chart, question, answer and id.
- Three difficulties with 3, 5 or 8 bars and four question kinds (tallest, smallest, difference, total).
- Chart rendered as an accessible SVG, converted to PNG in the browser, and shown as an image so the answer must be read from the chart.
- Single model check ("Ask the AI model") with a correct/incorrect verdict and both answers.
- Batch evaluation over consecutive seeds (5, 10 or 20 tasks, 7 s apart) with progress, cancel, and per-task failure tolerance.
- Every graded run — single or batch — is persisted in IndexedDB and counted by the dashboard.
- Results dashboard: totals, overall accuracy, CSS bars **and** real tables by difficulty and by question kind, plus deletable run history.
- JSON export of the session dataset and of the saved results, built with `Blob` + `URL.createObjectURL`.
- Collapsible methodology section, light/dark colour schemes, keyboard-friendly 44 px targets.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Vue 3 app] -->|SVG chart + question| R[Canvas rasteriser]
    R -->|base64 PNG| API
    UI -->|graded run| IDB[(IndexedDB<br/>chartsight / runs)]
    IDB --> DASH[Results dashboard]
    UI --> DASH
  end
  API[POST /api/evaluate] -->|validate + rate limit| GEM[Gemini generateContent]
  GEM -->|numeric answer| API
  API -->|modelAnswer, model| UI
```

The API key lives only on the server. The browser never sees it, and the PNG
is sent as base64 in the POST body so no secret or payload appears in a URL.

## Folder structure

```
api/
  evaluate.ts              Serverless handler: method check, rate limit, validate, call model
  _lib/                    httpErrors, validateRequest (zod), geminiClient, rateLimit, respond, clientIp, httpTypes
src/
  engine/                  Seeded generator, answers, SVG renderer (no UI imports)
  components/              Presentational Vue components, including MethodologyPanel
  composables/             useTaskFactory, useEvaluation, useBatchEvaluation, useRunHistory
  content/                 Methodology copy
  domain/                  Shared display labels
  evaluation/              Answer grading and SVG → PNG conversion
  export/                  Dataset/results JSON builders and download helper
  services/                API client and the shared rasterise-and-ask task
  stats/                   Accuracy summaries
  storage/                 IndexedDB connection, run records, repository
  styles/                  Design tokens and global primitives
tests/
  a11y/ api/ components/ composables/ content/ engine/ evaluation/ export/ helpers/ services/ stats/ storage/
docs/ARCHITECTURE.md
.github/workflows/ci.yml
```

## How the answer key is verified

1. `generateChartData` draws bar values from a seeded random generator. The same
   difficulty and seed always produce the same values.
2. `generateQuestion` selects bars from that chart; the prompt names categories
   and units but never a value.
3. `computeAnswer` derives the answer from the chart data: the tallest/smallest
   value, the absolute difference of two bars, or the sum of all bars. No image,
   OCR step or model is involved.
4. A test suite re-generates tasks across every difficulty and many seeds and
   asserts that no bar value (and in fact no digit) appears in the question
   text, so the key cannot leak through the prompt.

Because generation is deterministic, anyone can rebuild a task from its seed
and confirm its stored answer.

## Model evaluation modes

ChartSight can ask Gemini to read a chart in two ways.

### Server-side key (default, recommended)

The browser posts the PNG and question to `POST /api/evaluate`. That handler
reads `GEMINI_API_KEY` from the process environment, applies the per-IP rate
limit, validates the payload and calls Gemini. The key never reaches the
browser and is not part of any response. This is the mode to use in production,
including Vercel and the bundled Node server.

### Your own key (static hosting)

A static-only deployment has no `/api/evaluate`, so the button in the **Model
check** section opens **Use your own Gemini key**. The key is sent from the
browser straight to Gemini in the `x-goog-api-key` header, and the chart is sent
as inline base64 data in the request body. Single checks and batch runs both use
this mode once a key is saved. The CSP allows exactly one extra `connect-src`
host, `https://generativelanguage.googleapis.com`; every other directive is
unchanged, and no font, script or stylesheet is loaded from a third-party host.

Create a free key in Google AI Studio, paste it into the panel and press **Save
key**. **Remove key** forgets it immediately.

### Security tradeoff

In user-key mode the key is present in browser memory for the lifetime of the
tab, and it is sent from the browser rather than from a server that holds it
for you. It is kept in a Vue ref only: it is never written to `localStorage`,
`sessionStorage`, IndexedDB, an export file, a log line or an error message, and
it disappears on reload. Any script that manages to run in the page could still
read it, so prefer the server-side route whenever you control the backend. Use a
key created for this purpose and revoke it in Google AI Studio when you are
done.

### Honest limitations of user-key mode

- The per-IP rate limit is a server-side budget; it does not apply when the
  browser calls Gemini directly. Requests count against your own quota.
- The key is lost on every reload, and there is no "remember me" on purpose.
- Batch runs still work, but every task in a batch spends one of your Gemini
  requests.
- Nothing verifies the key before the first request; an invalid key surfaces as
  a typed error in the Model check card.

## Security decisions

- **Key stays server-side.** `GEMINI_API_KEY` is read from `process.env` inside
  `api/` only, sent to Gemini through the `x-goog-api-key` header, and never
  placed in a URL, a response body or a log line.
- **Schema validation.** `zod` validates the request with `strictObject`, so
  unknown fields are rejected. Payload limits: 1 MB PNG (with signature check)
  and 300 characters of question text.
- **Rate limiting.** An in-memory sliding window allows 10 requests per minute
  per client IP and answers 429 with `Retry-After`.
- **Safe errors.** Upstream failures map to typed 502/504 responses; unknown
  errors collapse to a generic 500, so internals stay on the server.
- **Headers and CSP.** `vercel.json` sets `default-src 'self'`, `frame-ancestors
'none'`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` and
  `X-Content-Type-Options: nosniff`. API responses add `Cache-Control: no-store`.
- **No `v-html`.** The SVG reaches the DOM only as an `<img>` data URL, and all
  text is rendered through Vue interpolation.
- **No secrets in the repository.** Every `.env*` file is ignored except
  `.env.example`; `npm audit --omit=dev` reports 0 vulnerabilities.

## Accessibility decisions

- One `h1`, section headings in order, and a skip link to `#main-content`.
- Landmarks: `header`, `main`, `footer`; every panel is a labelled `section`.
- Live regions announce generation, grading and batch progress.
- Charts have descriptive `alt` text generated from the data; the CSS accuracy
  bars are `aria-hidden` and duplicated in real `<table>`s with captions.
- Visible focus rings, 44 px minimum control height, `prefers-reduced-motion`
  support, and light/dark tokens with `color-scheme`.
- Automated checks: axe-core runs against `App`, `ResultsDashboard`,
  `BatchPanel` and `ModelResultCard` in jsdom and must report zero violations.
  Colour contrast is checked manually against the token palette because jsdom
  has no layout engine.

## Testing strategy

```bash
npm run format:check   # Prettier
npm run lint           # ESLint (strict TypeScript + Vue)
npm run typecheck      # vue-tsc --noEmit
npm test               # Vitest, jsdom and node environments
npm run test:coverage  # Vitest + v8 coverage, thresholds enforced
npm run build          # type check + production bundle
```

- Unit tests cover the engine, grading, storage, statistics, exports and API
  helpers.
- Component tests use `@vue/test-utils` and `jsdom`.
- Accessibility tests use `axe-core`.
- Coverage thresholds: **90 % lines, 90 % functions, 85 % branches**. They are
  enforced by `vite.config.ts`; tests are added rather than thresholds lowered.

## Setup

Requirements: Node.js 22 or newer and npm. Node 22 is required because
Vitest's coverage reporter uses `Map.groupBy`, which Node 20 lacks.

```bash
npm ci
cp .env.example .env.local   # then fill in GEMINI_API_KEY
npm run dev                  # http://localhost:5173
```

Environment variables:

| Name             | Required | Default            | Used by                |
| ---------------- | -------- | ------------------ | ---------------------- |
| `GEMINI_API_KEY` | yes      | —                  | `api/evaluate.ts` only |
| `GEMINI_MODEL`   | no       | `gemini-2.5-flash` | `api/evaluate.ts` only |

The Vite dev server serves the UI but not the serverless function: `/api/evaluate`
returns 404 under plain `npm run dev`. Use `vercel dev`, the Node server below,
or a deployment when you need live model calls.

## Deploying to Vercel

1. Import the repository into Vercel; the framework preset is detected as Vite
   (build `npm run build`, output `dist`).
2. Add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) under **Settings →
   Environment Variables** for the environments you deploy. Never commit them.
3. Deploy. `vercel.json` applies the security headers and CSP to every route,
   and `api/evaluate.ts` becomes the `/api/evaluate` function.
4. Open the deployment and run one single check to confirm the key is wired up.

## Deploying with the Node server

For hosts that run a Node process instead of serverless functions:

```bash
npm run build && npm start
```

`npm run build` builds the Vue app into `dist/` and compiles `server/` into
`dist-server/`. `npm start` runs `dist-server/server/index.js`, which serves
the built files with the same security headers as `vercel.json` and forwards
`POST /api/evaluate` through the shared handler. Set `PORT` (default `3000`)
and `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) in the process
environment; on most hosts this is done through their environment-variable or
secret panel, never in the repository.

## Limitations

- **Rate limiting is per instance.** The limiter lives in module memory, so
  parallel serverless instances each get their own budget. A shared store would
  be needed for a hard global limit.
- **Only bar charts.** No line, pie, stacked or time-series charts, and only
  "units" as a unit label.
- **One model family.** The pipeline is written against Gemini's
  `generateContent` API; other providers need an adapter in `api/_lib`.
- **Single check is one sample.** A verdict reflects one answer, not a stable
  estimate of model quality; use a batch for that.
- **Storage is local.** Run history lives in the browser's IndexedDB, is not
  synced, and is lost if site data is cleared. There are no accounts.
- **User-key mode is best effort.** On static hosting the key sits in the tab,
  there is no server-side rate limit, and each request spends the user's own
  Gemini quota (see [Model evaluation modes](#model-evaluation-modes)).
- **Browser-only verification gaps.** IndexedDB is tested with
  `fake-indexeddb`, SVG rasterisation with mocked canvas, and axe-core runs in
  jsdom without colour-contrast analysis.

## License

[MIT](LICENSE)
