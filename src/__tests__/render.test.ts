import { describe, expect, it } from 'vitest';
import { normalizeContent, renderDocument, renderFrontmatter } from '../render';

describe('render', () => {
  it('renders frontmatter blocks', () => {
    const result = renderFrontmatter({ title: 'Example', count: 2 });
    expect(result).toContain('---\n');
    expect(result).toContain('title: Example');
    expect(result).toContain('count: 2');
    expect(result).toMatch(/^---\n[\s\S]+\n---$/);
  });

  it('renders a body without frontmatter', () => {
    expect(renderDocument(null, '  Hello  ')).toBe('Hello\n');
  });

  it('renders a body with frontmatter', () => {
    const result = renderDocument({ title: 'Example' }, '  Hello  ');
    expect(result).toContain('---\n');
    expect(result).toContain('title: Example');
    expect(result).toContain('\n\nHello\n');
  });

  it('renders array content as bullets', () => {
    expect(normalizeContent(['Rule one.', 'Rule two.'])).toBe('- Rule one.\n- Rule two.');
  });
});
