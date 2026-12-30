import type { Memo, MemoChanges } from './types';

export const MEMO_PREFIX = 'memo-';

export function generateId(): string {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

/** Old memos have no createdAt; the id prefix is Date.now() in base 36. */
export function createdAtOf(memo: Pick<Memo, 'id' | 'createdAt'>): number | null {
  if (memo.createdAt) return memo.createdAt;
  const ts = parseInt(memo.id.split('-')[0], 36);
  return Number.isFinite(ts) ? ts : null;
}

export function memoKey(id: string): string {
  return MEMO_PREFIX + id;
}

/** False in a page whose content script outlived an extension update. */
export function isContextValid(): boolean {
  try {
    return !!chrome.runtime?.id;
  } catch {
    return false;
  }
}

/** Turns a storage failure into a message that can be shown to the user. */
export function saveErrorMessage(error: unknown): string {
  if (!isContextValid()) return 'Not saved: MemoDesk was updated. Copy your text, then reload this page.';
  const raw = error instanceof Error ? error.message : String(error);
  // Chrome reports both QUOTA_BYTES_PER_ITEM and kQuotaBytesPerItem styles
  const code = raw.replaceAll('_', '').toLowerCase();
  if (code.includes('quotabytesperitem')) return 'Not saved: this note is too long (max about 8 KB).';
  if (code.includes('quotabytes')) return 'Not saved: storage is full. Delete some notes.';
  if (code.includes('maxitems')) return 'Not saved: too many notes. Delete some first.';
  if (code.includes('maxwrite')) return 'Not saved: too many changes at once. Try again in a minute.';
  return `Not saved: ${raw}`;
}

export async function loadMemos(): Promise<Memo[]> {
  const items = await chrome.storage.sync.get(null);
  return Object.entries(items)
    .filter(([key]) => key.startsWith(MEMO_PREFIX))
    .map(([, value]) => value as Memo);
}

/** Writes a whole memo in one call, so it can still finish while a page is closing. */
export async function saveMemo(memo: Memo): Promise<void> {
  await chrome.storage.sync.set({ [memoKey(memo.id)]: memo });
}

export async function addMemo(memo: Memo): Promise<void> {
  const now = Date.now();
  await saveMemo({ createdAt: now, updatedAt: now, ...memo });
}

let lastUpdate: Promise<void> = Promise.resolve();

/**
 * Merges changes into a stored memo; does nothing if the memo is gone.
 * Updates run one after another, so two quick ones cannot overwrite each other.
 */
export function updateMemo(id: string, changes: MemoChanges): Promise<void> {
  const run = async () => {
    const key = memoKey(id);
    const memo = (await chrome.storage.sync.get(key))[key] as Memo | undefined;
    if (!memo) return;
    // updatedAt tracks content edits only, not moves/resizes/collapse
    const stamp = 'text' in changes ? { updatedAt: Date.now() } : {};
    await saveMemo({ ...memo, ...changes, ...stamp });
  };
  const result = lastUpdate.then(run);
  lastUpdate = result.catch(() => {});
  return result;
}

export async function deleteMemo(id: string): Promise<void> {
  await chrome.storage.sync.remove(memoKey(id));
}
