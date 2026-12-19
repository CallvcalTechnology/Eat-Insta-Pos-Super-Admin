import { describe, expect, it } from 'vitest';
import { buildLabel } from '@/lib/build-info';

describe('buildLabel', () => {
  it('shows the version and the short commit', () => {
    expect(buildLabel('0.1.0', '9a522ce8fa336c8a4b7126b1820c2af020817007')).toBe('v0.1.0 · 9a522ce');
  });
  it('shows what is known', () => {
    expect(buildLabel('0.1.0', '')).toBe('v0.1.0');
    expect(buildLabel('', 'abcdef1234')).toBe('abcdef1');
    expect(buildLabel('', '')).toBe('');
  });
});
