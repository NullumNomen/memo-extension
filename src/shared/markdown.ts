import DOMPurify from 'dompurify';
import { marked } from 'marked';

export function renderMarkdown(text: string): string {
  let html = text;
  try {
    html = marked.parse(text, { async: false });
  } catch {
    // Show the raw text, still sanitized
  }
  return DOMPurify.sanitize(html);
}
