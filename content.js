// Globals provided by files listed before this one in manifest content_scripts:
// loadMemos, addMemo, updateMemo, deleteMemo, siteKey (from src/storage.js)
// createNoteElement, clampToViewport (from src/note-element.js)

const activeNotes = new Map(); // id -> DOM element
// Hash ignored: popup's tab.url and location.href must compare equal
function currentUrl() {
  return location.href.split('#')[0];
}

function renderNote(memo) {
  if (activeNotes.has(memo.id)) {
    activeNotes.get(memo.id).remove();
  }
  const el = createNoteElement(memo, {
    onUpdate: (id, changes) => updateMemo(id, changes),
    onClose: (id) => updateMemo(id, { hidden: true }),
  });
  document.body.appendChild(el);
  clampToViewport(el);
  el.dataset.text = memo.text || '';
  activeNotes.set(memo.id, el);
}

function removeNote(id) {
  if (activeNotes.has(id)) {
    activeNotes.get(id).remove();
    activeNotes.delete(id);
  }
}

function init() {
  loadMemos((memos) => memos.filter((m) => !m.hidden && siteKey(m.pageUrl) === siteKey(currentUrl())).forEach(renderNote));
}

window.addEventListener('resize', () => activeNotes.forEach(clampToViewport));

// SPA navigation changes URL without reloading the content script
let lastUrl = currentUrl();
setInterval(() => {
  const url = currentUrl();
  if (url === lastUrl) return;
  lastUrl = url;
  [...activeNotes.keys()].forEach(removeNote);
  init();
}, 500);


chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;

  for (const [key, { newValue }] of Object.entries(changes)) {
    if (!key.startsWith('memo-')) continue;
    const id = key.slice('memo-'.length); // storage key is memo-<id>, id has no prefix

    if (!newValue || newValue.hidden || siteKey(newValue.pageUrl) !== siteKey(currentUrl())) {
      removeNote(id);
      continue;
    }

    const existing = activeNotes.get(id);
    if (!existing) {
      renderNote(newValue);
      continue;
    }

    // Skip re-render while the user is actively typing in this note
    const textarea = existing.querySelector('textarea.memo-textarea');
    if (textarea && document.activeElement === textarea) continue;

    // Re-render when mode changed or text was edited elsewhere (e.g. manage page)
    const currentMode = textarea ? 'edit' : 'preview';
    if (currentMode !== newValue.mode || existing.dataset.text !== (newValue.text || '')) renderNote(newValue);
  }
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
