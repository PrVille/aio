# Executive Summary

Claude Code and GitHub Copilot each support user-provided instructions, agent definitions, and skills, but they use different file conventions. Claude uses a `.claude/` directory (plus top-level `CLAUDE.md`) with Markdown files (often with YAML front matter) for instructions, *subagents* (called “agents” in Claude), and *skills*. Copilot uses a GitHub repo structure with `.github/` directories (`.github/copilot-instructions.md`, `.github/instructions/`, `.github/skills/`, `.github/agents/`) and similar Markdown/YAML formats. For example, both platforms use `SKILL.md` files with YAML front matter (`name`, `description`, etc.) to define skills【6†L78-L86】【29†L574-L582】. However, required/optional fields differ: Claude’s SKILL.md *only recommends* `description` (the `name` defaults to the folder) and supports many optional fields (e.g. `when_to_use`, `arguments`, `allowed-tools`)【26†L360-L368】, whereas Copilot’s SKILL.md **requires** `name` and `description` and allows an optional `license` and `allowed-tools`【29†L574-L582】【29†L663-L671】. Similarly, Claude subagents use YAML front matter (e.g. `name`, `description`, `tools`, `model`, etc.)【22†L455-L463】, while Copilot agents (`.agent.md` files) use largely overlapping fields (`name`, `description`, `tools`, `mcp-servers`, `model`, `target`, etc.)【17†L592-L600】. Instructions also differ: Claude’s `CLAUDE.md` (project or global) has no front matter (just Markdown content) and `.claude/rules/*.md` can be “path-gated” with a `paths` YAML list【34†L122-L130】, whereas Copilot’s repository instructions use `.github/copilot-instructions.md` for global instructions and `.github/instructions/*.instructions.md` with an `applyTo` frontmatter (glob patterns) and optional `excludeAgent`【31†L875-L884】. 

To avoid duplication, we propose defining a **single canonical schema** (e.g. YAML or JSON) that captures all shared fields: a schema with sections for *instructions*, *skills*, and *agents*, each listing fields like `id/name`, `description`, `patterns` (globs), `tools`, `model`, `prompt`/`content`, etc. A script or templating engine can then generate the appropriate Claude and Copilot files from this source. For example, a canonical `skill` entry with `name`, `description`, `license`, `allowed-tools`, and `content` can be rendered into a Claude `SKILL.md` (YAML with those fields, omitting `license`) and a Copilot `SKILL.md` (including `license`). Similarly, a canonical `agent` entry becomes `.claude/agents/NAME.md` and `.github/agents/NAME.agent.md` with mapped fields. We include a detailed comparison table below.

Below, we compare the file conventions (locations, required vs optional fields, formats) for instructions, agents, and skills on both platforms, then propose a unified schema, mapping rules, and example transformations. Finally, we outline tooling and an implementation plan (including CI/templating), plus risks and maintenance notes.

## Comparison of File Conventions

