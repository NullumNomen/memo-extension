// Pure helpers for the markdown toolbar.

/** Replace value[start:end] with text, then select [selStart, selEnd] (offsets in the new value). */
export interface FormatResult {
  start: number;
  end: number;
  text: string;
  selStart: number;
  selEnd: number;
}

type Formatter = (value: string, s: number, e: number) => FormatResult;

function wrapSelection(value: string, s: number, e: number, marker: string): FormatResult {
  const sel = value.slice(s, e);
  const len = marker.length;
  // Toggle off when the markers sit right around the selection
  if (value.slice(Math.max(0, s - len), s) === marker && value.slice(e, e + len) === marker) {
    return { start: s - len, end: e + len, text: sel, selStart: s - len, selEnd: s - len + sel.length };
  }
  return { start: s, end: e, text: marker + sel + marker, selStart: s + len, selEnd: s + len + sel.length };
}

function lineRange(value: string, s: number, e: number) {
  // lastIndexOf treats a negative position as 0, which would match a leading newline
  const start = s === 0 ? 0 : value.lastIndexOf('\n', s - 1) + 1;
  const nl = value.indexOf('\n', e);
  return { start, end: nl === -1 ? value.length : nl };
}

/** pattern matches an existing prefix, so applying twice removes it. */
function prefixLines(
  value: string, s: number, e: number, prefix: (index: number) => string, pattern: RegExp,
): FormatResult {
  const { start, end } = lineRange(value, s, e);
  const lines = value.slice(start, end).split('\n');
  const allHave = lines.every((l) => pattern.test(l));
  const text = lines
    .map((l, i) => (allHave ? '' : prefix(i)) + l.replace(pattern, ''))
    .join('\n');
  return { start, end, text, selStart: start, selEnd: start + text.length };
}

function heading(value: string, s: number, e: number, level: number): FormatResult {
  const marker = '#'.repeat(level) + ' ';
  const { start, end } = lineRange(value, s, e);
  const line = value.slice(start, end);
  const text = line.startsWith(marker)
    ? line.slice(marker.length)
    : marker + line.replace(/^#{1,6}\s+/, '');
  return { start, end, text, selStart: start + text.length, selEnd: start + text.length };
}

function codeBlock(value: string, s: number, e: number): FormatResult {
  const sel = value.slice(s, e);
  return { start: s, end: e, text: '```\n' + sel + '\n```', selStart: s + 4, selEnd: s + 4 + sel.length };
}

function link(value: string, s: number, e: number): FormatResult {
  const sel = value.slice(s, e) || 'text';
  const urlStart = s + sel.length + 3;
  return { start: s, end: e, text: `[${sel}](url)`, selStart: urlStart, selEnd: urlStart + 3 };
}

const FORMATS = {
  bold: (v, s, e) => wrapSelection(v, s, e, '**'),
  italic: (v, s, e) => wrapSelection(v, s, e, '*'),
  strike: (v, s, e) => wrapSelection(v, s, e, '~~'),
  code: (v, s, e) => wrapSelection(v, s, e, '`'),
  h1: (v, s, e) => heading(v, s, e, 1),
  h2: (v, s, e) => heading(v, s, e, 2),
  h3: (v, s, e) => heading(v, s, e, 3),
  ul: (v, s, e) => prefixLines(v, s, e, () => '- ', /^- (?!\[[ x]\] )/),
  ol: (v, s, e) => prefixLines(v, s, e, (i) => `${i + 1}. `, /^\d+\. /),
  task: (v, s, e) => prefixLines(v, s, e, () => '- [ ] ', /^- \[[ x]\] /),
  quote: (v, s, e) => prefixLines(v, s, e, () => '> ', /^> /),
  codeblock: codeBlock,
  link,
} satisfies Record<string, Formatter>;

export type FormatName = keyof typeof FORMATS;

export function applyFormat(name: FormatName, value: string, s: number, e: number): FormatResult {
  return FORMATS[name](value, s, e);
}
