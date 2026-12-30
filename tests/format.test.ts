import { describe, expect, test } from 'vitest';
import { applyFormat, type FormatName } from '../src/shared/format';

// apply result to a string like the editor would
function run(name: FormatName, value: string, s: number, e: number) {
  const r = applyFormat(name, value, s, e);
  const out = value.slice(0, r.start) + r.text + value.slice(r.end);
  return { out, sel: out.slice(r.selStart, r.selEnd) };
}

describe('applyFormat', () => {
  test('bold wraps and toggles', () => {
    expect(run('bold', 'hello world', 0, 5)).toEqual({ out: '**hello** world', sel: 'hello' });
    expect(run('bold', '**hello** world', 2, 7).out).toBe('hello world');
  });
  test('italic with empty selection places cursor between markers', () => {
    const r = run('italic', 'ab', 1, 1);
    expect(r.out).toBe('a**b');
    expect(r.sel).toBe('');
  });
  test('headings toggle and replace', () => {
    expect(run('h1', 'title', 0, 0).out).toBe('# title');
    expect(run('h1', '# title', 0, 0).out).toBe('title');
    expect(run('h2', '# title', 0, 0).out).toBe('## title');
  });
  test('lists apply to every selected line and toggle off', () => {
    expect(run('ul', 'a\nb', 0, 3).out).toBe('- a\n- b');
    expect(run('ul', '- a\n- b', 0, 7).out).toBe('a\nb');
    expect(run('ol', 'a\nb', 0, 3).out).toBe('1. a\n2. b');
    expect(run('task', 'a', 0, 1).out).toBe('- [ ] a');
    expect(run('quote', 'a', 0, 1).out).toBe('> a');
  });
  test('code block and link', () => {
    expect(run('codeblock', 'x', 0, 1).out).toBe('```\nx\n```');
    expect(run('link', 'site', 0, 4)).toEqual({ out: '[site](url)', sel: 'url' });
  });
  test('cursor at the start of a text that begins with a newline stays on line one', () => {
    expect(run('h1', '\nb', 0, 0).out).toBe('# \nb');
  });
  test('formatting at the very start does not treat text from the end as a marker', () => {
    expect(run('italic', 'ab*', 0, 2).out).toBe('*ab**');
  });
});