| **Content Type**           | **Claude** (file, format)                                                                                             | **Required (Claude)**                      | **Optional (Claude)**                                          | **GitHub Copilot** (file, format)                                                                                          | **Required (Copilot)**       | **Optional (Copilot)**                    |
|----------------------------|-----------------------------------------------------------------------------------------------------------------------|--------------------------------------------|---------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------------------------------|------------------------------------------|
| **Project Instructions**   | `CLAUDE.md` (project or `~/.claude`); Markdown (loaded each session)【9†L85-L93】                                        | *none* (just Markdown text)                | *none*                                                          | `.github/copilot-instructions.md`; Markdown (repository-level instructions)【12†L843-L851】                                  | *none*                       | *none*                                   |
| **Path-specific Rules**    | `.claude/rules/*.md`; Markdown with YAML front matter: `paths: ["glob",…]` (loads only for matching files)【34†L122-L130】 | `paths` (list of glob patterns)            | *none* (content body only)                                      | `.github/instructions/*.instructions.md`; Markdown with YAML front matter: `applyTo: "glob"`, `excludeAgent` (opt)【31†L875-L884】 | `applyTo` (glob pattern)     | `excludeAgent` (`"cloud-agent"` or `"code-review"`) |
| **Skill**                  | `.claude/skills/<skill>/SKILL.md`; Markdown with YAML front matter【26†L360-L368】                                     | (Recommended) `description`【26†L362-L370】 | `name`, `when_to_use`, `arguments`, `allowed-tools`, `disable-model-invocation`, `user-invocable`, `model`, `effort`, `context`, `paths`, etc.【26†L374-L382】【26†L391-L400】 | `.github/skills/<skill>/SKILL.md`; Markdown with YAML front matter【29†L574-L582】                                              | `name`, `description`        | `license`, `allowed-tools`【29†L574-L582】  |
| **Agent/Subagent**         | `.claude/agents/<agent>.md`; Markdown with YAML front matter【22†L455-L463】                                            | `name`, `description`【22†L455-L463】      | `tools`, `disallowedTools`, `model`, `permissionMode`, `maxTurns`, `skills`, `mcpServers`, `hooks`, `memory`, etc.【22†L460-L469】 | `.github/agents/<agent>.agent.md`; Markdown with YAML front matter【17†L592-L600】                                             | `description`                | `name` (defaults from filename), `tools`, `mcp-servers`, `model`, `target`, etc. |

**Notes:** Table entries combine official docs. For example, Claude’s `SKILL.md` frontmatter is optional except `description` (recommended)【26†L360-L368】, whereas Copilot’s requires both `name` and `description`【29†L574-L582】. Claude subagents need a unique lowercase `name` and `description`【22†L460-L469】; Copilot agents similarly use `description` and may default `name` from filename【17†L592-L600】. File naming differs: Copilot agents use a `.agent.md` suffix, whereas Claude agents use `.md`. The two platforms use largely the same `Markdown + YAML frontmatter` format but with platform-specific fields. 

## Canonical Schema

We propose a single YAML/JSON schema capturing **instructions**, **agents**, and **skills**. Each canonical item includes fields that can be mapped to both platforms. Below is an illustrative example in YAML:

```yaml
instructions:
  - id: project-conventions
    scope: global
    content: |
      - Always run the test suite before committing code.
      - Use 2-space indentation for all files.
  - id: terraform-tests
    scope: path
    patterns:
      - "**/*.tf"
      - "**/*.tfvars"
    content: |
      - Follow Terraform style guidelines: group resources by type.
      - Keep resources minimal; use modules for duplication.

agents:
  - id: code-improver
    description: "Reviews code and suggests improvements."
    tools: ["Read", "Grep"]
    model: "sonnet"
    max_turns: 5
    prompt: |
      You are a code improvement agent. Analyze the code and provide specific feedback.

skills:
  - id: git-commit
    description: "Help with creating commit messages."
    license: "MIT"
    allowed_tools: ["shell"]
    content: |
      When invoked with a list of changes, follow these steps:
      1. Summarize the changes into a concise commit message.
      2. Prefix the message with a JIRA ticket number if present.
```

**Schema fields (types):** 
- **Instructions:** Each entry has an `id` (string), a `scope` (`global` or `path`), `patterns` (list of glob strings, if `scope: path`), and `content` (markdown text or list). 
- **Agents:** Each has `id`, `description` (string), optional lists `tools`, `mcp_servers`, optional strings `model`, `target`, integers `max_turns`, and a `prompt` (markdown). Other fields like `permission_mode`, `initial_prompt`, etc., can be added as needed. 
- **Skills:** Each has `id`, `description`, optional `license`, optional list `allowed_tools`, and a `content` (markdown). Additional fields (e.g. `disable_model_invocation`) could be included if needed.

