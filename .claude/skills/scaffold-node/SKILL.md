---
name: scaffold-node
description: Create a new .ai/ YAML node (instruction, agent, or skill) and
  register it in the manifest.
when_to_use: When the user wants to add a new instruction, agent, or skill to
  the canonical .ai/ configuration.
argument-hint: <kind> <id>
arguments:
  - "kind: one of instruction, agent, or skill"
  - "id: kebab-case identifier for the new node"
user-invocable: true
effort: low
allowed-tools:
  - Read
  - Write
  - Edit
  - Bash
---

Create a new .ai/ YAML node file and register it in the manifest.

Required arguments:
- kind: one of `instruction`, `agent`, or `skill`
- id: a kebab-case identifier (e.g. `my-feature`)

Steps:
1. Determine the output path:
   - `instruction` → `.ai/instructions/<id>.yml`
   - `agent` → `.ai/agents/<id>.yml`
   - `skill` → `.ai/skills/<id>.yml`

2. Write a valid YAML file with all required fields and meaningful placeholder content:
   - `instruction`: `kind`, `id`, `scope` (ask user: global or path?), `content`, and `applyTo` if scope is path
   - `agent`: `kind`, `id`, `description`, `content`
   - `skill`: `kind`, `id`, `description`, `content`

3. Add the import path to `.ai/manifest.yml` under `imports:`.

4. Run `node dist/cli/index.js validate` to confirm the new node is valid. If validation fails, fix any errors before reporting success.

Ask the user for kind and id if not provided as arguments.
