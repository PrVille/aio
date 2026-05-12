src/types.ts
export type Target = "claude" | "copilot";

export type Kind = "instruction" | "agent" | "skill" | "fragment";

export interface ClaudeOverrides {
  model?: string;
  allowedTools?: string[];
  hooks?: string[];
}

export interface CopilotOverrides {
  tools?: string[];
  chatTools?: string[];
}

export interface TargetOverrides {
  claude?: ClaudeOverrides;
  copilot?: CopilotOverrides;
}

export interface BaseNode {
  kind: Kind;
  id: string;
  description?: string;
  applyTo?: string[];
  content: string;
  targets?: TargetOverrides;
}

export interface InstructionNode extends BaseNode {
  kind: "instruction";
}

export interface AgentNode extends BaseNode {
  kind: "agent";
}

export interface SkillNode extends BaseNode {
  kind: "skill";
}

export interface FragmentNode {
  kind: "fragment";
  id: string;
  content: string;
}

export type Node = InstructionNode | AgentNode | SkillNode | FragmentNode;

export interface Manifest {
  version: number;
  imports?: string[];
}

export interface Project {
  rootDir: string;
  manifest: Manifest;
  nodes: Node[];
}

export interface RenderedFile {
  path: string;
  content: string;
}
src/load/load-project.ts
import fs from "node:fs/promises";
import path from "node:path";
import yaml from "js-yaml";
import type { FragmentNode, Manifest, Node, Project } from "../types.js";

type RawNode = Record<string, unknown> & { kind: string; id: string };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asStringArray(value: unknown): string[] | undefined {
  if (Array.isArray(value) && value.every((v) => typeof v === "string")) {
    return value;
  }
  return undefined;
}

function parseNode(raw: RawNode): Node {
  const kind = raw.kind as Node["kind"];
  const id = asString(raw.id);
  const description = typeof raw.description === "string" ? raw.description : undefined;
  const applyTo = asStringArray(raw.applyTo);
  const content = asString(raw.content);

  const targets = isObject(raw.targets)
    ? {
        claude: isObject(raw.targets.claude)
          ? {
              model: typeof raw.targets.claude.model === "string" ? raw.targets.claude.model : undefined,
              allowedTools: asStringArray(raw.targets.claude.allowedTools),
              hooks: asStringArray(raw.targets.claude.hooks),
            }
          : undefined,
        copilot: isObject(raw.targets.copilot)
          ? {
              tools: asStringArray(raw.targets.copilot.tools),
              chatTools: asStringArray(raw.targets.copilot.chatTools),
            }
          : undefined,
      }
    : undefined;

  if (kind === "fragment") {
    return {
      kind,
      id,
      content,
    } satisfies FragmentNode;
  }

  return {
    kind,
    id,
    description,
    applyTo,
    content,
    targets,
  } as Node;
}

async function loadYamlFile(filePath: string): Promise<unknown> {
  const raw = await fs.readFile(filePath, "utf8");
  return yaml.load(raw);
}

async function resolveImports(rootDir: string, imports: string[], seen = new Set<string>()): Promise<Node[]> {
  const nodes: Node[] = [];

  for (const rel of imports) {
    const abs = path.resolve(rootDir, rel);
    if (seen.has(abs)) {
      throw new Error(`Circular import detected: ${rel}`);
    }

    seen.add(abs);
    const doc = await loadYamlFile(abs);

    if (!isObject(doc)) {
      throw new Error(`Invalid YAML document in ${rel}`);
    }

    if (doc.kind === "fragment") {
      nodes.push(parseNode(doc as RawNode));
      continue;
    }

    if (doc.kind) {
      nodes.push(parseNode(doc as RawNode));
      continue;
    }

    const nestedImports = Array.isArray(doc.imports)
      ? doc.imports.filter((v): v is string => typeof v === "string")
      : [];
    const nestedNodes = Array.isArray(doc.nodes)
      ? doc.nodes.filter(isObject).map((n) => parseNode(n as RawNode))
      : [];

    if (nestedImports.length > 0) {
      nodes.push(...(await resolveImports(rootDir, nestedImports, seen)));
    }

    nodes.push(...nestedNodes);
  }

  return nodes;
}

