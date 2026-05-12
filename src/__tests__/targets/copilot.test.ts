import { describe, expect, it } from 'vitest';
import { renderCopilot } from '../../targets/copilot';
import { makeConfig } from '../helpers';

const cfg = (nodes: Parameters<typeof makeConfig>[0]) => makeConfig(nodes, ['copilot']);

describe('renderCopilot', () => {
  it('renders global instruction to .github/copilot-instructions.md', () => {
    const files = renderCopilot(
      cfg([{ kind: 'instruction', id: 'global', scope: 'global', content: 'Be helpful.' }])
    );
    const file = files.find((f) => f.path.endsWith('copilot-instructions.md'));
    expect(file).toBeDefined();
    expect(file?.path).toBe('.github/copilot-instructions.md');
    expect(file?.content).toContain('Be helpful.');
  });

  it('renders path instruction to .github/instructions/', () => {
    const files = renderCopilot(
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
    const file = files.find((f) => f.path.includes('instructions'));
    expect(file).toBeDefined();
    expect(file?.path).toBe('.github/instructions/ts-rules.instructions.md');
    expect(file?.content).toContain('applyTo');
    expect(file?.content).toContain('**/*.ts');
    expect(file?.content).not.toContain('tools:');
    expect(file?.content).not.toContain('chatTools:');
  });

  it('includes name, description and excludeAgent in copilot path instruction', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'instruction',
          id: 'py-rules',
          name: 'Python Rules',
          description: 'Coding conventions for Python files',
          scope: 'path',
          content: 'Follow PEP 8.',
          applyTo: ['**/*.py'],
          targets: { copilot: { excludeAgent: 'code-review' } },
        },
      ])
    );
    const file = files.find((f) => f.path.includes('instructions'));
    expect(file?.content).toContain('name: Python Rules');
    expect(file?.content).toContain('description: Coding conventions for Python files');
    expect(file?.content).toContain('excludeAgent: code-review');
  });

  it('renders agent to .github/agents/ with .agent.md suffix', () => {
    const files = renderCopilot(
      cfg([{ kind: 'agent', id: 'reviewer', description: 'Reviews code', content: 'Review this.' }])
    );
    const file = files.find((f) => f.path.includes('.agent.md'));
    expect(file).toBeDefined();
    expect(file?.path).toBe('.github/agents/reviewer.agent.md');
  });

  it('includes license in Copilot skill frontmatter', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'skill',
          id: 'git-commit',
          description: 'Git commits',
          content: 'Commit well.',
          targets: { copilot: { license: 'MIT' } },
        },
      ])
    );
    const file = files.find((f) => f.path.includes('SKILL.md'));
    expect(file?.path).toBe('.github/skills/git-commit/SKILL.md');
    expect(file?.content).toContain('license: MIT');
  });

  it('does not emit claude-only maxTurns in Copilot agent output', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'agent',
          id: 'agent-1',
          description: 'An agent',
          content: 'Do stuff.',
          targets: { claude: { maxTurns: 5 } },
        },
      ])
    );
    const file = files.find((f) => f.path.includes('.agent.md'));
    expect(file?.content).not.toContain('maxTurns');
  });

  it('includes copilot-specific tools in agent output', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'agent',
          id: 'agent-1',
          description: 'An agent',
          content: 'Do stuff.',
          targets: { copilot: { tools: ['Read', 'Grep'] } },
        },
      ])
    );
    const file = files.find((f) => f.path.includes('.agent.md'));
    expect(file?.content).toContain('Read');
    expect(file?.content).toContain('Grep');
    expect(file?.content).not.toContain('chatTools:');
  });

  it('includes target, mcp-servers and handoffs in copilot agent output', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'agent',
          id: 'planner',
          description: 'Planning agent',
          content: 'Plan.',
          targets: {
            copilot: {
              target: 'vscode',
              mcpServers: { 'my-mcp': { type: 'local', command: 'serve' } },
              handoffs: [{ label: 'Implement', agent: 'implementer', send: false }],
            },
          },
        },
      ])
    );
    const file = files.find((f) => f.path.includes('.agent.md'));
    expect(file?.content).toContain('target: vscode');
    expect(file?.content).toContain('mcp-servers:');
    expect(file?.content).toContain('my-mcp:');
    expect(file?.content).toContain('handoffs:');
    expect(file?.content).toContain('Implement');
  });

  it('returns an empty array for an empty config', () => {
    expect(renderCopilot(cfg([]))).toEqual([]);
  });

  it('renders array content as bullet list in global instruction', () => {
    const files = renderCopilot(
      cfg([
        { kind: 'instruction', id: 'global', scope: 'global', content: ['Rule one.', 'Rule two.'] },
      ])
    );
    const file = files.find((f) => f.path.endsWith('copilot-instructions.md'));
    expect(file?.content).toContain('- Rule one.');
    expect(file?.content).toContain('- Rule two.');
  });

  it('joins multiple applyTo globs with a comma in path instruction frontmatter', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'instruction',
          id: 'ts-rules',
          scope: 'path',
          content: 'Use strict types.',
          applyTo: ['**/*.ts', '**/*.tsx'],
        },
      ])
    );
    const file = files.find((f) => f.path.includes('instructions'));
    expect(file?.content).toContain('**/*.ts, **/*.tsx');
  });

  it('includes allowedTools in copilot skill output', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'skill',
          id: 'git-commit',
          description: 'Git commits',
          content: 'Commit well.',
          targets: { copilot: { allowedTools: ['Bash', 'Read'] } },
        },
      ])
    );
    const file = files.find((f) => f.path.includes('SKILL.md'));
    expect(file?.content).toContain('allowed-tools:');
    expect(file?.content).toContain('- Bash');
    expect(file?.content).toContain('- Read');
  });

  it('always uses skill id as name so Copilot slug validation passes', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'skill',
          id: 'quality-check',
          name: 'Quality Check',
          description: 'Runs quality gates',
          content: 'Run checks.',
        },
      ])
    );
    const file = files.find((f) => f.path.includes('SKILL.md'));
    expect(file?.content).toContain('name: quality-check');
    expect(file?.content).not.toContain('Quality Check');
  });

  it('omits license from copilot skill output when not set', () => {
    const files = renderCopilot(
      cfg([
        { kind: 'skill', id: 'git-commit', description: 'Git commits', content: 'Commit well.' },
      ])
    );
    const file = files.find((f) => f.path.includes('SKILL.md'));
    expect(file?.content).not.toContain('license:');
  });

  it('does not emit claude-only disallowedTools in copilot agent output', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'agent',
          id: 'agent-1',
          description: 'An agent',
          content: 'Do stuff.',
          targets: { claude: { disallowedTools: ['Bash'] } },
        },
      ])
    );
    const file = files.find((f) => f.path.includes('.agent.md'));
    expect(file?.content).not.toContain('disallowedTools');
  });
});

