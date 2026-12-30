const { createNoteElement } = require('../src/note-element');

const baseMemo = {
  id: 'test-id',
  text: '# Hello',
  color: '#f6e05e',
  x: 100,
  y: 150,
  mode: 'edit',
};

describe('createNoteElement', () => {
  test('returns a div with class memo-note', () => {
    const el = createNoteElement(baseMemo, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(el.tagName).toBe('DIV');
    expect(el.classList.contains('memo-note')).toBe(true);
  });

  test('positions note at memo.x and memo.y', () => {
    const el = createNoteElement(baseMemo, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(el.style.left).toBe('100px');
    expect(el.style.top).toBe('150px');
  });

  test('applies memo.color as background', () => {
    const el = createNoteElement(baseMemo, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(el.style.backgroundColor).toBe('rgb(246, 224, 94)');
  });

  test('edit mode: contains a textarea, no preview div', () => {
    const el = createNoteElement({ ...baseMemo, mode: 'edit' }, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(el.querySelector('textarea.memo-textarea')).not.toBeNull();
    expect(el.querySelector('.memo-preview')).toBeNull();
  });

  test('preview mode: contains preview div, no textarea', () => {
    const el = createNoteElement({ ...baseMemo, mode: 'preview' }, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(el.querySelector('.memo-preview')).not.toBeNull();
    expect(el.querySelector('textarea.memo-textarea')).toBeNull();
  });

  test('preview mode: calls renderMarkdown with note text', () => {
    createNoteElement({ ...baseMemo, mode: 'preview' }, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(global.renderMarkdown).toHaveBeenCalledWith('# Hello');
  });

  test('edit mode: toggle button shows Md label', () => {
    const el = createNoteElement({ ...baseMemo, mode: 'edit' }, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(el.querySelector('[data-action="toggle"]').textContent).toBe('Md');
  });

  test('preview mode: toggle button shows Ed label', () => {
    const el = createNoteElement({ ...baseMemo, mode: 'preview' }, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(el.querySelector('[data-action="toggle"]').textContent).toBe('Ed');
  });

  test('applies memo.width and memo.height when provided', () => {
    const el = createNoteElement({ ...baseMemo, width: 320, height: 200 }, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(el.style.width).toBe('320px');
    expect(el.style.height).toBe('200px');
  });

  test('does not set width/height style when not provided', () => {
    const el = createNoteElement(baseMemo, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(el.style.width).toBe('');
    expect(el.style.height).toBe('');
  });

  test('textarea has correct initial value', () => {
    const el = createNoteElement(baseMemo, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(el.querySelector('textarea.memo-textarea').value).toBe('# Hello');
  });

  test('clicking close button calls onClose with memo id', () => {
    const onClose = jest.fn();
    const el = createNoteElement(baseMemo, { onUpdate: jest.fn(), onClose });
    el.querySelector('[data-action="close"]').click();
    expect(onClose).toHaveBeenCalledWith('test-id');
  });

  test('clicking toggle in edit mode calls onUpdate with mode: preview', () => {
    const onUpdate = jest.fn();
    const el = createNoteElement({ ...baseMemo, mode: 'edit' }, { onUpdate, onClose: jest.fn() });
    el.querySelector('[data-action="toggle"]').click();
    expect(onUpdate).toHaveBeenCalledWith('test-id', { mode: 'preview' });
  });

  test('clicking toggle in preview mode calls onUpdate with mode: edit', () => {
    const onUpdate = jest.fn();
    const el = createNoteElement({ ...baseMemo, mode: 'preview' }, { onUpdate, onClose: jest.fn() });
    el.querySelector('[data-action="toggle"]').click();
    expect(onUpdate).toHaveBeenCalledWith('test-id', { mode: 'edit' });
  });

  test('body is visible by default', () => {
    const el = createNoteElement(baseMemo, { onUpdate: jest.fn(), onClose: jest.fn() });
    const body = el.querySelector('.memo-textarea');
    expect(body.style.display).toBe('');
  });

  test('collapsed memo hides body on create', () => {
    const el = createNoteElement({ ...baseMemo, collapsed: true }, { onUpdate: jest.fn(), onClose: jest.fn() });
    const body = el.querySelector('.memo-textarea');
    expect(body.style.display).toBe('none');
  });

  test('collapse button shows ▼ when expanded', () => {
    const el = createNoteElement(baseMemo, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(el.querySelector('[data-action="collapse"]').textContent).toBe('▼');
  });

  test('collapse button shows ▶ when collapsed', () => {
    const el = createNoteElement({ ...baseMemo, collapsed: true }, { onUpdate: jest.fn(), onClose: jest.fn() });
    expect(el.querySelector('[data-action="collapse"]').textContent).toBe('▶');
  });

  test('clicking collapse button collapses body and calls onUpdate', () => {
    const onUpdate = jest.fn();
    const el = createNoteElement(baseMemo, { onUpdate, onClose: jest.fn() });
    el.querySelector('[data-action="collapse"]').click();
    expect(el.querySelector('.memo-textarea').style.display).toBe('none');
    expect(onUpdate).toHaveBeenCalledWith('test-id', { collapsed: true });
  });

  test('clicking collapse button on collapsed memo expands body and calls onUpdate', () => {
    const onUpdate = jest.fn();
    const el = createNoteElement({ ...baseMemo, collapsed: true }, { onUpdate, onClose: jest.fn() });
    el.querySelector('[data-action="collapse"]').click();
    expect(el.querySelector('.memo-textarea').style.display).toBe('');
    expect(onUpdate).toHaveBeenCalledWith('test-id', { collapsed: false });
  });
});

describe('clampToViewport', () => {
  const { clampToViewport } = require('../src/note-element');
  test('moves an off-screen note back into the window', () => {
    const el = document.createElement('div');
    el.style.left = '-50px';
    el.style.top = '99999px';
    document.body.appendChild(el);
    expect(clampToViewport(el)).toBe(true);
    expect(parseInt(el.style.left)).toBe(0);
    expect(parseInt(el.style.top)).toBeLessThan(99999);
    expect(clampToViewport(el)).toBe(false);
  });
});

describe('manual save shortcut', () => {
  test('Ctrl+S saves text immediately and prevents browser save', () => {
    const onUpdate = jest.fn();
    const el = createNoteElement(
      { id: 'k', text: 'hi', color: '#fff', x: 0, y: 0, mode: 'edit' },
      { onUpdate, onClose: jest.fn() }
    );
    const ta = el.querySelector('textarea');
    ta.value = 'changed';
    const ev = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true });
    ta.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(onUpdate).toHaveBeenCalledWith('k', { text: 'changed' });
  });
});
