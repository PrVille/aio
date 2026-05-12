import type { Node, LoadedConfig } from './types';

const normalizeId = (id: string): string => {
  return id.toLowerCase().replace(/[^a-z0-9-]/g, '-');
};

export const normalizeConfig = (config: LoadedConfig): LoadedConfig => {
  const objects: Node[] = config.nodes.map((obj) => {
    const id = normalizeId(obj.id);
    const name = obj.name ?? id;
    return { ...obj, id, name } as Node;
  });

  return { ...config, nodes: objects };
};
