import { describe, expect, it } from 'vitest';
import { normalizeConfig } from '../utils';
import { makeConfig } from './helpers';

describe('normalizeConfig', () => {
  it('lowercases IDs', () => {
    const result = normalizeConfig(
      makeConfig([{ kind: 'instruction', id: 'MyInstruction', scope: 'global', content: 'x' }])
    );
    expect(result.nodes[0].id).toBe('myinstruction');
  });

  it('replaces non-alphanumeric characters with hyphens in ID', () => {
    const result = normalizeConfig(
      makeConfig([{ kind: 'instruction', id: 'my_instruction!v2', scope: 'global', content: 'x' }])
    );
    expect(result.nodes[0].id).toBe('my-instruction-v2');
  });

  it('sets name to normalized ID when name is absent', () => {
    const result = normalizeConfig(
      makeConfig([{ kind: 'instruction', id: 'my-rule', scope: 'global', content: 'x' }])
    );
    expect(result.nodes[0].name).toBe('my-rule');
  });

  it('preserves explicit name', () => {
    const result = normalizeConfig(
      makeConfig([
        { kind: 'instruction', id: 'my-rule', scope: 'global', content: 'x', name: 'My Rule' },
      ])
    );
    expect(result.nodes[0].name).toBe('My Rule');
  });

  it('normalizes all objects in the config', () => {
    const result = normalizeConfig(
      makeConfig([
        { kind: 'instruction', id: 'Rule_One', scope: 'global', content: 'a' },
        { kind: 'agent', id: 'Agent_Two', description: 'desc', content: 'p' },
      ])
    );
    expect(result.nodes[0].id).toBe('rule-one');
    expect(result.nodes[1].id).toBe('agent-two');
  });

  it('does not mutate the input config', () => {
    const config = makeConfig([
      { kind: 'instruction', id: 'Original_ID', scope: 'global', content: 'x' },
    ]);
    normalizeConfig(config);
    expect(config.nodes[0].id).toBe('Original_ID');
  });
});