export async function loadProject(rootDir: string): Promise<Project> {
  const manifestPath = path.join(rootDir, ".ai", "manifest.yml");
  const manifestDoc = (await loadYamlFile(manifestPath)) as Manifest;

  const imports = manifestDoc.imports ?? [];
  const nodes = await resolveImports(path.join(rootDir, ".ai"), imports);

  return {
    rootDir,
    manifest: manifestDoc,
    nodes,
  };
}
src/validate/validate-project.ts
import type { Node, Project } from "../types.js";

export interface ValidationIssue {
  level: "error" | "warning";
  message: string;
  nodeId?: string;
}

export function validateProject(project: Project): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const ids = new Set<string>();

  for (const node of project.nodes) {
    if (ids.has(node.id)) {
      issues.push({
        level: "error",
        nodeId: node.id,
        message: `Duplicate id "${node.id}"`,
      });
    }
    ids.add(node.id);

    if (!node.content || node.content.trim().length === 0) {
      issues.push({
        level: "error",
        nodeId: node.id,
        message: `Node "${node.id}" has empty content`,
      });
    }

    if (node.kind !== "fragment" && node.kind !== "instruction" && node.kind !== "agent" && node.kind !== "skill") {
      issues.push({
        level: "error",
        nodeId: node.id,
        message: `Unknown kind "${(node as Node).kind}"`,
      });
    }

    if (node.kind === "instruction" && Array.isArray(node.applyTo) && node.applyTo.length === 0) {
      issues.push({
        level: "warning",
        nodeId: node.id,
        message: `Instruction "${node.id}" has empty applyTo; it will be treated as global`,
      });
    }
  }

  return issues;
}
src/render/frontmatter.ts
export function toFrontmatter(fields: Record<string, unknown>): string {
  const lines: string[] = ["---"];

  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;

    if (Array.isArray(value)) {
      lines.push(`${key}:`);
      for (const entry of value) {
        lines.push(`  - ${String(entry)}`);
      }
      continue;
    }

    lines.push(`${key}: ${String(value)}`);
  }

  lines.push("---");
  return lines.join("\n");
}
src/targets/claude.ts
import type { Node, RenderedFile } from "../types.js";
import { toFrontmatter } from "../render/frontmatter.js";

function body(content: string): string {
  return content.trim() + "\n";
}

export function renderClaude(nodes: Node[]): RenderedFile[] {
  const files: RenderedFile[] = [];

  for (const node of nodes) {
    if (node.kind === "fragment") continue;

    if (node.kind === "instruction") {
      if (!node.applyTo || node.applyTo.length === 0) {
        files.push({
          path: "CLAUDE.md",
          content: body(node.content),
        });
      } else {
        const fm = toFrontmatter({
          paths: node.applyTo,
          ...(node.targets?.claude?.model ? { model: node.targets.claude.model } : {}),
          ...(node.targets?.claude?.allowedTools ? { "allowed-tools": node.targets.claude.allowedTools } : {}),
          ...(node.targets?.claude?.hooks ? { hooks: node.targets.claude.hooks } : {}),
        });

        files.push({
          path: `.claude/rules/${node.id}.md`,
          content: `${fm}\n\n${body(node.content)}`,
        });
      }
    }

    if (node.kind === "agent") {
      const fm = toFrontmatter({
        description: node.description,
        ...(node.targets?.claude?.model ? { model: node.targets.claude.model } : {}),
        ...(node.targets?.claude?.allowedTools ? { "allowed-tools": node.targets.claude.allowedTools } : {}),
        ...(node.targets?.claude?.hooks ? { hooks: node.targets.claude.hooks } : {}),
      });

      files.push({
        path: `.claude/agents/${node.id}.md`,
        content: `${fm}\n\n${body(node.content)}`,
      });
    }

    if (node.kind === "skill") {
      const fm = toFrontmatter({
        description: node.description,
        ...(node.targets?.claude?.model ? { model: node.targets.claude.model } : {}),
        ...(node.targets?.claude?.allowedTools ? { "allowed-tools": node.targets.claude.allowedTools } : {}),
      });

      files.push({
        path: `.claude/skills/${node.id}/SKILL.md`,
        content: `${fm}\n\n${body(node.content)}`,
      });
    }
  }

  return files;
}
src/targets/copilot.ts
import type { Node, RenderedFile } from "../types.js";
import { toFrontmatter } from "../render/frontmatter.js";

