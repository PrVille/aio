import { z } from 'zod';
import type {
  targetSchema,
  claudePathInstructionOverridesSchema,
  claudeAgentOverridesSchema,
  claudeSkillOverridesSchema,
  copilotPathInstructionOverridesSchema,
  copilotAgentOverridesSchema,
  copilotSkillOverridesSchema,
  manifestSchema,
  globalInstructionSchema,
  pathInstructionSchema,
  instructionSchema,
  agentSchema,
  skillSchema,
  nodeSchema,
} from './validate';

export type TargetName = z.infer<typeof targetSchema>;
export type ClaudePathInstructionOverrides = z.infer<typeof claudePathInstructionOverridesSchema>;
export type ClaudeAgentOverrides = z.infer<typeof claudeAgentOverridesSchema>;
export type ClaudeSkillOverrides = z.infer<typeof claudeSkillOverridesSchema>;
export type CopilotPathInstructionOverrides = z.infer<typeof copilotPathInstructionOverridesSchema>;
export type CopilotAgentOverrides = z.infer<typeof copilotAgentOverridesSchema>;
export type CopilotSkillOverrides = z.infer<typeof copilotSkillOverridesSchema>;
export type Manifest = z.infer<typeof manifestSchema>;
export type GlobalInstructionNode = z.infer<typeof globalInstructionSchema>;
export type PathInstructionNode = z.infer<typeof pathInstructionSchema>;
export type InstructionNode = z.infer<typeof instructionSchema>;
export type AgentNode = z.infer<typeof agentSchema>;
export type SkillNode = z.infer<typeof skillSchema>;
export type Node = z.infer<typeof nodeSchema>;
export type Kind = Node['kind'];
export type Scope = InstructionNode['scope'];

export interface File {
  path: string;
  content: string;
}

export interface LoadedConfig {
  manifest: Manifest;
  nodes: Node[];
  sourceMap: Map<string, string>;
}

export interface Diagnostic {
  level: 'error' | 'warning' | 'info';
  message: string;
  file?: string;
  nodeId?: string;
  field?: string;
}

export interface ValidationResult {
  isValid: boolean;
  diagnostics: Diagnostic[];
}
