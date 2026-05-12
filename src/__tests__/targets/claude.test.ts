import { describe, expect, it } from 'vitest';
import { renderClaude } from '../../targets/claude';
import { makeConfig } from '../helpers';

const cfg = (nodes: Parameters<typeof makeConfig>[0]) => makeConfig(nodes, ['claude']);

describe('renderClaude', () => {
  it('renders a global instruction to CLAUDE.md', () => {
    const files = renderClaude(
      cfg([{ kind: 'instruction', id: 'global', scope: 'global', content: 'Be helpful.' }])
    );
    const claudeMd = files.find((f) => f.path === '.claude/CLAUDE.md');
    expect(claudeMd).toBeDefined();
    expect(claudeMd?.content).toContain('Be helpful.');
  });

  it('renders array content as bullet list', () => {
    const files = renderClaude(
      cfg([
        { kind: 'instruction', id: 'global', scope: 'global', content: ['Rule one.', 'Rule two.'] },
      ])
    );
    const claudeMd = files.find((f) => f.path === '.claude/CLAUDE.md');
    expect(claudeMd?.content).toContain('- Rule one.');
    expect(claudeMd?.content).toContain('- Rule two.');
  });

  it('renders a path instruction to .claude/rules/', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'instruction',
          id: 'ts-rules',
          scope: 'path',
          content: 'Use strict types.',
          applyTo: ['**/*.ts'],
        },
      ])
    );
    const rule = files.find((f) => f.path.includes('.claude/rules'));
    expect(rule).toBeDefined();
    expect(rule?.path).toBe('.claude/rules/ts-rules.md');
    expect(rule?.content).toContain('**/*.ts');
  });

  it('renders an agent to .claude/agents/', () => {
    const files = renderClaude(
      cfg([{ kind: 'agent', id: 'reviewer', description: 'Reviews code', content: 'Review this.' }])
    );
    const agent = files.find((f) => f.path.includes('.claude/agents'));
    expect(agent).toBeDefined();
    expect(agent?.path).toBe('.claude/agents/reviewer.md');
    expect(agent?.content).toContain('description: Reviews code');
    expect(agent?.content).toContain('Review this.');
  });

  it('renders a skill to .claude/skills/', () => {
    const files = renderClaude(
      cfg([
        { kind: 'skill', id: 'git-commit', description: 'Git commits', content: 'Commit well.' },
      ])
    );
    const skill = files.find((f) => f.path.includes('SKILL.md'));
    expect(skill).toBeDefined();
    expect(skill?.path).toBe('.claude/skills/git-commit/SKILL.md');
    expect(skill?.content).toContain('description: Git commits');
    expect(skill?.content).not.toContain('license:');
  });

  it('includes claude-specific skill frontmatter fields in output', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'skill',
          id: 'release',
          description: 'Release steps',
          content: 'Ship it.',
          targets: {
            claude: {
              whenToUse: 'Use when preparing a release.',
              argumentHint: 'env version',
              arguments: ['env', 'version'],
              disableModelInvocation: true,
              userInvocable: false,
              model: 'opus',
              effort: 'high',
              context: 'fork',
              agent: 'Explore',
              hooks: ['audit-release'],
              paths: ['**/release/**'],
              allowedTools: ['Bash'],
              shell: 'bash',
            },
          },
        },
      ])
    );
    const skill = files.find((f) => f.path.includes('SKILL.md'));
    expect(skill?.content).toContain('when_to_use: Use when preparing a release.');
    expect(skill?.content).toContain('argument-hint:');
    expect(skill?.content).toContain('env version');
    expect(skill?.content).toContain('arguments:');
    expect(skill?.content).toContain('- env');
    expect(skill?.content).toContain('- version');
    expect(skill?.content).toContain('disable-model-invocation: true');
    expect(skill?.content).toContain('user-invocable: false');
    expect(skill?.content).toContain('model: opus');
    expect(skill?.content).toContain('effort: high');
    expect(skill?.content).toContain('context: fork');
    expect(skill?.content).toContain('agent: Explore');
    expect(skill?.content).toContain('hooks:');
    expect(skill?.content).toContain('- audit-release');
    expect(skill?.content).toContain('paths:');
    expect(skill?.content).toContain('**/release/**');
    expect(skill?.content).toContain('allowed-tools:');
    expect(skill?.content).toContain('- Bash');
    expect(skill?.content).toContain('shell: bash');
  });

  it('omits copilot-only license from Claude skill output', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'skill',
          id: 'licensed-skill',
          description: 'Has license',
          content: 'Content.',
          targets: { copilot: { license: 'MIT' } },
        },
      ])
    );
    const skill = files.find((f) => f.path.includes('SKILL.md'));
    expect(skill?.content).not.toContain('license:');
  });

  it('includes claude-specific agent fields in output', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'agent',
          id: 'reviewer',
          description: 'Reviews code',
          content: 'Review this.',
          targets: {
            claude: {
              model: 'opus',
              maxTurns: 3,
              disallowedTools: ['Bash'],
              allowedTools: ['Read', 'Grep'],
              skills: ['security-review'],
              handoffs: [{ label: 'Fix it', agent: 'fixer', send: false }],
              hooks: { PostToolUse: [{ type: 'command', command: './scripts/report.sh' }] },
            },
          },
        },
      ])
    );
    const agent = files.find((f) => f.path.includes('.claude/agents'));
    expect(agent?.content).toContain('model: opus');
    expect(agent?.content).toContain('maxTurns: 3');
    expect(agent?.content).toContain('disallowedTools');
    expect(agent?.content).toContain('\ntools:');
    expect(agent?.content).not.toContain('\nallowedTools:');
    expect(agent?.content).toContain('skills:');
    expect(agent?.content).toContain('security-review');
    expect(agent?.content).toContain('handoffs:');
    expect(agent?.content).toContain('Fix it');
    expect(agent?.content).toContain('hooks:');
    expect(agent?.content).toContain('PostToolUse');
  });

  it('includes version in claude skill output', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'skill',
          id: 'deploy',
          description: 'Deploy skill',
          content: 'Deploy.',
          targets: { claude: { version: '1.2.0' } },
        },
      ])
    );
    const skill = files.find((f) => f.path.includes('SKILL.md'));
    expect(skill?.content).toContain('version: 1.2.0');
  });

  it('returns an empty array for an empty config', () => {
    expect(renderClaude(cfg([]))).toEqual([]);
  });

  it('uses the name field as the agent name when provided', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'agent',
          id: 'reviewer',
          name: 'Code Reviewer',
          description: 'Reviews code',
          content: 'Review.',
        },
      ])
    );
    const agent = files.find((f) => f.path.includes('.claude/agents'));
    expect(agent?.content).toContain('name: Code Reviewer');
  });

  it('falls back to the agent id as name when name is absent', () => {
    const files = renderClaude(
      cfg([{ kind: 'agent', id: 'reviewer', description: 'Reviews code', content: 'Review.' }])
    );
    const agent = files.find((f) => f.path.includes('.claude/agents'));
    expect(agent?.content).toContain('name: reviewer');
  });

  it('always uses the skill id as name (Claude requires lowercase-hyphen format)', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'skill',
          id: 'git-commit',
          name: 'Git Commit',
          description: 'Commits',
          content: 'Commit.',
        },
      ])
    );
    const skill = files.find((f) => f.path.includes('SKILL.md'));
    expect(skill?.content).toContain('name: git-commit');
  });

  it('uses the skill id as name when name is absent', () => {
    const files = renderClaude(
      cfg([{ kind: 'skill', id: 'git-commit', description: 'Commits', content: 'Commit.' }])
    );
    const skill = files.find((f) => f.path.includes('SKILL.md'));
    expect(skill?.content).toContain('name: git-commit');
  });

  it('renders claude-specific path instruction overrides', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'instruction',
          id: 'ts-rules',
          scope: 'path',
          content: 'Use strict types.',
          applyTo: ['**/*.ts'],
          targets: {
            claude: {
              model: 'opus',
              allowedTools: ['Bash', 'Read'],
              hooks: ['./audit.sh'],
            },
          },
        },
      ])
    );
    const rule = files.find((f) => f.path.includes('.claude/rules'));
    expect(rule?.content).toContain('model: opus');
    expect(rule?.content).toContain('allowed-tools:');
    expect(rule?.content).toContain('- Bash');
    expect(rule?.content).toContain('- Read');
    expect(rule?.content).toContain('hooks:');
    expect(rule?.content).toContain('./audit.sh');
  });

  it('renders multiple path instructions as separate files', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'instruction',
          id: 'ts-rules',
          scope: 'path',
          content: 'TS.',
          applyTo: ['**/*.ts'],
        },
        {
          kind: 'instruction',
          id: 'py-rules',
          scope: 'path',
          content: 'PY.',
          applyTo: ['**/*.py'],
        },
      ])
    );
    const rules = files.filter((f) => f.path.startsWith('.claude/rules/'));
    expect(rules).toHaveLength(2);
    expect(rules.map((r) => r.path).sort()).toEqual([
      '.claude/rules/py-rules.md',
      '.claude/rules/ts-rules.md',
    ]);
  });
});

