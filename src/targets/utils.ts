import type {
  AgentNode,
  File,
  GlobalInstructionNode,
  LoadedConfig,
  PathInstructionNode,
  SkillNode,
} from '../types';
import { isAgent, isGlobalInstruction, isPathInstruction, isSkill } from '../guards';

export interface PartitionedNodes {
  globalInstruction: GlobalInstructionNode | undefined;
  pathInstructions: PathInstructionNode[];
  agents: AgentNode[];
  skills: SkillNode[];
}

export const partitionNodes = (config: LoadedConfig): PartitionedNodes => ({
  globalInstruction: config.nodes.find(isGlobalInstruction),
  pathInstructions: config.nodes.filter(isPathInstruction),
  agents: config.nodes.filter(isAgent),
  skills: config.nodes.filter(isSkill),
});

export interface TargetRenderers {
  renderGlobalInstruction: (node: GlobalInstructionNode) => File;
  renderPathInstruction: (instr: PathInstructionNode) => File;
  renderAgent: (agent: AgentNode) => File;
  renderSkill: (skill: SkillNode) => File;
}

export const renderTarget = (config: LoadedConfig, renderers: TargetRenderers): File[] => {
  const { globalInstruction, pathInstructions, agents, skills } = partitionNodes(config);
  return [
    ...(globalInstruction ? [renderers.renderGlobalInstruction(globalInstruction)] : []),
    ...pathInstructions.map(renderers.renderPathInstruction),
    ...agents.map(renderers.renderAgent),
    ...skills.map(renderers.renderSkill),
  ];
};

export const compact = (obj: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(obj).filter(
      ([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0)
    )
  );
