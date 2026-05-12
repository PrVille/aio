import type {
  Node,
  GlobalInstructionNode,
  PathInstructionNode,
  AgentNode,
  SkillNode,
} from './types';

export const isGlobalInstruction = (n: Node): n is GlobalInstructionNode =>
  n.kind === 'instruction' && n.scope === 'global';

export const isPathInstruction = (n: Node): n is PathInstructionNode =>
  n.kind === 'instruction' && n.scope === 'path';

export const isAgent = (n: Node): n is AgentNode => n.kind === 'agent';

export const isSkill = (n: Node): n is SkillNode => n.kind === 'skill';
