import { describe, expect, it } from 'vitest';
import { compact, partitionNodes } from '../../targets/utils';
import { makeConfig } from '../helpers';

const cfg = (nodes: Parameters<typeof makeConfig>[0]) => makeConfig(nodes, ['claude']);

describe('partitionNodes', () => {
  it('partitions nodes by kind and scope', () => {
    const partitioned = partitionNodes(
      cfg([
        { kind: 'instruction', id: 'global', scope: 'global', content: 'One' },
        { kind: 'instruction', id: 'rule', scope: 'path', content: 'Two', applyTo: ['**/*.ts'] },
        { kind: 'agent', id: 'agent-1', description: 'Agent', content: 'Prompt' },
        { kind: 'skill', id: 'skill-1', description: 'Skill', content: 'Skill content' },
      ])
    );

    expect(partitioned.globalInstruction).toBeDefined();
    expect(partitioned.pathInstructions).toHaveLength(1);
    expect(partitioned.agents).toHaveLength(1);
    expect(partitioned.skills).toHaveLength(1);
  });

  it('returns undefined globalInstruction when no global instruction is present', () => {
    const partitioned = partitionNodes(
      cfg([{ kind: 'agent', id: 'a', description: 'A', content: 'P' }])
    );
    expect(partitioned.globalInstruction).toBeUndefined();
  });

  it('returns empty collections for an empty nodes array', () => {
    const partitioned = partitionNodes(cfg([]));
    expect(partitioned.globalInstruction).toBeUndefined();
    expect(partitioned.pathInstructions).toHaveLength(0);
    expect(partitioned.agents).toHaveLength(0);
    expect(partitioned.skills).toHaveLength(0);
  });

  it('collects multiple path instructions', () => {
    const partitioned = partitionNodes(
      cfg([
        { kind: 'instruction', id: 'r1', scope: 'path', content: 'A', applyTo: ['**/*.ts'] },
        { kind: 'instruction', id: 'r2', scope: 'path', content: 'B', applyTo: ['**/*.py'] },
      ])
    );
    expect(partitioned.pathInstructions).toHaveLength(2);
    expect(partitioned.pathInstructions.map((p) => p.id)).toEqual(['r1', 'r2']);
  });
});

describe('compact', () => {
  it('removes undefined values', () => {
    expect(compact({ a: 1, b: undefined })).toEqual({ a: 1 });
  });

  it('removes null values', () => {
    expect(compact({ a: 1, b: null })).toEqual({ a: 1 });
  });

  it('removes empty arrays', () => {
    expect(compact({ a: 1, b: [] })).toEqual({ a: 1 });
  });

  it('keeps false and zero', () => {
    expect(compact({ a: false, b: 0 })).toEqual({ a: false, b: 0 });
  });

  it('keeps non-empty arrays', () => {
    expect(compact({ a: ['x'] })).toEqual({ a: ['x'] });
  });
});
