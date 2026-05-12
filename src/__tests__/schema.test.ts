import { describe, expect, it } from 'vitest';
import { AIO_SCHEMA } from '../schema';

describe('AIO_SCHEMA', () => {
  it('declares the expected top-level variants', () => {
    expect(AIO_SCHEMA.$schema).toBe('http://json-schema.org/draft-07/schema#');
    expect(AIO_SCHEMA.oneOf).toEqual([
      { $ref: '#/definitions/manifest' },
      { $ref: '#/definitions/instruction' },
      { $ref: '#/definitions/agent' },
      { $ref: '#/definitions/skill' },
    ]);
  });

  it('defines the canonical object kinds', () => {
    expect(Object.keys(AIO_SCHEMA.definitions)).toEqual(
      expect.arrayContaining(['manifest', 'instruction', 'agent', 'skill'])
    );
  });

  it('embeds per-kind claude overrides in each object definition', () => {
    const agentClaude = AIO_SCHEMA.definitions.agent.properties.targets.properties.claude;
    expect(agentClaude.properties.maxTurns.type).toBe('integer');
    expect(agentClaude.properties.disallowedTools).toBeDefined();
    expect(agentClaude.properties.skills).toBeDefined();
    expect(agentClaude.properties.handoffs).toBeDefined();

    const skillClaude = AIO_SCHEMA.definitions.skill.properties.targets.properties.claude;
    expect(skillClaude.properties.disableModelInvocation.type).toBe('boolean');
    expect(skillClaude.properties.effort.enum).toContain('xhigh');
    expect(skillClaude.properties.version).toBeDefined();

    const instrClaude = AIO_SCHEMA.definitions.instruction.properties.targets.properties.claude;
    expect(instrClaude.properties.allowedTools).toBeDefined();
    expect('maxTurns' in instrClaude.properties).toBe(false);
  });

  it('embeds per-kind copilot overrides in each object definition', () => {
    const agentCopilot = AIO_SCHEMA.definitions.agent.properties.targets.properties.copilot;
    expect(agentCopilot.properties.target).toBeDefined();
    expect(agentCopilot.properties.mcpServers).toBeDefined();
    expect(agentCopilot.properties.handoffs).toBeDefined();

    const skillCopilot = AIO_SCHEMA.definitions.skill.properties.targets.properties.copilot;
    expect(skillCopilot.properties.license.type).toBe('string');
    expect('target' in skillCopilot.properties).toBe(false);

    const instrCopilot = AIO_SCHEMA.definitions.instruction.properties.targets.properties.copilot;
    expect(instrCopilot.properties.excludeAgent).toBeDefined();
    expect('license' in instrCopilot.properties).toBe(false);
  });
});
