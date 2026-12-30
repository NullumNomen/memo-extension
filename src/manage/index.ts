import { applyFormat, type FormatName } from '../shared/format';
import { renderMarkdown } from '../shared/markdown';
import { siteKey } from '../shared/site';
import { createdAtOf, deleteMemo, loadMemos, saveErrorMessage, saveMemo, updateMemo } from '../shared/storage';
import type { Memo } from '../shared/types';

const SAVE_DELAY = 400;
const SAVED_FLASH = 1200;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const editor = $<HTMLTextAreaElement>('editor');

let memos: Memo[] = [];
let selectedId: string | null = null;
let previewing = false;
let query = '';
let justSaved = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let flashTimer: ReturnType<typeof setTimeout> | undefined;

/** Typed text that storage has not confirmed yet, by memo id. */
const unsaved = new Map<string, string>();
const saveErrors = new Map<string, string>();

function currentMemo(): Memo | undefined {
  return memos.find((m) => m.id === selectedId);
}

function titleOf(memo: Memo): string {
  const first = (memo.text || '').split('\n').find((l) => l.trim()) ?? '';
  return first.replace(/^#+\s*/, '') || 'Empty note';
}

function matches(memo: Memo): boolean {
  const q = query.toLowerCase();
  return !q || (memo.text || '').toLowerCase().includes(q) || siteKey(memo.pageUrl).toLowerCase().includes(q);
}

function formatDate(ts: number | null | undefined): string {
  return ts ? new Date(ts).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—';
}

function createRow(memo: Memo): HTMLElement {
  const row = document.createElement('div');
  row.className = 'memo-row';
  row.classList.toggle('selected', memo.id === selectedId);
  row.classList.toggle('hidden-memo', !!memo.hidden);
  const dot = document.createElement('span');
  dot.className = 'memo-dot';
  dot.style.background = memo.color;
  const title = document.createElement('span');
  title.className = 'memo-title';
  title.textContent = titleOf(memo);
  row.append(dot, title);
  row.addEventListener('click', () => select(memo.id));
  return row;
}

function renderList(): void {
  const rows: HTMLElement[] = [];
  let lastSite: string | null = null;
  const sorted = memos.filter(matches).sort((a, b) => siteKey(a.pageUrl).localeCompare(siteKey(b.pageUrl)));
  for (const memo of sorted) {
    const site = siteKey(memo.pageUrl);
    if (site !== lastSite) {
      const group = document.createElement('div');
      group.className = 'site-group';
      group.textContent = site || '(unknown site)';
      rows.push(group);
    }
    lastSite = site;
    rows.push(createRow(memo));
  }
  $('memo-list').replaceChildren(...rows);
}

function renderMeta(memo: Memo): void {
  const error = saveErrors.get(memo.id);
  $('meta').classList.toggle('meta--error', !!error);
  $('meta').textContent = error
    ? `⚠ ${error}`
    : `Created ${formatDate(createdAtOf(memo))} · Modified ${formatDate(memo.updatedAt)}` +
      (justSaved ? ' · Saved ✓' : '');
}

function renderMain(): void {
  const memo = currentMemo();
  document.body.classList.toggle('no-selection', !memo);
  if (!memo) return;
  const link = $<HTMLAnchorElement>('page-link');
  link.textContent = memo.pageUrl || '';
  link.href = memo.pageUrl || '#';
  renderMeta(memo);
  $('mode-btn').textContent = previewing ? 'Edit' : 'Preview';
  editor.hidden = previewing;
  $('format-bar').hidden = previewing;
  $('preview').hidden = !previewing;
  if (document.activeElement !== editor) editor.value = memo.text || '';
  if (previewing) $('preview').innerHTML = renderMarkdown(memo.text || '');
}

function select(id: string): void {
  if (selectedId) void save(selectedId);
  selectedId = id;
  previewing = false;
  justSaved = false;
  editor.value = currentMemo()?.text || '';
  renderList();
  renderMain();
}

async function refresh(): Promise<void> {
  const loaded = await loadMemos();
  memos = loaded.map((m) => (unsaved.has(m.id) ? { ...m, text: unsaved.get(m.id)! } : m));
  if (selectedId && !currentMemo()) selectedId = null;
  renderList();
  renderMain();
}

/** Saves typed text of one memo. Failed text stays in `unsaved` and on screen. */
async function save(id: string): Promise<boolean> {
  clearTimeout(saveTimer);
  const text = unsaved.get(id);
  if (text === undefined) return true;
  try {
    await updateMemo(id, { text });
    if (unsaved.get(id) === text) unsaved.delete(id);
    saveErrors.delete(id);
  } catch (error) {
    saveErrors.set(id, saveErrorMessage(error));
  }
  renderMain();
  return !saveErrors.has(id);
}

async function saveNow(): Promise<void> {
  const id = selectedId;
  if (!id || !(await save(id)) || id !== selectedId) return;
  justSaved = true;
  renderMain();
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { justSaved = false; renderMain(); }, SAVED_FLASH);
}

