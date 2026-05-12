import { stringify } from 'yaml';

export const renderFrontmatter = (data: Record<string, unknown>): string => {
  return `---\n${stringify(data).trimEnd()}\n---`;
};

export const renderDocument = (
  frontmatter: Record<string, unknown> | null,
  body: string
): string => {
  const trimmedBody = body.trim();
  if (!frontmatter || Object.keys(frontmatter).length === 0) {
    return trimmedBody + '\n';
  }
  return `${renderFrontmatter(frontmatter)}\n\n${trimmedBody}\n`;
};

export const normalizeContent = (content: string | string[]): string => {
  if (Array.isArray(content)) {
    return content.map((line) => `- ${line}`).join('\n');
  }
  return content;
};
