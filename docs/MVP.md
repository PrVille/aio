# AI Orchestrator MVP — Detailed Implementation Plan

## Overview

Build an npm package that allows developers to define AI instructions, agents, and skills once in a canonical YAML-based format, then generate platform-specific artifacts for:

- Claude Code
- GitHub Copilot

The tool eliminates duplication between Claude and Copilot configuration ecosystems.

---

# MVP Goal

Ship a CLI package that supports:

- `init`
- `validate`
- `generate`

And handles:

- split YAML files
- imports
- instructions
- agents
- skills
- Claude output
- Copilot output

---

# Phase 1: Lock the MVP Contract

## 1. Define the Canonical Folder Layout

Use `.ai/` as the source of truth.

```text
.ai/
  manifest.yml
  instructions/
  agents/
  skills/
  fragments/
```

### Deliverable

A documented folder contract that users can follow immediately.

### Acceptance Criteria

- The root config path is fixed.
- The structure is simple enough to understand without reading docs.
- It supports growth without becoming one giant YAML file.

---

## 2. Freeze the MVP Schema

Keep the schema intentionally small.

### Canonical Object Kinds

- `instruction`
- `agent`
- `skill`
- `fragment`

### Required Fields by Kind

#### Instruction

- `kind`
- `id`
- `scope`
- `content`

#### Agent

- `kind`
- `id`
- `description`
- `prompt`

#### Skill

- `kind`
- `id`
- `description`
- `content`

#### Fragment

- `kind`
- `id`
- `content`

### Optional Fields

- `name`
- `targets`
- `patterns`
- `tools`
- `allowedTools`
- `model`
- `license`
- `imports`
- `fragments`

### Deliverable

A versioned schema document and machine-validatable schema definition.

### Acceptance Criteria

- Every file can be validated without custom heuristics.
- Unsupported fields fail in strict mode or warn in non-strict mode.

---

# Phase 2: Implement Loading and Composition

## 3. Build YAML Loading

Implement a loader that can:

- parse YAML
- read a file tree recursively
- resolve relative imports
- detect missing files
- detect circular references

### Recommended Approach

Use a depth-first resolver with a visited stack.

### Deliverable

`loadConfig()` that returns a normalized in-memory graph.

### Acceptance Criteria

- A broken import produces a readable error.
- Circular references are detected and reported with file paths.
- The loader preserves source locations for diagnostics.

---

## 4. Add Split-File Discovery

Support both:

1. explicit imports in `manifest.yml`
2. automatic discovery by folder convention

### Example Manifest

```yaml
version: 1

imports:
  - ./instructions/global.yml
  - ./agents/code-reviewer.yml
  - ./skills/git-commit.yml
```

### Deliverable

Import resolver plus optional directory discovery.

### Acceptance Criteria

- Users can start small with one manifest.
- Users can scale to many files without editing a huge registry manually.

---

## 5. Implement Fragments

Fragments are reusable content blocks.

### MVP Fragment Behavior

- fragments can be referenced by `id`
- fragments can be merged into `content`
- fragments are local only
- fragments do not generate output on their own

### Deliverable

A fragment merge step inside the loader pipeline.

### Acceptance Criteria

- Shared content can be reused across multiple instructions, agents, and skills.
- Fragment composition is deterministic.

---

# Phase 3: Validation Engine

## 6. Implement Syntax Validation

This should catch:

- malformed YAML
- invalid top-level kinds
- missing required fields
- duplicate IDs
- invalid import paths
- duplicate file outputs

### Deliverable

`validateSyntax()` and `validateSchema()`.

### Acceptance Criteria

- Validation fails fast.
- Errors point to the exact file and field when possible.
- The CLI exits non-zero on failure.

---

## 7. Implement Compatibility Validation Per Target

Add target-specific checks for Claude and Copilot.

### MVP Validation Rules

- warn on fields that do not map cleanly to both targets
- fail on fields that cannot be rendered for the requested target
- allow target-specific overrides only if explicitly declared

### Deliverable

`validateTargetCompatibility(target)`.

### Acceptance Criteria

- `validate --target claude` and `validate --target copilot` both work.
- Users can see exactly what will be lost or transformed.

---

# Phase 4: Rendering Layer

## 8. Build Output Renderers

Create two renderers:

