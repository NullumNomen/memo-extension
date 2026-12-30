import { expect, test } from 'vitest';
import { renderMarkdown } from '../src/shared/markdown';

test('renders markdown', () => {
  expect(renderMarkdown('# Hi\n\n**bold**')).toBe('<h1>Hi</h1>\n<p><strong>bold</strong></p>\n');
});

test.each([
  '<img src=x onerror=alert(1)>',
  '<script>alert(1)</script>',
  '[x](javascript:alert(1))',
  '<svg><script>alert(1)</script></svg>',
  '<iframe src="javascript:alert(1)"></iframe>',
])('removes scripts from %s', (input) => {
  expect(renderMarkdown(input)).not.toMatch(/onerror|<script|javascript:|<iframe/i);
});
