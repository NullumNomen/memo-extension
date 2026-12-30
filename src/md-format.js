// Pure helpers for the markdown toolbar.
// Each returns { start, end, text, selStart, selEnd }: replace value[start:end] with text,
// then select [selStart, selEnd] (offsets in the new value).

function wrapSelection(value, s, e, before, after = before) {
  const sel = value.slice(s, e);
  // Toggle off when the markers sit right around the selection
  if (value.slice(s - before.length, s) === before && value.slice(e, e + after.length) === after) {
    return {
      start: s - before.length,
      end: e + after.length,
      text: sel,
      selStart: s - before.length,
      selEnd: s - before.length + sel.length,
    };
  }
  return {
    start: s,
    end: e,
    text: before + sel + after,
    selStart: s + before.length,
    selEnd: s + before.length + sel.length,
  };
}

function lineRange(value, s, e) {
  const start = value.lastIndexOf('\n', s - 1) + 1;
  const nl = value.indexOf('\n', e);
  return { start, end: nl === -1 ? value.length : nl };
}

// prefixFn(index) -> prefix for the i-th line; pattern matches an existing prefix
function prefixLines(value, s, e, prefixFn, pattern) {
  const { start, end } = lineRange(value, s, e);
  const lines = value.slice(start, end).split('\n');
  const allHave = lines.every((l) => pattern.test(l));
  const out = lines.map((l, i) =>
    allHave ? l.replace(pattern, '') : prefixFn(i) + l.replace(pattern, ''));
  const text = out.join('\n');
  return { start, end, text, selStart: start, selEnd: start + text.length };
}

function heading(value, s, e, level) {
  const marker = '#'.repeat(level) + ' ';
  const { start, end } = lineRange(value, s, e);
  const line = value.slice(start, end);
  const already = line.startsWith(marker);
  const text = already ? line.slice(marker.length) : marker + line.replace(/^#{1,6}\s+/, '');
  return { start, end, text, selStart: start + text.length, selEnd: start + text.length };
}

function codeBlock(value, s, e) {
  const sel = value.slice(s, e);
  const text = '```\n' + sel + '\n```';
  return { start: s, end: e, text, selStart: s + 4, selEnd: s + 4 + sel.length };
}

function link(value, s, e) {
  const sel = value.slice(s, e) || 'text';
  const text = `[${sel}](url)`;
  const urlStart = s + sel.length + 3;
  return { start: s, end: e, text, selStart: urlStart, selEnd: urlStart + 3 };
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
};

function applyFormat(name, value, s, e) {
  return FORMATS[name](value, s, e);
}

if (typeof module !== 'undefined') {
  module.exports = { applyFormat, FORMATS };
}
