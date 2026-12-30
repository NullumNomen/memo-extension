const { renderMarkdown } = require('../src/markdown');

describe('renderMarkdown', () => {
  test('passes text through marked.parse', () => {
    renderMarkdown('hello world');
    expect(global.marked.parse).toHaveBeenCalledWith('hello world');
  });

  test('sanitizes the parsed result with DOMPurify', () => {
    global.marked.parse.mockReturnValueOnce('<p>hello</p>');
    renderMarkdown('hello');
    expect(global.DOMPurify.sanitize).toHaveBeenCalledWith('<p>hello</p>');
  });

  test('returns the sanitized HTML string', () => {
    global.marked.parse.mockReturnValueOnce('<p>hi</p>');
    global.DOMPurify.sanitize.mockReturnValueOnce('<p>hi safe</p>');
    expect(renderMarkdown('hi')).toBe('<p>hi safe</p>');
  });

  test('falls back to raw text when marked.parse throws', () => {
    global.marked.parse.mockImplementationOnce(() => {
      throw new Error('parse error');
    });
    expect(renderMarkdown('fallback text')).toBe('fallback text');
  });
});