function format(name: FormatName): void {
  if (!currentMemo() || editor.hidden) return;
  const r = applyFormat(name, editor.value, editor.selectionStart, editor.selectionEnd);
  editor.focus();
  editor.setSelectionRange(r.start, r.end);
  // insertText keeps the browser's undo stack; fall back if unsupported
  if (!document.execCommand('insertText', false, r.text)) {
    editor.setRangeText(r.text, r.start, r.end, 'end');
    editor.dispatchEvent(new Event('input'));
  }
  editor.setSelectionRange(r.selStart, r.selEnd);
}

editor.addEventListener('input', () => {
  const memo = currentMemo();
  if (!memo) return;
  memo.text = editor.value;
  memo.updatedAt = Date.now();
  unsaved.set(memo.id, memo.text);
  renderList();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void save(memo.id), SAVE_DELAY);
});

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    void saveNow();
  }
});

const SHORTCUT_FORMATS: Partial<Record<string, FormatName>> = { b: 'bold', i: 'italic', k: 'link' };
editor.addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
  const name = SHORTCUT_FORMATS[e.key.toLowerCase()];
  if (name) {
    e.preventDefault();
    format(name);
  }
});

document.querySelectorAll<HTMLElement>('#format-bar [data-fmt]').forEach((btn) => {
  btn.addEventListener('mousedown', (e) => e.preventDefault()); // keep selection in editor
  btn.addEventListener('click', () => format(btn.dataset.fmt as FormatName));
});

$('mode-btn').addEventListener('click', () => { previewing = !previewing; renderMain(); });

$('delete-btn').addEventListener('click', async () => {
  const memo = currentMemo();
  if (!memo || !confirm('Delete this note?')) return;
  clearTimeout(saveTimer);
  unsaved.delete(memo.id);
  saveErrors.delete(memo.id);
  await deleteMemo(memo.id);
  await refresh();
});

$('page-link').addEventListener('click', (e) => {
  e.preventDefault();
  const url = currentMemo()?.pageUrl;
  if (url) void chrome.tabs.create({ url });
});

$('sidebar-toggle').addEventListener('click', () => document.body.classList.toggle('sidebar-hidden'));

$<HTMLInputElement>('search').addEventListener('input', (e) => {
  query = (e.target as HTMLInputElement).value.trim();
  renderList();
});

// Ask before closing only when text really could not be saved
window.addEventListener('beforeunload', (e) => {
  if (saveErrors.size > 0) e.preventDefault();
});

window.addEventListener('pagehide', () => {
  for (const [id, text] of unsaved) {
    const memo = memos.find((m) => m.id === id);
    if (memo) saveMemo({ ...memo, text, updatedAt: Date.now() }).catch(() => {});
  }
});

chrome.storage.onChanged.addListener((_changes, area) => {
  if (area === 'sync') void refresh();
});

void refresh();
