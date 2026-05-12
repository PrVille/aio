---
applyTo: src/**
name: src-conventions
---

## TypeScript setup

The project uses `"module": "ESNext"` with `"moduleResolution": "bundler"` and builds with `tsup` (esbuild under the hood). This means:

- Relative imports do **not** use file extensions. Write `import { foo } from './foo'`, not `'./foo.js'` or `'./foo.ts'`.
- Two tsconfig files exist: `tsconfig.json` (IDE + typecheck, covers all of `src/` including `__tests__/`, `noEmit: true`) and `tsconfig.build.json` (referenced by tsup for type info, excludes `src/__tests__/`).
- The `build` script runs `tsup`; the `typecheck` script runs `tsc`. They are independent.

## Module map

| Path | Responsibility |
|---|---|
| `src/types.ts` | All canonical TypeScript types. Infers them from Zod schemas in `validate.ts` via `z.infer<>`. |
| `src/guards.ts` | Type guard predicates: `isGlobalInstruction()`, `isPathInstruction()`, `isAgent()`, `isSkill()`. |
| `src/load.ts` | `parseYamlFile()` — reads one YAML file, returns `ParsedFile`; `loadConfig()` — resolves manifest imports into a flat `LoadedConfig` |
| `src/utils.ts` | `normalizeConfig()` — lowercases IDs, sets `name` defaults |
| `src/render.ts` | `renderDocument()`, `renderFrontmatter()`, `normalizeContent()` — formatting helpers |
| `src/validate.ts` | Zod schemas + `validateSchema()` — structural and cross-object checks, duplicate ID detection, enforces single global instruction |
| `src/schema.ts` | `AIO_SCHEMA` — JSON Schema for `.ai/` YAML files, used by VS Code for hover docs and validation. Must stay in sync with `src/validate.ts` whenever fields are added or removed. |
| `src/targets/utils.ts` | `PartitionedNodes`, `TargetRenderers`, `partitionNodes()`, `renderTarget()`, `compact()` — shared contract and utilities for all renderers |
| `src/targets/claude.ts` | `renderClaude()` — produces `File[]` for `.claude/` output |
| `src/targets/copilot.ts` | `renderCopilot()` — produces `File[]` for `.github/` output |
| `src/cli/index.ts` | Commander entry point, wires commands |
| `src/cli/commands/utils.ts` | `findConfigDir()`, `printDiagnostic()`, `printDiagnostics()` |
| `src/cli/commands/*.ts` | One file per CLI command (`init`, `validate`, `update-schema`, `generate`) |

## Canonical schema

Three object kinds. The `kind` field is the discriminant on the `Node` union.

| Kind | Required fields | Key optional fields |
|---|---|---|
| `instruction` | `kind`, `id`, `scope`, `content` | `applyTo` (required when `scope: path`), `targets`, `description` |
| `agent` | `kind`, `id`, `description`, `content` | `targets` |
| `skill` | `kind`, `id`, `description`, `content` | `targets` |

Per-target overrides live under `targets.claude` and `targets.copilot` on each node. See `src/validate.ts` for the full override schemas.

## Output mapping

### Instructions

| `scope` | Claude | Copilot |
|---|---|---|
| `global` | `.claude/CLAUDE.md` | `.github/copilot-instructions.md` |
| `path` | `.claude/rules/<id>.md` with `paths:` | `.github/instructions/<id>.instructions.md` with `applyTo:` |

Difference: Claude uses `paths: [...]` (list), Copilot uses `applyTo: "glob1, glob2"` (comma-joined string).

### Agents

| Claude | Copilot |
|---|---|
| `.claude/agents/<id>.md` | `.github/agents/<id>.agent.md` |

### Skills

| Claude | Copilot |
|---|---|
| `.claude/skills/<id>/SKILL.md` | `.github/skills/<id>/SKILL.md` |

Both use `allowed-tools` (hyphenated) in frontmatter, not `allowedTools`.

## Key types

```typescript
// The top-level result of loading .ai/
interface LoadedConfig {
  manifest: Manifest;
  nodes: Node[];                    // all loaded instruction/agent/skill nodes
  sourceMap: Map<string, string>;   // node id → source file path (for diagnostics)
}

// What renderers return — one entry per output file
interface File {
  path: string;    // relative to the repo root, forward slashes
  content: string; // complete file content, newline-terminated
}

// What validators return
interface ValidationResult {
  isValid: boolean;
  diagnostics: Diagnostic[];
}

interface Diagnostic {
  level: 'error' | 'warning' | 'info';
  message: string;
  file?: string;    // source YAML file
  nodeId?: string;
  field?: string;
}
```

## Import resolution

`loadConfig(configDir, options?)` supports two modes:

- **Explicit imports** (default): reads only the files listed under `imports:` in `manifest.yml`.
- **Auto-discovery** (`options.discover: true` / `--discover` CLI flag): globs `instructions/**/*.yml`, `agents/**/*.yml`, `skills/**/*.yml` alphabetically.

Circular and duplicate import detection is enforced:
- Importing `manifest.yml` itself → `Circular import detected: manifest.yml imports itself`
- Importing another file that parses as a manifest → `Circular import detected: ... cannot be imported`
- Importing the same path twice → `Duplicate import detected: ...`

## Adding a new target

1. Create `src/targets/<name>.ts` and export `render<Name>` using `renderTarget()` from `src/targets/utils.ts`. Inline the output paths as string literals directly in the renderer.
2. Add `'<name>'` to the `TargetName` union in `src/validate.ts` (the `targetSchema` enum).
3. Wire it into `src/cli/commands/generate.ts`.
4. Add tests in `src/__tests__/targets/<name>.test.ts`.

## Adding a new object kind

1. Add the Zod schema to `src/validate.ts` and add it to `nodeSchema`.
2. Add the inferred type alias to `src/types.ts` via `z.infer<>` and add a type guard to `src/guards.ts`.
3. Handle the new kind in `normalizeConfig()` in `src/utils.ts` if it has an `id` or `name`.
4. Add rendering logic in each target renderer (`src/targets/claude.ts`, `src/targets/copilot.ts`) and update `TargetRenderers` in `src/targets/utils.ts`.
5. Add the example file template to `src/cli/commands/init.ts`.
6. Add the new kind's definition to `AIO_SCHEMA` in `src/schema.ts`.
