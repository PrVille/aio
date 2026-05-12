import { z } from 'zod';
import type { LoadedConfig, Diagnostic, ValidationResult } from './types';
import { isGlobalInstruction } from './guards';

export const targetSchema = z.enum(['claude', 'copilot']);
export const scopeSchema = z.enum(['global', 'path']);

const handoffSchema = z.object({
  label: z.string().min(1),
  agent: z.string().min(1),
  prompt: z.string().optional(),
  send: z.boolean().optional(),
});

// Claude overrides — one schema per object kind

export const claudePathInstructionOverridesSchema = z.object({
  model: z.string().optional(),
  allowedTools: z.array(z.string()).optional(),
  hooks: z.array(z.string()).optional(),
});

export const claudeAgentOverridesSchema = z.object({
  model: z.string().optional(),
  allowedTools: z.array(z.string()).optional(),
  disallowedTools: z.array(z.string()).optional(),
  maxTurns: z.number().int().positive().optional(),
  skills: z.array(z.string()).optional(),
  handoffs: z.array(handoffSchema).optional(),
  hooks: z.union([z.array(z.string()), z.record(z.unknown())]).optional(),
});

export const claudeSkillOverridesSchema = z.object({
  model: z.string().optional(),
  allowedTools: z.array(z.string()).optional(),
  hooks: z.array(z.string()).optional(),
  whenToUse: z.string().min(1).optional(),
  argumentHint: z.string().min(1).optional(),
  arguments: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]).optional(),
  disableModelInvocation: z.boolean().optional(),
  userInvocable: z.boolean().optional(),
  effort: z.enum(['low', 'medium', 'high', 'xhigh', 'max']).optional(),
  context: z.string().min(1).optional(),
  agent: z.string().min(1).optional(),
  paths: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]).optional(),
  shell: z.enum(['bash', 'powershell']).optional(),
  version: z.string().optional(),
});

// Copilot overrides — one schema per object kind

export const copilotPathInstructionOverridesSchema = z.object({
  excludeAgent: z.enum(['code-review', 'coding-agent']).optional(),
});

export const copilotAgentOverridesSchema = z.object({
  model: z.string().optional(),
  tools: z.array(z.string()).optional(),
  target: z.enum(['vscode', 'github-copilot']).optional(),
  mcpServers: z.record(z.unknown()).optional(),
  handoffs: z.array(handoffSchema).optional(),
});

export const copilotSkillOverridesSchema = z.object({
  allowedTools: z.array(z.string()).optional(),
  license: z.string().optional(),
});

// Per-kind targets schemas

const pathInstructionTargetsSchema = z.object({
  claude: claudePathInstructionOverridesSchema.optional(),
  copilot: copilotPathInstructionOverridesSchema.optional(),
});

const agentTargetsSchema = z.object({
  claude: claudeAgentOverridesSchema.optional(),
  copilot: copilotAgentOverridesSchema.optional(),
});

const skillTargetsSchema = z.object({
  claude: claudeSkillOverridesSchema.optional(),
  copilot: copilotSkillOverridesSchema.optional(),
});

export const manifestSchema = z.object({
  version: z.literal(1),
  targets: z.array(targetSchema).optional(),
  imports: z.array(z.string()).optional(),
});

const baseNodeSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
});

const baseInstructionSchema = baseNodeSchema.extend({
  kind: z.literal('instruction'),
  content: z.union([z.string(), z.array(z.string())]),
  description: z.string().optional(),
});

export const globalInstructionSchema = baseInstructionSchema.extend({
  scope: z.literal('global'),
});

export const pathInstructionSchema = baseInstructionSchema.extend({
  scope: z.literal('path'),
  applyTo: z.array(z.string()).min(1),
  targets: pathInstructionTargetsSchema.optional(),
});

export const instructionSchema = z.discriminatedUnion('scope', [
  globalInstructionSchema,
  pathInstructionSchema,
]);

export const agentSchema = baseNodeSchema.extend({
  kind: z.literal('agent'),
  description: z.string().min(1),
  content: z.string().min(1),
  targets: agentTargetsSchema.optional(),
});

export const skillSchema = baseNodeSchema.extend({
  kind: z.literal('skill'),
  description: z.string().min(1),
  content: z.string().min(1),
  targets: skillTargetsSchema.optional(),
});

export const nodeSchema = z.union([instructionSchema, agentSchema, skillSchema]);

export const validateSchema = (config: LoadedConfig): ValidationResult => {
  const diagnostics: Diagnostic[] = [];
  const seenIds = new Map<string, string>();

  const globalInstructions = config.nodes.filter(isGlobalInstruction);
  if (globalInstructions.length > 1) {
    diagnostics.push({
      level: 'error',
      message: `Only one global instruction is allowed, but ${globalInstructions.length} were found (ids: ${globalInstructions.map((n) => n.id).join(', ')})`,
    });
  }

  for (const node of config.nodes) {
    const sourceFile = config.sourceMap.get(node.id);
    const result = nodeSchema.safeParse(node);

    if (!result.success) {
      for (const issue of result.error.issues) {
        diagnostics.push({
          level: 'error',
          message: `${issue.path.join('.')}: ${issue.message}`,
          file: sourceFile,
          nodeId: node.id,
        });
      }
      continue;
    }

    const existing = seenIds.get(node.id);
    if (existing) {
      diagnostics.push({
        level: 'error',
        message: `Duplicate id "${node.id}" (also defined in ${existing})`,
        file: sourceFile,
        nodeId: node.id,
      });
    } else {
      seenIds.set(node.id, sourceFile ?? '<unknown>');
    }
  }

  return {
    isValid: diagnostics.every((d) => d.level !== 'error'),
    diagnostics,
  };
};