describe('renderCopilot snapshots', () => {
  it('global instruction', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'instruction',
          id: 'global',
          scope: 'global',
          content: ['Be helpful.', 'Be concise.'],
        },
      ])
    );
    expect(
      files.find((f) => f.path === '.github/copilot-instructions.md')?.content
    ).toMatchSnapshot();
  });

  it('path instruction with all copilot overrides', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'instruction',
          id: 'py-rules',
          name: 'Python Rules',
          description: 'Coding conventions for Python files',
          scope: 'path',
          content: 'Follow PEP 8.',
          applyTo: ['**/*.py', '**/*.pyi'],
          targets: { copilot: { excludeAgent: 'code-review' } },
        },
      ])
    );
    expect(
      files.find((f) => f.path === '.github/instructions/py-rules.instructions.md')?.content
    ).toMatchSnapshot();
  });

  it('agent with all copilot overrides', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'agent',
          id: 'planner',
          name: 'Planning Agent',
          description: 'Plans tasks.',
          content: 'Plan this.',
          targets: {
            copilot: {
              model: 'gpt-4o',
              tools: ['Read', 'Grep'],
              target: 'vscode',
              mcpServers: { 'my-mcp': { type: 'local', command: 'serve' } },
              handoffs: [{ label: 'Implement', agent: 'implementer', send: false }],
            },
          },
        },
      ])
    );
    expect(
      files.find((f) => f.path === '.github/agents/planner.agent.md')?.content
    ).toMatchSnapshot();
  });

  it('skill with all copilot overrides', () => {
    const files = renderCopilot(
      cfg([
        {
          kind: 'skill',
          id: 'git-commit',
          description: 'Commit guidelines',
          content: 'Commit well.',
          targets: { copilot: { license: 'MIT', allowedTools: ['Bash', 'Read'] } },
        },
      ])
    );
    expect(
      files.find((f) => f.path === '.github/skills/git-commit/SKILL.md')?.content
    ).toMatchSnapshot();
  });
});
