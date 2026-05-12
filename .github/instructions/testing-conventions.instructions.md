---
applyTo: src/__tests__/**
name: testing-conventions
---

## Testing

Tests live in `src/__tests__/` and mirror the `src/` module layout exactly. Flat source files get flat tests; nested source folders keep the same nested test folders. Vitest is configured to pick them up via `vitest.config.ts`.

| Directory | Coverage |
|---|---|
| `src/__tests__/load.test.ts` | `parseYamlFile()`, `loadConfig()` |
| `src/__tests__/render.test.ts` | `renderFrontmatter()`, `renderDocument()`, `normalizeContent()` |
| `src/__tests__/schema.test.ts` | `AIO_SCHEMA` |
| `src/__tests__/utils.test.ts` | `normalizeConfig()` |
| `src/__tests__/validate.test.ts` | `validateSchema()` |
| `src/__tests__/targets/` | `claude.test.ts`, `copilot.test.ts`, `utils.test.ts` |
| `src/__tests__/integration/` | `generate.test.ts` — full pipeline from file load to rendered output |

- Loader tests write temp files via `node:fs/promises` to a `tmpdir` and clean up in `afterEach`.
- Validator, utils, render, and target tests use plain in-memory objects — no file I/O.
- Target tests use Vitest `toMatchSnapshot()` to catch renderer output drift. Run `vitest -u` to update snapshots after intentional changes.
- `generate.test.ts` exercises the full `loadConfig → mergeFragments → normalizeConfig → render*` pipeline end-to-end against committed fixture directories (no temp file creation).
- Keep test fixtures minimal: only the fields needed to exercise the case being tested.

### Integration test fixtures

Committed fixture configs live in `src/__tests__/integration/fixtures/`. Each subdirectory is a self-contained `.ai/` config used by a dedicated `describe` block in `generate.test.ts`:

| Fixture | What it covers |
|---|---|
| `minimal/` | Single global instruction, `targets: [claude]` only. No fragments, agents, or skills. |
| `full/` | All four object kinds, both targets, string-content and array-content fragments, Claude-only agent fields, licensed skill. |
| `agents-and-skills/` | Agents and skills only (no instructions). Array-content fragment merged into agent prompt. Minimal agent with no tools or model. Skill without a license. |

When adding a new scenario, create a new fixture directory and add a corresponding `describe` block — don't add unrelated objects to an existing fixture.
