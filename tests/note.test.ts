import { beforeEach, describe, expect, test, vi } from 'vitest';
import { NoteView } from '../src/content/note';
import type { Memo } from '../src/shared/types';

const base: Memo = {
  id: 'test-id', pageUrl: 'https://e.com/', text: '# Hello', color: '#f6e05e', x: 100, y: 150, mode: 'edit',
};
const onUpdate = vi.fn();
const onClose = vi.fn();

function create(changes: Partial<Memo> = {}) {
  const note = new NoteView({ ...base, ...changes }, { onUpdate, onClose });
  const button = (action: string) => note.el.querySelector<HTMLElement>(`[data-action="${action}"]`)!;
  const type = (text: string) => {
    note.textarea!.value = text;
    note.textarea!.dispatchEvent(new Event('input'));
  };
  const error = () => note.el.querySelector<HTMLElement>('.memo-error')!;
  return { note, button, type, error };
}

beforeEach(() => {
  onUpdate.mockReset().mockResolvedValue(undefined);
  onClose.mockReset();
});

describe('rendering', () => {
  test('position, color and size come from the memo', () => {
    const { style } = create({ width: 320, height: 200 }).note.el;
    expect([style.left, style.top, style.width, style.height]).toEqual(['100px', '150px', '320px', '200px']);
    expect(style.backgroundColor).toBe('rgb(246, 224, 94)');
    expect(create().note.el.style.width).toBe('');
  });

  test('edit mode shows a textarea, preview mode shows markdown', () => {
    const edit = create();
    expect(edit.note.textarea!.value).toBe('# Hello');
    expect(edit.button('toggle').textContent).toBe('Md');
    const preview = create({ mode: 'preview' });
    expect(preview.note.textarea).toBeNull();
    expect(preview.note.el.querySelector('.memo-preview h1')!.textContent).toBe('Hello');
    expect(preview.button('toggle').textContent).toBe('Ed');
  });

  test('collapse button toggles and saves', () => {
    const { note, button } = create({ collapsed: true });
    expect(note.el.classList.contains('memo-note--collapsed')).toBe(true);
    expect(button('collapse').textContent).toBe('▶');
    button('collapse').click();
    expect(note.el.classList.contains('memo-note--collapsed')).toBe(false);
    expect(onUpdate).toHaveBeenLastCalledWith({ collapsed: false });
  });

  test('clamp moves an off-screen note back into the window', () => {
    const { note } = create({ x: -50, y: 99999 });
    note.clamp();
    expect(parseInt(note.el.style.left)).toBe(0);
    expect(parseInt(note.el.style.top)).toBeLessThan(99999);
  });
});

describe('saving', () => {
  test('typing saves after a pause', async () => {
    vi.useFakeTimers();
    const { note, type } = create();
    type('a');
    type('ab');
    expect(note.hasUnsavedText).toBe(true);
    await vi.advanceTimersByTimeAsync(600);
    vi.useRealTimers();
    expect(onUpdate.mock.calls).toEqual([[{ text: 'ab' }]]);
    expect(note.hasUnsavedText).toBe(false);
  });

  test('Ctrl+S saves at once and blocks the browser dialog', () => {
    const { note, type } = create();
    type('changed');
    const event = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true });
    note.textarea!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(onUpdate).toHaveBeenCalledWith({ text: 'changed' });
  });

  test('switching mode saves typed text first', async () => {
    const { type, button } = create();
    type('changed');
    button('toggle').click();
    await vi.waitFor(() => expect(onUpdate.mock.calls).toEqual([[{ text: 'changed' }], [{ mode: 'preview' }]]));
  });

  test('a failed save shows an error, keeps the text and blocks switching mode', async () => {
    onUpdate.mockRejectedValue(new Error('QUOTA_BYTES_PER_ITEM quota exceeded'));
    const { note, type, button, error } = create();
    type('too long');
    button('toggle').click();
    await vi.waitFor(() => expect(error().hidden).toBe(false));
    expect(error().textContent).toContain('too long');
    expect(onUpdate).not.toHaveBeenCalledWith({ mode: 'preview' });
    expect(note.hasUnsavedText).toBe(true);

    onUpdate.mockResolvedValue(undefined);
    type('short');
    expect(await note.flush()).toBe(true);
    expect(error().hidden).toBe(true);
  });

  test('close button asks the owner to close', () => {
    create().button('close').click();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
