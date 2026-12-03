# Architecture

ChartSight Task Factory is a Vue 3 single-page app with one serverless
function. The engine is a pure TypeScript library; everything else is a thin
layer around it.

```
Browser ──► Vue components ──► composables ──► engine / services / storage
                                              │
                                              └──► POST /api/evaluate ──► Gemini
```

## Module responsibilities

### `src/engine`

Deterministic task generation with no DOM, network or Vue dependency.

| Module                  | Responsibility                                                             |
| ----------------------- | -------------------------------------------------------------------------- |
| `random.ts`             | Seeded PRNG (mulberry32-style) with `shuffle` and `pick`.                  |
| `chartData.ts`          | Difficulty profiles, channel labels, bar values and the chart description. |
| `questions.ts`          | Question kinds per difficulty and prompt construction.                     |
| `answers.ts`            | Reference answer computed from chart data.                                 |
| `renderSvg.ts`          | Self-contained SVG rendering of a chart.                                   |
| `taskFactory.ts`        | Composes the modules into a `TaskPackage` and its deterministic id.        |
| `types.ts`, `errors.ts` | Shared types, difficulty guard and typed errors.                           |

### `src/composables`

Own all reactive state and side effects; components only render props.

| Module                  | Responsibility                                                                 |
| ----------------------- | ------------------------------------------------------------------------------ |
| `useTaskFactory.ts`     | Difficulty/seed input, validation, task generation, session dataset.           |
| `useEvaluation.ts`      | One model check: request, grading, persistence and error handling.             |
| `useBatchEvaluation.ts` | Sequential batches over consecutive seeds, 7 s gap, cancel, failure tolerance. |
| `useRunHistory.ts`      | Loads, adds, deletes and clears persisted runs, with friendly storage errors.  |

### `src/services`

| Module            | Responsibility                                                                     |
| ----------------- | ---------------------------------------------------------------------------------- |
| `evaluateApi.ts`  | `POST /api/evaluate` client: timeout, typed failures, hand-written response guard. |
| `evaluateTask.ts` | Rasterises a task and asks the model; shared by single checks and batches.         |

### `src/storage`

| Module             | Responsibility                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------- |
| `db.ts`            | Lazily opened `chartsight` database (version 1, `runs` store), promise helpers, `StorageUnavailableError`. |
| `runRepository.ts` | `RunRecord` shape, id creation and CRUD over the `runs` store.                                             |
| `runRecord.ts`     | Builds a `RunRecord` from a task and a model evaluation; used by both flows.                               |

### `src/evaluation`, `src/stats`, `src/export`

| Module             | Responsibility                                                               |
| ------------------ | ---------------------------------------------------------------------------- |
| `gradeAnswer.ts`   | Numeric comparison with a 0.01 tolerance; display formatting.                |
| `svgToPng.ts`      | SVG → PNG base64 through an off-screen canvas, with typed conversion errors. |
| `accuracy.ts`      | Totals, accuracy and grouping by difficulty and question kind.               |
| `exportDataset.ts` | Export payload builders and the Blob/object-URL download helper.             |

### `src/components`, `src/content`, `src/domain`, `src/styles`

- `components/` are presentational: props in, events out. `App.vue` wires the
  composables to the header, task panel, three data panels and `MethodologyPanel`.
- `content/methodology.ts` holds the plain-language methodology copy.
- `domain/labels.ts` maps engine enums to display labels.
- `styles/tokens.css` defines every colour, space, radius and type token, with a
  dark-scheme override; `global.css` adds shared primitives (`.card`,
  `.verdict-badge`, `.visually-hidden`, skip link, focus ring).

### `api`

| Module                                  | Responsibility                                                             |
| --------------------------------------- | -------------------------------------------------------------------------- |
| `evaluate.ts`                           | Handler: POST only, rate limit, validate, call Gemini, map errors to JSON. |
| `_lib/validateRequest.ts`               | zod strict schema, base64/PNG checks and payload limits.                   |
| `_lib/geminiClient.ts`                  | Config from env, request body, abort timeout, response parsing.            |
| `_lib/rateLimit.ts`                     | In-memory sliding window per client IP.                                    |
| `_lib/httpErrors.ts`                    | Typed errors and safe HTTP mapping.                                        |
| `_lib/respond.ts`                       | JSON responses with security headers.                                      |
| `_lib/clientIp.ts`, `_lib/httpTypes.ts` | IP extraction and platform-neutral request/response types.                 |

## Data flow of one graded run

1. `useTaskFactory` generates a `TaskPackage` from difficulty + seed.
2. `useEvaluation` calls `evaluateTask`, which rasterises `task.image` and posts
   `{ imageBase64, questionText }` to `/api/evaluate`.
3. The handler validates, rate-limits and forwards the payload to Gemini with
   the API key in a header. Gemini returns `{ "answer": number }`.
4. The handler replies `{ modelAnswer, model }`.
5. `gradeAnswer` compares the answer with the verified key.
6. `createRunRecord` builds a `RunRecord`; `useRunHistory.record` saves it and
   reloads the list, so the dashboard updates immediately.

A batch repeats steps 1–6 for consecutive seeds, waiting 7 s between requests;
a failure is counted, skipped and does not stop the batch.

## Design constraints

- The engine is deterministic and framework-free, so tests can assert exact
  values and the dataset can be regenerated from a seed.
- Secrets stay in `api/`; the client bundle contains no schema library (the
  response guard is hand-written) and no key.
- Storage is local-first: IndexedDB is the only persistence and there is no
  backend database.