function body(content: string): string {
  return content.trim() + "\n";
}

export function renderCopilot(nodes: Node[]): RenderedFile[] {
  const files: RenderedFile[] = [];

  for (const node of nodes) {
    if (node.kind === "fragment") continue;

    if (node.kind === "instruction") {
      if (!node.applyTo || node.applyTo.length === 0) {
        files.push({
          path: ".github/copilot-instructions.md",
          content: body(node.content),
        });
      } else {
        const fm = toFrontmatter({
          applyTo: node.applyTo.join(", "),
          ...(node.targets?.copilot?.tools ? { tools: node.targets.copilot.tools } : {}),
          ...(node.targets?.copilot?.chatTools ? { chatTools: node.targets.copilot.chatTools } : {}),
        });

        files.push({
          path: `.github/instructions/${node.id}.instructions.md`,
          content: `${fm}\n\n${body(node.content)}`,
        });
      }
    }

    if (node.kind === "agent") {
      const fm = toFrontmatter({
        description: node.description,
        ...(node.targets?.copilot?.tools ? { tools: node.targets.copilot.tools } : {}),
        ...(node.targets?.copilot?.chatTools ? { chatTools: node.targets.copilot.chatTools } : {}),
      });

      files.push({
        path: `.github/agents/${node.id}.agent.md`,
        content: `${fm}\n\n${body(node.content)}`,
      });
    }

    if (node.kind === "skill") {
      const fm = toFrontmatter({
        description: node.description,
        ...(node.targets?.copilot?.tools ? { tools: node.targets.copilot.tools } : {}),
        ...(node.targets?.copilot?.chatTools ? { chatTools: node.targets.copilot.chatTools } : {}),
      });

      files.push({
        path: `.github/skills/${node.id}/SKILL.md`,
        content: `${fm}\n\n${body(node.content)}`,
      });
    }
  }

  return files;
}
src/render/render-project.ts
import type { Project, RenderedFile, Target } from "../types.js";
import { renderClaude } from "../targets/claude.js";
import { renderCopilot } from "../targets/copilot.js";

export function renderProject(project: Project, target: Target | "both" = "both"): RenderedFile[] {
  if (target === "claude") return renderClaude(project.nodes);
  if (target === "copilot") return renderCopilot(project.nodes);
  return [...renderClaude(project.nodes), ...renderCopilot(project.nodes)];
}
src/write/write-files.ts
import fs from "node:fs/promises";
import path from "node:path";
import type { RenderedFile } from "../types.js";

export async function writeFiles(rootDir: string, files: RenderedFile[]): Promise<void> {
  for (const file of files) {
    const abs = path.join(rootDir, file.path);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, file.content, "utf8");
  }
}
src/cli.ts
import { Command } from "commander";
import path from "node:path";
import { loadProject } from "./load/load-project.js";
import { validateProject } from "./validate/validate-project.js";
import { renderProject } from "./render/render-project.js";
import { writeFiles } from "./write/write-files.js";

const program = new Command();

program
  .name("aio")
  .description("Generate Claude and Copilot files from one YAML source")
  .version("0.1.0");

program
  .command("validate")
  .option("-r, --root <dir>", "project root", ".")
  .action(async (opts) => {
    const root = path.resolve(opts.root);
    const project = await loadProject(root);
    const issues = validateProject(project);

    const errors = issues.filter((i) => i.level === "error");
    for (const issue of issues) {
      const prefix = issue.level === "error" ? "ERROR" : "WARN";
      const suffix = issue.nodeId ? ` [${issue.nodeId}]` : "";
      console.log(`${prefix}${suffix}: ${issue.message}`);
    }

    if (errors.length > 0) process.exitCode = 1;
  });

