const MEMO_PREFIX = 'memo-';

function generateId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

// Old memos have no createdAt; the id prefix is Date.now() in base 36
function createdAtOf(memo) {
  if (memo.createdAt) return memo.createdAt;
  const ts = parseInt(String(memo.id).split('-')[0], 36);
  return Number.isFinite(ts) ? ts : null;
}

function memoKey(id) {
  return `${MEMO_PREFIX}${id}`;
}

const SECOND_LEVEL_LABELS = ['co', 'com', 'ne', 'or', 'ac', 'go', 'gov', 'org', 'net', 'edu'];

// Notes are shared per site: meet.google.com and mail.google.com -> google.com
function siteKey(url) {
  let host;
  try {
    host = new URL(url).hostname;
  } catch (_) {
    return url || '';
  }
  if (!host || /^[\d.]+$/.test(host) || host.includes(':')) return host;
  const labels = host.split('.');
  if (labels.length <= 2) return host;
  const keep = labels[labels.length - 1].length === 2 &&
    SECOND_LEVEL_LABELS.includes(labels[labels.length - 2]) ? 3 : 2;
  return labels.slice(-keep).join('.');
}

function isContextValid() {
  try {
    return !!chrome.runtime?.id;
  } catch (_) {
    return false;
  }
}

function loadMemos(callback) {
  if (!isContextValid()) { callback([]); return; }
  try {
    chrome.storage.sync.get(null, (items) => {
      if (chrome.runtime.lastError) { callback([]); return; }
      const memos = Object.entries(items)
        .filter(([key]) => key.startsWith(MEMO_PREFIX))
        .map(([, val]) => val);
      callback(memos);
    });
  } catch (_) {
    callback([]);
  }
}

function addMemo(memo, callback) {
  if (!isContextValid()) { if (callback) callback(); return; }
  try {
    const now = Date.now();
    const stored = { createdAt: now, updatedAt: now, ...memo };
    chrome.storage.sync.set({ [memoKey(memo.id)]: stored }, () => {
      if (callback) callback();
    });
  } catch (_) {
    if (callback) callback();
  }
}

function updateMemo(id, changes, callback) {
  if (!isContextValid()) { if (callback) callback(); return; }
  const key = memoKey(id);
  try {
    chrome.storage.sync.get(key, (items) => {
      if (chrome.runtime.lastError) { if (callback) callback(); return; }
      const memo = items[key];
      if (!memo) { if (callback) callback(); return; }
      // updatedAt tracks content edits only, not moves/resizes/collapse
      const stamp = 'text' in changes ? { updatedAt: Date.now() } : {};
      chrome.storage.sync.set({ [key]: { ...memo, ...changes, ...stamp } }, () => {
        if (callback) callback();
      });
    });
  } catch (_) {
    if (callback) callback();
  }
}

function deleteMemo(id, callback) {
  if (!isContextValid()) { if (callback) callback(); return; }
  try {
    chrome.storage.sync.remove(memoKey(id), () => {
      if (callback) callback();
    });
  } catch (_) {
    if (callback) callback();
  }
}

if (typeof module !== 'undefined') {
  module.exports = { MEMO_PREFIX, siteKey, createdAtOf, generateId, memoKey, loadMemos, addMemo, updateMemo, deleteMemo };
}
