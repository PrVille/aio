---
name: quality-check
description: Run the full quality gate (typecheck, tests, format, build) and
  report any failures.
when_to_use: When the user asks to check code quality, run CI locally, verify
  nothing is broken, or before committing.
user-invocable: true
effort: medium
allowed-tools:
  - Bash
---

Run the full project quality gate in this exact order. Stop at the first failure and report it.

1. **Typecheck**: `npm run typecheck` — zero type errors required
2. **Tests**: `npm run test:run` — all tests must pass
3. **Format**: `npm run format:check` — no formatting violations
4. **Build**: `npm run build` — must compile cleanly to dist/

For each step, print whether it passed or failed along with relevant output on failure. After all steps, summarize: how many passed, which failed, and what to fix.
