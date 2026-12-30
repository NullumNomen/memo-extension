function renderMarkdown(text) {
  try {
    const html = marked.parse(text);
    return DOMPurify.sanitize(html);
  } catch (_) {
    return DOMPurify.sanitize(text);
  }
}

if (typeof module !== 'undefined') {
  module.exports = { renderMarkdown };
}