- `ClaudeRenderer`
- `CopilotRenderer`

### Claude Output Targets

```text
CLAUDE.md

.claude/
  rules/
  agents/
  skills/
```

### Copilot Output Targets

```text
.github/
  copilot-instructions.md
  instructions/
  agents/
  skills/
```

### Deliverable

Target-specific rendering functions with template files.

### Acceptance Criteria

- Generated files match target conventions.
- Re-running generation produces identical results.

---

## 9. Define Mapping Rules

Keep the mapping table small and explicit.

### Instruction Mapping

- canonical global instruction → `CLAUDE.md`
- canonical global instruction → `.github/copilot-instructions.md`
- canonical path instruction → Claude rule file
- canonical path instruction → Copilot instruction file

### Agent Mapping

- canonical agent → Claude subagent file
- canonical agent → Copilot agent file

### Skill Mapping

- canonical skill → Claude `SKILL.md`
- canonical skill → Copilot `SKILL.md`

### Deliverable

A `mapping.md` specification plus implementation.

### Acceptance Criteria

- Every supported canonical field has a defined render path.
- Unsupported target-only fields are either dropped with warnings or rejected in strict mode.

---

# Phase 5: CLI

## 10. Implement `init`

### Output

- `.ai/manifest.yml`
- example instruction file
- example agent file
- example skill file
- example fragment file

### Deliverable

A command that scaffolds the project.

### Acceptance Criteria

- A new repo can be bootstrapped in one command.
- The generated examples are valid and pass validation.

---

## 11. Implement `validate`

### Behavior

- parse config
- resolve imports
- validate schema
- validate target compatibility
- print formatted diagnostics

### Deliverable

A read-only validation command.

### Acceptance Criteria

- clear exit codes
- colored terminal output
- `--strict` mode
- `--target claude|copilot|both`

---

## 12. Implement `generate`

### Behavior

- load config
- validate first
- render targets
- write output atomically
- remove stale generated files if requested

### Deliverable

A generator command that can be used in CI.

### Acceptance Criteria

- output is deterministic
- generated files land in the correct locations
- `--dry-run` shows changes without writing
- `--watch` regenerates on file changes

---

# Phase 6: Tests

## 13. Write Golden Tests First

### Test Cases

- simple global instructions
- path-scoped instructions
- one agent
- one skill
- fragments
- nested imports
- circular import failure
- duplicate ID failure
- Claude output snapshot
- Copilot output snapshot

### Deliverable

Snapshot fixtures for all supported file types.

### Acceptance Criteria

- any change to rendering causes visible diffs
- test suite protects against accidental formatting drift

---

## 14. Add Schema and Compatibility Tests

### Test Types

- unit tests for validators
- unit tests for import resolver
- unit tests for target mapping
- integration tests for full CLI runs

### Deliverable

A CI-ready test suite.

### Acceptance Criteria

- config mistakes are caught before release
- renderers stay aligned with the schema

---

# Phase 7: Packaging and Release

## 15. Publish as an npm Package

### Package Structure

- TypeScript source
- compiled CLI entrypoint
- README
- schema reference
- examples

### Deliverable

A public npm package with executable binary.

### Acceptance Criteria

- installable via `npx`
- usable without local build steps
- includes docs and examples

---

## 16. Add CI Gates

### CI Checks

- lint
- typecheck
- test
- build
- snapshot verification
- sample generate/validate run

### Deliverable

GitHub Actions or equivalent CI pipeline.

### Acceptance Criteria

- PRs cannot merge if generation or validation breaks

---

# Suggested Implementation Order

1. schema and folder layout
2. YAML loader
3. import resolver
4. validation
5. rendering
6. CLI commands
7. snapshots and integration tests
8. packaging and CI
9. docs and examples

---

# MVP Definition of Done

The MVP is done when:

- a user can run `npx aio init`
- edit `.ai/*.yml`
- run `npx aio validate`
- run `npx aio generate`
- see correct Claude and Copilot outputs
- split files, imports, and fragments all work
- invalid configs fail clearly

---

# Recommended First Release Scope

Keep the first release deliberately narrow:

- local filesystem only
- YAML only
- no plugins
- no variables
- no remote imports
- no conditional logic
- no advanced templating

This keeps the tool shippable and reduces the chance of schema churn.
