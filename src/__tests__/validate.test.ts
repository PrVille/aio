import { describe, expect, it } from 'vitest';
import { validateSchema } from '../validate';
import { makeConfig } from './helpers';

describe('validateSchema', () => {
  it('passes a valid global instruction', () => {
    const result = validateSchema(
      makeConfig([{ kind: 'instruction', id: 'test', scope: 'global', content: 'hello' }])
    );
    expect(result.isValid).toBe(true);
    expect(result.diagnostics).toHaveLength(0);
  });

  it('passes a valid agent', () => {
    const result = validateSchema(
      makeConfig([
        { kind: 'agent', id: 'agent-1', description: 'Test agent', content: 'Do stuff.' },
      ])
    );
    expect(result.isValid).toBe(true);
  });

  it('passes a valid skill', () => {
    const result = validateSchema(
      makeConfig([{ kind: 'skill', id: 'skill-1', description: 'A skill', content: 'Do it.' }])
    );
    expect(result.isValid).toBe(true);
  });

  it('fails when more than one global instruction is defined', () => {
    const result = validateSchema(
      makeConfig([
        { kind: 'instruction', id: 'global-a', scope: 'global', content: 'a' },
        { kind: 'instruction', id: 'global-b', scope: 'global', content: 'b' },
      ])
    );
    expect(result.isValid).toBe(false);
    expect(result.diagnostics.some((d) => d.message.includes('global instruction'))).toBe(true);
  });

  it('fails on duplicate IDs', () => {
    const result = validateSchema(
      makeConfig([
        { kind: 'instruction', id: 'dup', scope: 'global', content: 'a' },
        { kind: 'instruction', id: 'dup', scope: 'global', content: 'b' },
      ])
    );
    expect(result.isValid).toBe(false);
    expect(result.diagnostics.some((d) => d.message.includes('Duplicate'))).toBe(true);
  });

  it('fails on missing required agent field', () => {
    const result = validateSchema(
      makeConfig([{ kind: 'agent', id: 'bad-agent', description: '', content: 'x' }])
    );
    expect(result.isValid).toBe(false);
  });

  it('fails on path instruction with no applyTo', () => {
    const result = validateSchema(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      makeConfig([{ kind: 'instruction', id: 'path-rule', scope: 'path', content: 'x' } as any])
    );
    expect(result.isValid).toBe(false);
    expect(result.diagnostics.some((d) => d.level === 'error')).toBe(true);
  });
});