program
  .command("generate")
  .option("-r, --root <dir>", "project root", ".")
  .option("-t, --target <target>", "claude | copilot | both", "both")
  .action(async (opts) => {
    const root = path.resolve(opts.root);
    const project = await loadProject(root);
    const issues = validateProject(project);
    const errors = issues.filter((i) => i.level === "error");

    if (errors.length > 0) {
      for (const issue of issues) {
        const prefix = issue.level === "error" ? "ERROR" : "WARN";
        const suffix = issue.nodeId ? ` [${issue.nodeId}]` : "";
        console.log(`${prefix}${suffix}: ${issue.message}`);
      }
      process.exitCode = 1;
      return;
    }

    const files = renderProject(project, opts.target);
    await writeFiles(root, files);
    console.log(`Generated ${files.length} file(s).`);
  });

program
  .command("init")
  .option("-r, --root <dir>", "project root", ".")
  .action(async (opts) => {
    const root = path.resolve(opts.root);
    const aiDir = path.join(root, ".ai");
    await writeFiles(root, [
      {
        path: ".ai/manifest.yml",
        content: `version: 1
imports:
  - ./instructions/react-rules.yml
  - ./agents/code-reviewer.yml
  - ./skills/git-commit.yml
`,
      },
      {
        path: ".ai/instructions/react-rules.yml",
        content: `kind: instruction
id: react-rules
description: React coding standards
applyTo:
  - src/**/*.tsx
content: |
  Prefer composable components.
  Avoid prop drilling.
`,
      },
      {
        path: ".ai/agents/code-reviewer.yml",
        content: `kind: agent
id: code-reviewer
description: Reviews code for correctness and style
content: |
  You are a code reviewer.
  Focus on correctness, clarity, and maintainability.
targets:
  claude:
    model: opus
  copilot:
    tools:
      - read
      - search
`,
      },
      {
        path: ".ai/skills/git-commit.yml",
        content: `kind: skill
id: git-commit
description: Helps write concise commit messages
content: |
  Turn diffs into concise, conventional commit messages.
`,
      },
      {
        path: ".ai/fragments/shared-style.yml",
        content: `kind: fragment
id: shared-style
content: |
  Use short, direct language.
  Prefer explicit examples.
`,
      },
    ]);
    console.log(`Initialized ${aiDir}`);
  });

await program.parseAsync(process.argv);
src/index.ts
export * from "./types.js";
export * from "./load/load-project.js";
export * from "./validate/validate-project.js";
export * from "./render/render-project.js";
export * from "./write/write-files.js";
export * from "./targets/claude.js";
export * from "./targets/copilot.js";
Example .ai/manifest.yml
version: 1
imports:
  - ./instructions/react-rules.yml
  - ./agents/code-reviewer.yml
  - ./skills/git-commit.yml
Example .ai/instructions/react-rules.yml
kind: instruction
id: react-rules
description: React coding standards
applyTo:
  - src/**/*.tsx
content: |
  Prefer composable components.
  Avoid prop drilling.
Example .ai/agents/code-reviewer.yml
kind: agent
id: code-reviewer
description: Reviews code for correctness and style
content: |
  You are a code reviewer.
  Focus on correctness, clarity, and maintainability.
targets:
  claude:
    model: opus
  copilot:
    tools:
      - read
      - search
Example .ai/skills/git-commit.yml
kind: skill
id: git-commit
description: Helps write concise commit messages
content: |
  Turn diffs into concise, conventional commit messages.
Example generated output
Claude
CLAUDE.md
.claude/rules/react-rules.md
.claude/agents/code-reviewer.md
.claude/skills/git-commit/SKILL.md
Copilot
.github/copilot-instructions.md
.github/instructions/react-rules.instructions.md
.github/agents/code-reviewer.agent.md
.github/skills/git-commit/SKILL.md