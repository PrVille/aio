const handoff = {
  type: 'object',
  description: 'Handoff to another agent.',
  required: ['label', 'agent'],
  additionalProperties: false,
  properties: {
    label: { type: 'string', description: 'Button label shown to the user.' },
    agent: { type: 'string', description: 'Target agent name.' },
    prompt: { type: 'string', description: 'Pre-filled prompt sent to the target agent.' },
    send: { type: 'boolean', description: 'Auto-submit if true; manual review if false.' },
  },
};

const claudePathInstructionOverrides = {
  type: 'object',
  description: 'Claude Code overrides for path-scoped instructions.',
  additionalProperties: false,
  properties: {
    model: { type: 'string', description: 'Model override.' },
    allowedTools: {
      type: 'array',
      items: { type: 'string' },
      description: 'Tools this instruction is permitted to use.',
    },
    hooks: {
      type: 'array',
      items: { type: 'string' },
      description: 'Hook IDs to attach to this instruction.',
    },
  },
};

const copilotPathInstructionOverrides = {
  type: 'object',
  description: 'GitHub Copilot overrides for path-scoped instructions.',
  additionalProperties: false,
  properties: {
    excludeAgent: {
      type: 'string',
      enum: ['code-review', 'coding-agent'],
      description: 'Hide this instruction from a specific Copilot agent.',
    },
  },
};

const claudeAgentOverrides = {
  type: 'object',
  description: 'Claude Code overrides for agents.',
  additionalProperties: false,
  properties: {
    model: { type: 'string', description: 'Model override.' },
    allowedTools: {
      type: 'array',
      items: { type: 'string' },
      description: 'Tools this agent is permitted to use. Renders as "tools" in frontmatter.',
    },
    disallowedTools: {
      type: 'array',
      items: { type: 'string' },
      description: 'Tools explicitly forbidden.',
    },
    maxTurns: { type: 'integer', description: 'Maximum agentic turns allowed.' },
    skills: {
      type: 'array',
      items: { type: 'string' },
      description: 'Skills to inject into agent context at startup.',
    },
    handoffs: {
      type: 'array',
      items: { $ref: '#/definitions/handoff' },
      description: 'Agent handoff buttons.',
    },
    hooks: {
      description: 'Lifecycle hooks. Accepts a string list or an event-map object.',
      oneOf: [
        { type: 'array', items: { type: 'string' } },
        { type: 'object', additionalProperties: true },
      ],
    },
  },
};

const copilotAgentOverrides = {
  type: 'object',
  description: 'GitHub Copilot overrides for agents.',
  additionalProperties: false,
  properties: {
    model: { type: 'string', description: 'Model override.' },
    tools: {
      type: 'array',
      items: { type: 'string' },
      description: 'Tools the agent is allowed to use.',
    },
    target: {
      type: 'string',
      enum: ['vscode', 'github-copilot'],
      description: 'Restrict agent to a specific environment.',
    },
    mcpServers: {
      type: 'object',
      description: 'MCP server configurations.',
      additionalProperties: true,
    },
    handoffs: {
      type: 'array',
      items: { $ref: '#/definitions/handoff' },
      description: 'Agent handoff buttons.',
    },
  },
};

const claudeSkillOverrides = {
  type: 'object',
  description: 'Claude Code overrides for skills.',
  additionalProperties: false,
  properties: {
    model: { type: 'string', description: 'Model override.' },
    allowedTools: {
      type: 'array',
      items: { type: 'string' },
      description: 'Tools this skill is permitted to use.',
    },
    hooks: {
      type: 'array',
      items: { type: 'string' },
      description: 'Hook IDs to attach to this skill.',
    },
    whenToUse: {
      type: 'string',
      description: 'Additional context for when Claude should invoke this skill.',
    },
    argumentHint: { type: 'string', description: 'Autocomplete hint for expected arguments.' },
    arguments: {
      description: 'Named positional arguments. Accepts a space-separated string or a list.',
      oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    },
    disableModelInvocation: {
      type: 'boolean',
      description: 'Disable automatic model invocation for this skill.',
    },
    userInvocable: { type: 'boolean', description: 'Hide or show the skill in the / menu.' },
    effort: {
      type: 'string',
      enum: ['low', 'medium', 'high', 'xhigh', 'max'],
      description: 'Effort level override when this skill is active.',
    },
    context: { type: 'string', description: 'Execution context, such as "fork".' },
    agent: { type: 'string', description: 'Subagent type to use when context is forked.' },
    paths: {
      description: 'Glob patterns that limit when this skill is activated.',
      oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    },
    shell: {
      type: 'string',
      enum: ['bash', 'powershell'],
      description: 'Shell to use for command injection in skill content.',
    },
    version: { type: 'string', description: 'Semantic version of this skill (e.g. "1.0.0").' },
  },
};

