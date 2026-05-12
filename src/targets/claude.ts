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
  path: TARGET_CONFIGS.claude.getGlobalInstructionFilePath(),
  content: normalizeContent(node.content),
});

const renderPathInstruction = (instr: PathInstructionNode): File => {
  const { allowedTools, hooks, model } = instr.targets?.claude ?? {};
  return {
    path: TARGET_CONFIGS.claude.getPathInstructionFilePath(instr.id),
    content: renderDocument(
      compact({ paths: instr.applyTo, model, 'allowed-tools': allowedTools, hooks }),
      normalizeContent(instr.content)
    ),
  };
};

const renderAgent = (agent: AgentNode): File => {
  const { allowedTools, disallowedTools, maxTurns, model, skills, hooks, handoffs } =
    agent.targets?.claude ?? {};
  return {
    path: TARGET_CONFIGS.claude.getAgentFilePath(agent.id),
    content: renderDocument(
      compact({
        name: agent.name ?? agent.id,
        description: agent.description,
        tools: allowedTools,
        disallowedTools,
        model,
        maxTurns,
        skills,
        hooks,
        handoffs,
      }),
      agent.content
    ),
  };
};

const renderSkill = (skill: SkillNode): File => {
  const {
    allowedTools,
    model,
    hooks,
    whenToUse,
    argumentHint,
    arguments: args,
    disableModelInvocation,
    userInvocable,
    effort,
    context,
    agent,
    paths,
    shell,
    version,
  } = skill.targets?.claude ?? {};
  return {
    path: TARGET_CONFIGS.claude.getSkillFilePath(skill.id),
    content: renderDocument(
      compact({
        name: skill.id,
        description: skill.description,
        version,
        when_to_use: whenToUse,
        'argument-hint': argumentHint,
        arguments: args,
        'disable-model-invocation': disableModelInvocation,
        'user-invocable': userInvocable,
        model,
        effort,
        context,
        agent,
        hooks,
        paths,
        'allowed-tools': allowedTools,
        shell,
      }),
      skill.content
    ),
  };
};

export const renderClaude = (config: LoadedConfig): File[] =>
  renderTarget(config, {
    renderGlobalInstruction,
    renderPathInstruction,
    renderAgent,
    renderSkill,
  });
