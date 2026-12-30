import { siteKey } from '../shared/site';
import { addMemo, deleteMemo, generateId, loadMemos, saveErrorMessage, updateMemo } from '../shared/storage';
import { PING, type Memo } from '../shared/types';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let currentTab: chrome.tabs.Tab | undefined;
let showAll = false;

function showError(message: string): void {
  $('error').textContent = message;
  $('error').hidden = !message;
}

/** Runs a storage action, then redraws the list; failures are shown, not swallowed. */
async function run(action: () => Promise<void>): Promise<void> {
  showError('');
  try {
    await action();
  } catch (error) {
    showError(saveErrorMessage(error));
  }
  await refreshList();
}

async function ping(tabId: number): Promise<boolean> {
  try {
    return (await chrome.tabs.sendMessage(tabId, PING, { frameId: 0 })) === true;
  } catch {
    return false;
  }
}

/**
 * Tabs opened before the extension was installed have no content script yet.
 * Returns false where Chrome does not allow one (chrome://, the Web Store, ...).
 */
async function ensureContentScript(): Promise<boolean> {
  const tabId = currentTab?.id;
  if (tabId === undefined) return false;
  if (await ping(tabId)) return true;
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
  } catch {
    return false;
  }
  return ping(tabId);
}

function titleOf(text: string): string {
  const maxLen = 30;
  const firstLine = text.split('\n')[0].replace(/^#+\s*/, '');
  return firstLine.length > maxLen ? firstLine.slice(0, maxLen) + '…' : firstLine || 'Empty note';
}

function createSiteLink(memo: Memo): HTMLElement {
  const link = document.createElement('a');
  link.className = 'page-group';
  link.textContent = siteKey(memo.pageUrl) || '(unknown site)';
  link.title = memo.pageUrl || '';
  link.href = memo.pageUrl || '#';
  link.addEventListener('click', (e) => {
    e.preventDefault();
    if (memo.pageUrl) void chrome.tabs.create({ url: memo.pageUrl });
  });
  return link;
}

function createActionButton(kind: 'restore' | 'delete', label: string, onClick: () => void): HTMLElement {
  const btn = document.createElement('button');
  btn.className = `note-action-btn note-action-${kind}`;
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  return btn;
}

function createItem(memo: Memo): HTMLElement {
  // "All notes" shows every note in its own color and offers no restore:
  // restoring only makes sense on the site the note belongs to
  const restorable = !!memo.hidden && !showAll;

  const item = document.createElement('div');
  item.className = 'note-item' + (restorable ? ' note-item--hidden' : '');
  if (!restorable) item.style.backgroundColor = memo.color;

  const label = document.createElement('span');
  label.className = 'note-item-label';
  label.textContent = titleOf(memo.text || '');

  const actions = document.createElement('div');
  actions.className = 'note-item-actions';
  if (restorable) {
    actions.append(createActionButton('restore', 'Restore', () => void run(async () => {
      await updateMemo(memo.id, { hidden: false });
      await ensureContentScript();
    })));
  }
  actions.append(createActionButton('delete', 'Delete', () => void run(() => deleteMemo(memo.id))));

  // Read-only preview: lets you view a memo from any site without restoring it there
  const body = document.createElement('div');
  body.className = 'note-item-body';
  body.hidden = true;
  body.textContent = memo.text || '(empty)';
  label.addEventListener('click', () => { body.hidden = !body.hidden; });

  item.append(label, actions, body);
  return item;
}

async function refreshList(): Promise<void> {
  let memos = await loadMemos();
  if (showAll) {
    memos.sort((a, b) => siteKey(a.pageUrl).localeCompare(siteKey(b.pageUrl)));
  } else {
    const site = siteKey(currentTab?.url);
    memos = memos.filter((memo) => siteKey(memo.pageUrl) === site);
  }

  const rows: HTMLElement[] = [];
  let lastSite: string | null = null;
  for (const memo of memos) {
    const site = siteKey(memo.pageUrl);
    if (showAll && site !== lastSite) rows.push(createSiteLink(memo));
    lastSite = site;
    rows.push(createItem(memo));
  }
  $('note-list').replaceChildren(...rows);
  $('empty-state').hidden = memos.length > 0;
}

function setView(all: boolean): void {
  showAll = all;
  $('tab-page').classList.toggle('selected', !all);
  $('tab-all').classList.toggle('selected', all);
  void refreshList();
}

async function createNote(): Promise<void> {
  const btn = $<HTMLButtonElement>('new-note-btn');
  btn.disabled = true;
  try {
    if (!(await ensureContentScript())) {
      showError("Notes can't be shown on this page. Try a regular website.");
      return;
    }
    await run(() => addMemo({
      id: generateId(),
      pageUrl: (currentTab?.url ?? '').split('#')[0],
      text: '',
      color: document.querySelector<HTMLElement>('.swatch.selected')?.dataset.color ?? '#f6e05e',
      x: 60 + Math.floor(Math.random() * 400),
      y: 60 + Math.floor(Math.random() * 200),
      mode: 'edit',
    }));
  } finally {
    btn.disabled = false;
  }
}

$('tab-page').addEventListener('click', () => setView(false));
$('tab-all').addEventListener('click', () => setView(true));
$('manage-btn').addEventListener('click', () => {
  void chrome.tabs.create({ url: chrome.runtime.getURL('manage.html') });
});
$('new-note-btn').addEventListener('click', () => void createNote());

const swatches = document.querySelectorAll('.swatch');
swatches.forEach((swatch) => {
  swatch.addEventListener('click', () => {
    swatches.forEach((s) => s.classList.toggle('selected', s === swatch));
  });
});

void (async () => {
  [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await refreshList();
})();
