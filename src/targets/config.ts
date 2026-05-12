import { TargetName } from '../types';

interface TargetConfig {
  name: TargetName;
  getRootDirPath: () => string;
  getGlobalInstructionFilePath: () => string;
  getPathInstructionFilePath: (id: string) => string;
  getAgentFilePath: (id: string) => string;
  getSkillFilePath: (id: string) => string;
}

export const TARGET_CONFIGS = {
  claude: {
    name: 'claude',
    getRootDirPath: () => '.claude',
    getGlobalInstructionFilePath: () => '.claude/CLAUDE.md',
    getPathInstructionFilePath: (id: string) => `.claude/rules/${id}.md`,
    getAgentFilePath: (id: string) => `.claude/agents/${id}.md`,
    getSkillFilePath: (id: string) => `.claude/skills/${id}/SKILL.md`,
  },
  copilot: {
    name: 'copilot',
    getRootDirPath: () => '.github',
    getGlobalInstructionFilePath: () => '.github/copilot-instructions.md',
    getPathInstructionFilePath: (id: string) => `.github/instructions/${id}.instructions.md`,
    getAgentFilePath: (id: string) => `.github/agents/${id}.agent.md`,
    getSkillFilePath: (id: string) => `.github/skills/${id}/SKILL.md`,
  },
} as const satisfies Record<TargetName, TargetConfig>;