const copilotSkillOverrides = {
  type: 'object',
  description: 'GitHub Copilot overrides for skills.',
  additionalProperties: false,
  properties: {
    allowedTools: {
      type: 'array',
      items: { type: 'string' },
      description: 'Tools this skill is permitted to use.',
    },
    license: { type: 'string', description: 'SPDX license identifier for this skill.' },
  },
};

export const AIO_SCHEMA = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'AI Orchestrator',
  description: 'Canonical YAML config for the AI Orchestrator (.ai/).',
  oneOf: [
    { $ref: '#/definitions/manifest' },
    { $ref: '#/definitions/instruction' },
    { $ref: '#/definitions/agent' },
    { $ref: '#/definitions/skill' },
  ],
  definitions: {
    handoff,
    manifest: {
      type: 'object',
      title: 'Manifest',
      description: 'The manifest.yml — declares targets and lists files to import.',
      required: ['version'],
      additionalProperties: false,
      properties: {
        version: { type: 'integer', const: 1, description: 'Schema version. Must be 1.' },
        targets: {
          type: 'array',
          description: 'Platforms to generate output for. Defaults to all targets.',
          items: { type: 'string', enum: ['claude', 'copilot'] },
        },
        imports: {
          type: 'array',
          description: 'YAML files to import, relative to manifest.yml.',
          items: { type: 'string' },
        },
      },
    },
    instruction: {
      type: 'object',
      title: 'Instruction',
      description: 'A rule or guideline injected into AI context.',
      required: ['kind', 'id', 'scope', 'content'],
      additionalProperties: false,
      properties: {
        kind: { type: 'string', const: 'instruction', description: 'Object type discriminant.' },
        id: { type: 'string', description: 'Unique identifier. Lowercase, hyphen-separated.' },
        scope: {
          type: 'string',
          enum: ['global', 'path'],
          description:
            '"global" applies everywhere. "path" applies only to files matching applyTo.',
        },
        content: {
          oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
          description: 'The instruction text. A list of strings renders as bullet points.',
        },
        name: { type: 'string', description: 'Human-readable display name. Defaults to the id.' },
        description: {
          type: 'string',
          description: 'Short description rendered in Copilot instruction frontmatter.',
        },
        applyTo: {
          type: 'array',
          items: { type: 'string' },
          description:
            'Glob patterns for files this instruction applies to. Required when scope is "path".',
        },
        targets: {
          type: 'object',
          description: 'Per-target overrides. Only valid for path-scoped instructions.',
          additionalProperties: false,
          properties: {
            claude: claudePathInstructionOverrides,
            copilot: copilotPathInstructionOverrides,
          },
        },
      },
    },
    agent: {
      type: 'object',
      title: 'Agent',
      description: 'A custom AI agent definition.',
      required: ['kind', 'id', 'description', 'content'],
      additionalProperties: false,
      properties: {
        kind: { type: 'string', const: 'agent', description: 'Object type discriminant.' },
        id: { type: 'string', description: 'Unique identifier. Becomes the output filename.' },
        description: {
          type: 'string',
          description: 'Short description shown in agent selection UI.',
        },
        content: { type: 'string', description: 'The system prompt for the agent.' },
        name: { type: 'string', description: 'Human-readable display name. Defaults to the id.' },
        targets: {
          type: 'object',
          description: 'Per-target overrides.',
          additionalProperties: false,
          properties: {
            claude: claudeAgentOverrides,
            copilot: copilotAgentOverrides,
          },
        },
      },
    },
    skill: {
      type: 'object',
      title: 'Skill',
      description: 'A reusable AI skill or slash command.',
      required: ['kind', 'id', 'description', 'content'],
      additionalProperties: false,
      properties: {
        kind: { type: 'string', const: 'skill', description: 'Object type discriminant.' },
        id: { type: 'string', description: 'Unique identifier. Becomes the output filename.' },
        description: { type: 'string', description: 'Short description of what this skill does.' },
        content: { type: 'string', description: 'Instructions shown when the skill is invoked.' },
        name: { type: 'string', description: 'Human-readable display name. Defaults to the id.' },
        targets: {
          type: 'object',
          description: 'Per-target overrides.',
          additionalProperties: false,
          properties: {
            claude: claudeSkillOverrides,
            copilot: copilotSkillOverrides,
          },
        },
      },
    },
  },
};
