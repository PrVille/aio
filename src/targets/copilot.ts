import type {
  LoadedConfig,
  File,
  AgentNode,
  GlobalInstructionNode,
  PathInstructionNode,
  SkillNode,
} from '../types';
import { normalizeContent, renderDocument } from '../render';
import { compact, renderTarget } from './utils';
import { TARGET_CONFIGS } from './config';

const renderGlobalInstruction = (node: GlobalInstructionNode): File => ({
  path: TARGET_CONFIGS.copilot.getGlobalInstructionFilePath(),
  content: normalizeContent(node.content),
});

const renderPathInstruction = (instr: PathInstructionNode): File => {
  const { excludeAgent } = instr.targets?.copilot ?? {};
  return {
    path: TARGET_CONFIGS.copilot.getPathInstructionFilePath(instr.id),
    content: renderDocument(
      compact({
        applyTo: instr.applyTo?.join(', '),
        name: instr.name,
        description: instr.description,
        excludeAgent,
      }),
      normalizeContent(instr.content)
    ),
  };
};

const renderAgent = (agent: AgentNode): File => {
  const { model, tools, target, mcpServers, handoffs } = agent.targets?.copilot ?? {};
  return {
    path: TARGET_CONFIGS.copilot.getAgentFilePath(agent.id),
    content: renderDocument(
      compact({
        name: agent.name ?? agent.id,
        description: agent.description,
        tools,
        model,
        target,
        'mcp-servers': mcpServers,
        handoffs,
      }),
      agent.content
    ),
  };
};

const renderSkill = (skill: SkillNode): File => {
  const { allowedTools, license } = skill.targets?.copilot ?? {};
  return {
    path: TARGET_CONFIGS.copilot.getSkillFilePath(skill.id),
    content: renderDocument(
      compact({
        name: skill.id,
        description: skill.description,
        license,
        'allowed-tools': allowedTools,
      }),
      skill.content
    ),
  };
};

export const renderCopilot = (config: LoadedConfig): File[] =>
  renderTarget(config, {
    renderGlobalInstruction,
    renderPathInstruction,
    renderAgent,
    renderSkill,
  });
