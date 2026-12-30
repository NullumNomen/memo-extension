import { siteKey } from '../shared/site';
import { isContextValid, loadMemos, MEMO_PREFIX, saveMemo, updateMemo } from '../shared/storage';
import { PING, type Memo } from '../shared/types';
import css from './note.css';
import { NoteView } from './note';

const HOST_TAG = 'memo-notes-host';
// Without this, page shortcuts would fire while typing: events leaving the
// shadow root look like they come from the host, not from a text field.
const KEPT_EVENTS = ['keydown', 'keypress', 'keyup', 'beforeinput', 'input', 'copy', 'cut', 'paste'];

/** The closed shadow root keeps page scripts from reading notes and page CSS from styling them. */
function createLayer(): ShadowRoot {
  // Left over from a content script that an extension update cut off
  document.querySelectorAll(HOST_TAG).forEach((old) => old.remove());

  const host = document.createElement(HOST_TAG);
  const style = {
    all: 'initial', position: 'fixed', top: '0', left: '0', width: '0', height: '0', 'z-index': '2147483647',
  };
  for (const [name, value] of Object.entries(style)) host.style.setProperty(name, value, 'important');

  const root = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  root.adoptedStyleSheets = [sheet];
  for (const type of KEPT_EVENTS) root.addEventListener(type, (e) => e.stopPropagation());
  document.documentElement.append(host);
  return root;
}

function start(): void {
  const site = siteKey(location.href);
  const root = createLayer();
  const notes = new Map<string, NoteView>();

  function remove(id: string): void {
    void notes.get(id)?.flush();
    notes.get(id)?.destroy();
    notes.delete(id);
  }

  async function close(note: NoteView): Promise<void> {
    if (!isContextValid()) {
      if (!note.hasUnsavedText || confirm('This note has unsaved text. Close it anyway?')) remove(note.memo.id);
      return;
    }
    if (await note.flush()) await updateMemo(note.memo.id, { hidden: true });
  }

  function render(memo: Memo): void {
    remove(memo.id);
    const note = new NoteView(memo, {
      onUpdate: (changes) => updateMemo(memo.id, changes),
      onClose: () => void close(note),
    });
    notes.set(memo.id, note);
    root.append(note.el);
    note.clamp();
  }

  function apply(id: string, memo: Memo | undefined): void {
    if (!memo || memo.hidden || siteKey(memo.pageUrl) !== site) {
      remove(id);
      return;
    }
    const note = notes.get(id);
    if (!note) {
      render(memo);
      return;
    }
    note.memo = memo;
    // Never replace a note under the user's cursor or with text still to be saved
    const typing = note.textarea !== null && root.activeElement === note.textarea;
    if (!typing && !note.hasUnsavedText && note.isOutdated(memo)) render(memo);
  }

  async function sync(): Promise<void> {
    const memos = new Map((await loadMemos()).map((memo) => [memo.id, memo]));
    for (const id of new Set([...notes.keys(), ...memos.keys()])) apply(id, memos.get(id));
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    for (const [key, { newValue }] of Object.entries(changes)) {
      if (key.startsWith(MEMO_PREFIX)) apply(key.slice(MEMO_PREFIX.length), newValue as Memo | undefined);
    }
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message === PING) sendResponse(true);
  });

  window.addEventListener('resize', () => notes.forEach((note) => note.clamp()));

  window.addEventListener('pagehide', () => {
    if (!isContextValid()) return;
    for (const note of notes.values()) {
      if (!note.hasUnsavedText) continue;
      // The page may be gone before a read-then-write update could finish
      saveMemo({ ...note.memo, text: note.text, updatedAt: Date.now() }).catch(() => {});
    }
  });

  // Coming back through the back/forward cache: catch up on missed changes
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && isContextValid()) void sync();
  });

  void sync();
}

// "<all_urls>" also matches bare XML and SVG files, where notes cannot be shown
if (document.documentElement instanceof HTMLElement) start();
