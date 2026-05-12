# AI Orchestrator

CLI tool that reads canonical YAML from `.ai/` and generates platform-specific AI config files for Claude Code and GitHub Copilot. The core promise: write once, generate for both.

## Commands

```bash
npm run typecheck      # type-check src + tests (tsconfig.json, noEmit)
npm run build          # compile src → dist/ (tsconfig.build.json)
npm run test:run       # run all tests once
npm run test           # run tests in watch mode
npm run format         # prettier over src/ (includes __tests__)
```

The CLI itself, once built:

```bash
node dist/cli/index.js init
node dist/cli/index.js validate
node dist/cli/index.js update-schema
node dist/cli/index.js generate --dry-run
node dist/cli/index.js generate --discover
```

## Architecture

The generation pipeline is strictly linear with no shared mutable state:

```
loadConfig(configDir)
  → validateSchema(config)
  → normalizeConfig(config)
  → renderClaude(config)   → File[]
  → renderCopilot(config)  → File[]
  → writeFiles(files)
```

Each step takes a value and returns a new value. Nothing mutates in place.

## Do's

- Always use `const` arrow functions for all top-level declarations in `src/`: `export const fn = (...): ReturnType => {`. Never use the `function` keyword.
- Always evaluate if the project documentation or the AI instructions should be updated when making changes.

## Don'ts

- Do not edit files under `.claude/`, `.github/`, or any other generated output directory directly. All AI instructions belong in `.ai/`. Run `aio generate` to update the targets from the canonical source.
- Do not add state to renderers. `renderClaude` and `renderCopilot` must be pure functions of their `LoadedConfig` input.
- Do not use `path.join` for `RenderedFile.path` values. Use forward-slash string literals. `path.join` produces backslashes on Windows, which break snapshot comparisons.
- Do not import from `../` across module boundaries (e.g., a target importing from `cli/`). The dependency direction is: `cli → targets → render`, `cli → load → types`, etc.
- Do not add `handlebars` templates unless the template logic genuinely requires conditionals. Simple string interpolation is clearer and easier to test.
- Do not skip validation before generation. The `generate` command always calls `validateSchema` first and exits on error.
