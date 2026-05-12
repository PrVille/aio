# AI Orchestrator — Implementation Plan

## Vision

Build an npm package that allows developers to define AI instructions, agents, and skills **once** in a canonical YAML-based format, then generate platform-specific artifacts for:

* [Claude Code](https://code.claude.com/docs/en/claude-directory?utm_source=chatgpt.com)
* [GitHub Copilot Customization](https://copilot-academy.github.io/workshops/copilot-customization/copilot_customization_handbook?utm_source=chatgpt.com)

The tool eliminates duplication between Claude and Copilot configuration ecosystems.

---

# Core Goals

## Primary Goals

* Single source of truth
* Zero duplicated instruction content
* Deterministic generation
* Large-scale composability
* Strong validation
* Extensible architecture
* Vendor-neutral format

---

# Proposed Package Name

Recommended names:

| Name              | Notes             |
| ----------------- | ----------------- |
| `aio` | Most explicit     |
| `ai-infra`        | Concise but broad |
| `promptforge`     | More productized  |
| `agent-config`    | Practical         |
| `cortex-config`   | Brandable         |

Recommended final choice:

```bash
aio
```

---

# Canonical Directory Structure

Instead of `.instructions`, use:

```text
.ai/
```

Why:

* Vendor neutral
* Scales beyond instructions
* Future-proof
* Short and ergonomic

---

# Repository Structure

```text
.ai/
  manifest.yml

  instructions/
    global.yml
    frontend/
      react.yml
    backend/
      api.yml

  agents/
    code-reviewer.yml
    test-planner.yml

  skills/
    git-commit.yml
    markdown/
      format.yml

  fragments/
    shared/
      coding-standards.yml
    prompts/
      review-tone.yml
```

---

# Generated Output

The generator creates:

## Claude Output

```text
.claude/
  agents/
  skills/
  rules/

CLAUDE.md
```

## Copilot Output

```text
.github/
  copilot-instructions.md

  instructions/
  agents/
  skills/
```

---

# CLI Design

## Commands

```bash
npx aio init
npx aio validate
npx aio generate
```

Optional aliases:

```bash
aio init
aio check
aio build
```

---

# Command Responsibilities

## `init`

Creates starter structure.

### Generates

```text
.ai/
  manifest.yml
  instructions/
  agents/
  skills/
  fragments/
```

### Features

* Starter examples
* Example schemas
* Optional target selection
* Optional TypeScript config generation

---

## `validate`

Validates the canonical configuration.

### Validation Layers

#### 1. YAML Validation

* malformed YAML
* invalid anchors
* invalid imports

#### 2. Schema Validation

* required fields
* invalid types
* duplicate IDs
* unsupported structures

#### 3. Cross-Reference Validation

* missing fragment references
* circular imports
* invalid inheritance

#### 4. Target Compatibility

Checks compatibility with:

* Claude
* Copilot

Examples:

* unsupported frontmatter fields
* incompatible path scopes
* unsupported agent features

---

## `generate`

Generates target-specific files.

### Options

```bash
aio generate
aio generate --target claude
aio generate --target copilot
aio generate --dry-run
aio generate --watch
```

### Responsibilities

* resolve imports
* merge fragments
* normalize schema
* render templates
* write outputs
* preserve deterministic formatting

---

# Canonical Schema

## Manifest

```yaml
version: 1

targets:
  - claude
  - copilot

imports:
  - ./instructions/global.yml
  - ./instructions/frontend/react.yml
  - ./agents/code-reviewer.yml
  - ./skills/git-commit.yml
```

---

# Instruction Schema

```yaml
kind: instruction

id: frontend-react

scope: path

applyTo:
  - "src/**/*.tsx"
  - "src/**/*.ts"

content:
  - "Prefer composable components."
  - "Keep hooks pure."
```

---

# Agent Schema

```yaml
kind: agent

id: code-reviewer

name: Code Reviewer

description: Reviews code for quality and risk.

tools:
  - Read
  - Grep

model: sonnet

prompt: |
  You are a senior code review agent.
```

---

# Skill Schema

```yaml
kind: skill

id: git-commit

name: git-commit

description: Generates concise git commits.

allowedTools:
  - shell

content: |
  Use the diff to create semantic commit messages.
```

---

# Fragment System

Large YAML files eventually become unmaintainable.

The system should support reusable fragments.

---

## Example Fragment

```yaml
kind: fragment

id: coding-standards

content:
  - "Prefer explicit naming."
  - "Avoid side effects."
```

---

## Referencing Fragments

```yaml
kind: instruction

id: backend-api

fragments:
  - shared/coding-standards

content:
  - "Prefer repository pattern."
```

---

# Import Resolution

Support both:

## Explicit Imports

```yaml
imports:
  - ./instructions/global.yml
```

## Auto Discovery

```bash
aio generate --discover
```

Auto-discovers:

```text
.ai/instructions/**/*.yml
.ai/agents/**/*.yml
.ai/skills/**/*.yml
```

---

# Internal Architecture

## Package Structure

```text
packages/aio/
  src/

    cli/

    load/
      yaml-loader.ts
      import-resolver.ts

    validate/
      schema.ts
      compatibility.ts

    transform/
      normalize.ts
      fragments.ts

    render/
      markdown.ts
      frontmatter.ts

    targets/
      claude/
      copilot/

    templates/

  tests/
```

---

# Recommended Tech Stack

| Concern       | Recommendation   |
| ------------- | ---------------- |
| Runtime       | Node.js          |
| Language      | TypeScript       |
| CLI           | Commander or CAC |
| Validation    | Zod              |
| YAML          | yaml             |
| Templates     | Handlebars       |
| File watching | chokidar         |
| Testing       | Vitest           |
| Formatting    | prettier         |

---

# Target Renderers

## Claude Renderer

Responsible for:

* `CLAUDE.md`
* `.claude/agents/*.md`
* `.claude/skills/*/SKILL.md`
* `.claude/rules/*.md`

---

## Copilot Renderer

Responsible for:

* `.github/copilot-instructions.md`
* `.github/instructions/*.instructions.md`
* `.github/agents/*.agent.md`
* `.github/skills/*/SKILL.md`

---

# Generation Pipeline

```mermaid
flowchart LR

A[Load YAML] --> B[Resolve Imports]
B --> C[Validate Schema]
C --> D[Merge Fragments]
D --> E[Normalize Model]
E --> F[Target Renderer]
F --> G[Write Files]
```

---

# Validation Philosophy

Validation should be strict.

Bad configs should fail early.

---

# Example Errors

## Duplicate IDs

```text
ERROR: Duplicate instruction id "frontend-react"
```

## Invalid Import

```text
ERROR: Missing import "./shared/rules.yml"
```

## Unsupported Target Field

```text
WARNING: Field "hooks" unsupported in Copilot target
```

---

# Formatting Guarantees

Generated output should be:

* deterministic
* stable
* prettified
* idempotent

Running generate twice should produce identical files.

---

# Advanced Features (Future)

## Phase 2 Features

### Variables

```yaml
vars:
  language: typescript
```

### Environment Overrides

```yaml
targets:
  claude:
    model: opus
```

### Conditional Rendering

```yaml
when:
  target: claude
```

---

# Watch Mode

```bash
aio generate --watch
```

Behavior:

* watches `.ai/`
* incremental regeneration
* fast validation feedback

---

# CI Integration

## Example GitHub Action

```yaml
- run: npm ci
- run: npx aio validate
- run: npx aio generate
```

---

# Versioning Strategy

Schema should be versioned.

```yaml
version: 1
```

This allows:

* migrations
* backward compatibility
* deprecations

---

# Risks and Design Considerations

## 1. Schema Drift

Claude and Copilot evolve independently.

Mitigation:

* target adapters
* compatibility tests
* schema versioning

---

## 2. Leaky Abstractions

Some features may never map cleanly.

Examples:

* Claude hooks
* Copilot target semantics

Mitigation:

Support target-specific overrides.

---

## 3. Giant Monolithic YAML

Huge single files become unmaintainable.

Mitigation:

* manifest imports
* fragments
* directory discovery

---

# Recommended MVP Scope

Start with:

## MVP Features

* canonical schema
* split YAML support
* imports
* validation
* Claude generation
* Copilot generation
* instructions
* agents
* skills

Avoid initially:

* variables
* plugins
* conditionals
* remote imports

---

# Example User Workflow

## 1. Initialize

```bash
npx aio init
```

## 2. Add Config

```text
.ai/
  instructions/
  agents/
  skills/
```

## 3. Validate

```bash
npx aio validate
```

## 4. Generate

```bash
npx aio generate
```

## 5. Commit Outputs

```bash
git add .claude .github CLAUDE.md
```

---

# Long-Term Vision

Eventually this becomes:

* the Terraform of AI workspace configuration
* a vendor-neutral orchestration layer
* extensible to:

  * Cursor
  * Windsurf
  * OpenAI Agents
  * Continue.dev
  * Aider
  * Roo Code
  * Cline

The key architectural decision is:

> The canonical schema must remain platform-agnostic while target renderers handle vendor-specific translation.

That separation is what prevents duplication and keeps the system maintainable long term.
