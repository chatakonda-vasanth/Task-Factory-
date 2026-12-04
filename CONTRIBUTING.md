# Contributing

Thanks for taking the time to improve ChartSight Task Factory.

## Getting started

Use Node.js 22 or newer. The test suite needs it because Vitest's coverage
reporter uses `Map.groupBy`, which Node 20 lacks; `package.json` declares
`"engines": { "node": ">=22" }`.

```bash
npm ci
cp .env.example .env.local   # add your own GEMINI_API_KEY
npm run dev
```

Never commit a real key. `.env*` files are ignored on purpose; only
`.env.example` is tracked.

## Before opening a pull request

Run the same gates as CI:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test:coverage
npm run build
```

All five must pass. Coverage thresholds (90 % lines, 90 % functions, 85 %
branches) are enforced by `vite.config.ts`; add tests instead of lowering them.
Format your changes with `npm run format`.

## Code conventions

- Strict TypeScript: no `any`, no non-null assertions, explicit return types
  and JSDoc on exported functions.
- Keep functions small; the lint rules cap complexity, nesting, parameters and
  function length.
- No `console.log` in application code.
- Components stay presentational: state and side effects belong in
  `src/composables`.
- Keep the engine (`src/engine`) free of DOM, network and framework imports so
  it stays deterministic and easy to test.
- Reuse the design tokens in `src/styles/tokens.css` instead of hardcoded
  colours, spacing or shadows.
- User-facing copy belongs in constants (for example
  `src/content/methodology.ts`), not hardcoded in templates.

## Tests

- Unit and component tests live in `tests/`, mirroring the `src/` structure.
- Tests that need Node (API and storage helpers) start with
  `// @vitest-environment node`.
- Accessibility tests use `tests/helpers/axe.ts`, which disables the
  colour-contrast rule because jsdom cannot compute rendered colours.

## Reporting issues

Describe the difficulty and seed that reproduce a task, the expected answer,
and what you saw instead. Tasks are deterministic, so seed plus difficulty is
usually enough to reproduce a problem exactly.