This canonical format centralizes all content. For example, `instructions[1]` in the YAML above (the terraform rule) would generate both a Claude rule file (with `paths: ["**/*.tf", "**/*.tfvars"]` in its frontmatter) and a Copilot `.instructions.md` file (with `applyTo: "**/*.tf,**/*.tfvars"`). An `agents[0]` entry yields a subagent file and a Copilot `.agent.md` file; a `skills[0]` entry yields the respective SKILL.md files on each platform.

## Mapping Rules and Examples

We map each canonical element to Claude and Copilot artifacts:

- **Global Instructions:** 
  - *Claude:* The `instructions` with `scope: global` become (or append to) `CLAUDE.md` (project or global). Content is copied verbatim. (No frontmatter in Claude.)
  - *Copilot:* The same content goes into `.github/copilot-instructions.md` (Markdown list). 

- **Path-specific Instructions/Rules:** 
  - *Claude:* For each `instructions` with `scope: path`, create a file in `.claude/rules/` named `<id>.md`. The YAML front matter has `paths: [ ... ]` with the canonical `patterns`. 
  - *Copilot:* For each path-scoped instruction, create `.github/instructions/<id>.instructions.md` with front matter `applyTo: "<glob...>"` (comma-joined `patterns`) and `excludeAgent` if specified, followed by the content.

- **Skills:** 
  - *Claude:* For each `skills` entry, create `.claude/skills/<id>/SKILL.md`. The YAML frontmatter includes `name: <id>` (if provided) and `description: ...`; include other boolean/fields like `allowed-tools:` if present in canonical. Omit fields not used by Claude (e.g. `license`). The Markdown body is the `content`. 
  - *Copilot:* Create `.github/skills/<id>/SKILL.md` with YAML frontmatter including `name: <id>`, `description: ...`, `license: ...` (if present), and `allowed-tools:`. Copy the body content. 

- **Agents:** 
  - *Claude:* For each `agents` entry, create `.claude/agents/<id>.md` with YAML frontmatter fields `name:`, `description:`, plus any listed `tools:`, `model:`, etc. The Markdown body is the `prompt`. 
  - *Copilot:* Create `.github/agents/<id>.agent.md` with similar YAML (`description`, `tools`, `mcp-servers`, `model`, `target` if given). The body is the same `prompt` text.

For each mapping, we preserve field semantics. For example, the canonical `allowed_tools` (list) maps to Claude’s `allowed-tools` (YAML) and Copilot’s `allowed-tools`. The canonical `patterns` (list) becomes Claude’s `paths: [...]` or Copilot’s `applyTo: "pat1,pat2"`. 

**Transformation Example:** Suppose we have this canonical skill definition:

```yaml
skills:
  - id: greet-user
    description: "Generates a friendly greeting."
    license: "Apache-2.0"
    allowed_tools: ["shell"]
    content: |
      When asked to greet a user, produce a greeting that includes their name and a positive message.
```

- **Claude output (.claude/skills/greet-user/SKILL.md):**

  ```markdown
  ---
  name: greet-user
  description: Generates a friendly greeting.
  allowed-tools: shell
  ---
  
  When asked to greet a user, produce a greeting that includes their name and a positive message.
  ```

- **Copilot output (.github/skills/greet-user/SKILL.md):**

  ```markdown
  ---
  name: greet-user
  description: Generates a friendly greeting.
  license: Apache-2.0
  allowed-tools: shell
  ---
  
  When asked to greet a user, produce a greeting that includes their name and a positive message.
  ```

Notice Claude’s `SKILL.md` omits `license:` (Claude ignores it) but includes the allowed tool. Copilot’s SKILL.md includes both. This example shows how one canonical entry yields two platform-specific files.

## Sample Generated Files

Below is a concrete example showing canonical definitions and the resulting Claude/Copilot files:

**Canonical YAML (excerpt):**