describe('renderClaude snapshots', () => {
  it('global instruction', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'instruction',
          id: 'global',
          scope: 'global',
          content: ['Be helpful.', 'Be concise.'],
        },
      ])
    );
    expect(files.find((f) => f.path === '.claude/CLAUDE.md')?.content).toMatchSnapshot();
  });

  it('path instruction with all claude overrides', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'instruction',
          id: 'ts-rules',
          scope: 'path',
          content: 'Use strict types.',
          applyTo: ['**/*.ts', '**/*.tsx'],
          targets: {
            claude: { model: 'opus', allowedTools: ['Bash', 'Read'], hooks: ['./audit.sh'] },
          },
        },
      ])
    );
    expect(files.find((f) => f.path === '.claude/rules/ts-rules.md')?.content).toMatchSnapshot();
  });

  it('agent with all claude overrides', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'agent',
          id: 'reviewer',
          name: 'Code Reviewer',
          description: 'Reviews code thoroughly.',
          content: 'Review this code.',
          targets: {
            claude: {
              model: 'opus',
              maxTurns: 3,
              allowedTools: ['Read', 'Grep'],
              disallowedTools: ['Bash'],
              skills: ['security-review'],
              handoffs: [{ label: 'Fix it', agent: 'fixer', send: false }],
              hooks: { PostToolUse: [{ type: 'command', command: './scripts/report.sh' }] },
            },
          },
        },
      ])
    );
    expect(files.find((f) => f.path === '.claude/agents/reviewer.md')?.content).toMatchSnapshot();
  });

  it('skill with all claude overrides', () => {
    const files = renderClaude(
      cfg([
        {
          kind: 'skill',
          id: 'release',
          description: 'Release steps',
          content: 'Ship it.',
          targets: {
            claude: {
              version: '1.2.0',
              whenToUse: 'Use when preparing a release.',
              argumentHint: 'env version',
              arguments: ['env', 'version'],
              disableModelInvocation: true,
              userInvocable: false,
              model: 'opus',
              effort: 'high',
              context: 'fork',
              agent: 'Explore',
              hooks: ['audit-release'],
              paths: ['**/release/**'],
              allowedTools: ['Bash'],
              shell: 'bash',
            },
          },
        },
      ])
    );
    expect(
      files.find((f) => f.path === '.claude/skills/release/SKILL.md')?.content
    ).toMatchSnapshot();
  });
});