```yaml
instructions:
  - id: coding-standards
    scope: global
    content: |
      - Always include unit tests for new features.
      - Follow the project style guide for naming variables.

skills:
  - id: bug-triage
    description: "Guidelines for triaging bugs."
    allowed_tools: ["shell"]
    content: |
      Steps for bug triage:
      1. Check if the issue is reproducible locally.
      2. Search code for related logic with grep.
      3. Summarize the bug and propose a fix.

agents:
  - id: test-planner
    description: "Plans test cases for a feature."
    tools: ["Read", "Glob"]
    model: "opus"
    prompt: |
      You are a test planning agent. Given a feature description, list test cases covering edge conditions.
```

**Generated `.claude/` artifacts:**

- **`.claude/CLAUDE.md`** (project-level instructions):
  ```markdown
  - Always include unit tests for new features.
  - Follow the project style guide for naming variables.
  ```

- **`.claude/skills/bug-triage/SKILL.md`:**
  ```markdown
  ---
  name: bug-triage
  description: Guidelines for triaging bugs.
  allowed-tools: shell
  ---
  
  Steps for bug triage:
  1. Check if the issue is reproducible locally.
  2. Search code for related logic with grep.
  3. Summarize the bug and propose a fix.
  ```

- **`.claude/agents/test-planner.md`:**
  ```markdown
  ---
  name: test-planner
  description: Plans test cases for a feature.
  tools: Read, Glob
  model: opus
  ---
  
  You are a test planning agent. Given a feature description, list test cases covering edge conditions.
  ```

**Generated GitHub/Copilot artifacts:**

- **`.github/copilot-instructions.md`:**
  ```markdown
  - Always include unit tests for new features.
  - Follow the project style guide for naming variables.
  ```

- **`.github/skills/bug-triage/SKILL.md`:**
  ```markdown
  ---
  name: bug-triage
  description: Guidelines for triaging bugs.
  allowed-tools: shell
  ---
  
  Steps for bug triage:
  1. Check if the issue is reproducible locally.
  2. Search code for related logic with grep.
  3. Summarize the bug and propose a fix.
  ```

- **`.github/agents/test-planner.agent.md`:**
  ```markdown
  ---
  name: test-planner
  description: Plans test cases for a feature.
  tools: Read, Glob
  model: opus
  ---
  
  You are a test planning agent. Given a feature description, list test cases covering edge conditions.
  ```

This demonstrates how one source yields matching entries: the Claude and Copilot files contain essentially the same instructions, with only syntax/metadata differences.

```mermaid
flowchart LR
    CanonicalData["Canonical YAML/JSON"] -->|generate via scripts/templates| ClaudeOutput[".claude/ + CLAUDE.md + agents + skills"]
    CanonicalData -->|generate via scripts/templates| CopilotOutput[".github/copilot-instructions.md + .github/agents + .github/skills"]
```

## Tooling and Automation

To implement this mapping, we recommend:

- **Canonical Definitions:** Store all instructions, skills, and agents in a single source (YAML/JSON) in the repo. Organize by type (e.g. `agents/`, `skills/`, `instructions/` sections).
- **Templating Scripts:** Write a conversion script (in Python, Node.js, etc.) that reads the canonical file and renders templates for each platform. For example, use [Jinja2](https://jinja.palletsprojects.com/) or [Handlebars/Mustache](https://mustache.github.io/) with Markdown templates. The script can fill YAML frontmatter and content into each template. (Alternatively, a static site generator like [Hugo](https://gohugo.io/) or [Jekyll](https://jekyllrb.com/) might be repurposed.)
- **Schema Validation:** Define a JSON Schema or use a validation library to ensure canonical inputs have required fields. E.g., validate that each skill has `description` and Copilot-specific fields when needed.
- **CI Pipeline:** Integrate the script into a CI workflow (e.g. GitHub Actions). On each commit or push, regenerate `.claude/` and `.github/` directories from the canonical source. Run linting (YAML/Markdown validation) and diff-check to catch unintended changes.
- **Version Control:** Commit generated files or generate on-the-fly? For simplicity, you may commit them (so both Claude and Copilot see them in the repo). Mark some files as auto-generated if desired.
- **Tooling Recommendations:** Use the [gh CLI’s `gh skill validate`](https://docs.github.com/en/copilot/repos-your-organization#gh-skill-validate) or Claude’s CLI (`claude` commands) to check correctness. For example, GitHub CLI can validate Copilot skills and agents; Claude’s CLI has `claude agents list` etc. as sanity checks.
- **File Layout:** Keep a clear project structure. For example:
  ```mermaid
  graph LR
      A[repo root]
      A --> B[canonical.yaml]
      A --> C[.claude/skills/...] 
      A --> D[.claude/agents/...] 
      A --> E[.claude/rules/...] 
      A --> F[.github/copilot-instructions.md]
      A --> G[.github/instructions/...]
      A --> H[.github/skills/...]
      A --> I[.github/agents/...]
  ```
- **Checks and Tests:** Include tests that ensure the generated files match expected patterns (for example, use a JSON Schema or simply assert presence of required keys). You can automate checking that YAML frontmatter is valid by loading it in the script and catching exceptions.

## Implementation Checklist

1. **Define Canonical Schema:** Finalize YAML/JSON structure covering all needed fields (see example above).
2. **Write Conversion Scripts:** Implement mapping logic (choose language: e.g. Python with `PyYAML` and Jinja2).
3. **Create Templates:** Prepare Markdown templates for each file type (`CLAUDE.md`, `SKILL.md`, `*.agent.md`, etc.) that interpolate canonical fields.
4. **Setup CI/CD:** Configure a GitHub Action or other CI job to run the conversion on changes. Commit results or deploy.
5. **Validate Outputs:** Add automated checks (linters, JSON Schema, CLI tools) to ensure compliance (e.g. no missing frontmatter keys).
6. **Document Workflow:** Record how to add or update a skill/agent/instruction in the canonical source so maintainers can follow the pipeline.
7. **Testing:** Write sample canonical entries and verify that the generated Claude and Copilot files work as intended (for instance, load properly in each system).
8. **Review and Iterate:** Peer review the mapping logic to catch edge cases (e.g., special characters in YAML, path patterns).

## Risks and Limitations

- **Feature Mismatch:** Some platform-specific features cannot be fully automated. For example, Claude has many skill fields (like `when_to_use`, `context`, `hooks`) that Copilot doesn’t support, and Copilot has `license` and `target` not in Claude. The canonical schema may need omissions or conditional logic. Some manual adjustments might still be needed for edge cases.
- **Complexity Overhead:** Introducing an orchestration layer adds complexity. Every time Claude or Copilot changes their schema, the conversion logic must be updated. Rigorous tests and documentation are needed to keep this in sync.
- **Security and Trust:** Pre-approving tools (e.g. `allowed-tools: shell`) has security implications【29†L663-L671】; our system should warn or gate such decisions.
- **Maintenance Burden:** Over time, teams must maintain the canonical definitions and conversion scripts. We suggest documenting the process clearly and perhaps versioning the canonical schema.
- **Parsing Differences:** YAML quoting, glob syntax differences, or Markdown nuances might cause subtle bugs. Thorough testing (both by manual code review and automated validation) is essential.
- **Partial Coverage:** This approach handles files managed in git. For user/personal (global) settings (e.g. `~/.claude/`, `~/.copilot/skills`), extra steps may be needed (e.g. install scripts or `gh skill` commands). The orchestration should focus on project-level artifacts; global configs may require manual steps.

By following this approach—centralizing content, programmatically generating each platform’s files, and automating validation—we can maintain consistency between Claude and Copilot customizations and **avoid duplication** of instructions or skills. 

**Sources:** Official docs for Claude Code and GitHub Copilot customizations were used (see sections above)【26†L360-L368】【22†L455-L463】【29†L574-L582】【31†L875-L884】, along with public tutorials and guides on these formats.