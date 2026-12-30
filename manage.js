let memos = [];
let selectedId = null;
let previewing = false;
let query = '';

const $ = (id) => document.getElementById(id);

function titleOf(memo) {
  const first = (memo.text || '').split('\n').find((l) => l.trim()) || '';
  return first.replace(/^#+\s*/, '') || 'Empty note';
}

function matches(memo) {
  if (!query) return true;
  const q = query.toLowerCase();
  return (memo.text || '').toLowerCase().includes(q) ||
    siteKey(memo.pageUrl).toLowerCase().includes(q);
}

function renderList() {
  const list = $('memo-list');
  list.textContent = '';
  const sorted = memos.filter(matches).sort((a, b) =>
    siteKey(a.pageUrl).localeCompare(siteKey(b.pageUrl)));

  let lastSite = null;
  sorted.forEach((memo) => {
    const site = siteKey(memo.pageUrl);
    if (site !== lastSite) {
      lastSite = site;
      const group = document.createElement('div');
      group.className = 'site-group';
      group.textContent = site || '(unknown site)';
      list.appendChild(group);
    }
    const row = document.createElement('div');
    row.className = 'memo-row' + (memo.id === selectedId ? ' selected' : '') +
      (memo.hidden ? ' hidden-memo' : '');
    const dot = document.createElement('span');
    dot.className = 'memo-dot';
    dot.style.background = memo.color;
    const title = document.createElement('span');
    title.className = 'memo-title';
    title.textContent = titleOf(memo);
    row.append(dot, title);
    row.addEventListener('click', () => select(memo.id));
    list.appendChild(row);
  });
}

function currentMemo() {
  return memos.find((m) => m.id === selectedId);
}

function fmtDate(ts) {
  return ts ? new Date(ts).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—';
}

function renderMain() {
  const memo = currentMemo();
  document.body.classList.toggle('no-selection', !memo);
  if (!memo) return;
  const link = $('page-link');
  link.textContent = memo.pageUrl || '';
  link.href = memo.pageUrl || '#';
  $('meta').textContent = `Created ${fmtDate(createdAtOf(memo))} · Modified ${fmtDate(memo.updatedAt)}`;
  $('mode-btn').textContent = previewing ? 'Edit' : 'Preview';
  $('editor').hidden = previewing;
  $('format-bar').hidden = previewing;
  $('preview').hidden = !previewing;
  if (document.activeElement !== $('editor')) $('editor').value = memo.text || '';
  if (previewing) $('preview').innerHTML = renderMarkdown(memo.text || '');
}

function select(id) {
  selectedId = id;
  previewing = false;
  $('editor').value = currentMemo()?.text || '';
  renderList();
  renderMain();
}

function refresh() {
  loadMemos((loaded) => {
    memos = loaded;
    if (selectedId && !currentMemo()) selectedId = null;
    renderList();
    renderMain();
  });
}

let saveTimer;
let savedFlashTimer;

function saveNow() {
  const memo = currentMemo();
  if (!memo) return;
  clearTimeout(saveTimer);
  updateMemo(memo.id, { text: memo.text || '' }, () => {
    $('meta').textContent += ' · Saved ✓';
    clearTimeout(savedFlashTimer);
    savedFlashTimer = setTimeout(renderMain, 1200);
  });
}

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    saveNow();
  }
});

$('editor').addEventListener('input', () => {
  const memo = currentMemo();
  if (!memo) return;
  memo.text = $('editor').value;
  memo.updatedAt = Date.now();
  renderList();
  clearTimeout(saveTimer);
  const id = memo.id;
  const text = memo.text;
  saveTimer = setTimeout(() => updateMemo(id, { text }), 400);
});

function format(name) {
  const ta = $('editor');
  if (!currentMemo() || ta.hidden) return;
  const r = applyFormat(name, ta.value, ta.selectionStart, ta.selectionEnd);
  ta.focus();
  ta.setSelectionRange(r.start, r.end);
  // insertText keeps the browser's undo stack; fall back if unsupported
  if (!document.execCommand('insertText', false, r.text)) {
    ta.setRangeText(r.text, r.start, r.end, 'end');
    ta.dispatchEvent(new Event('input'));
  }
  ta.setSelectionRange(r.selStart, r.selEnd);
}

document.querySelectorAll('#format-bar [data-fmt]').forEach((btn) => {
  btn.addEventListener('mousedown', (e) => e.preventDefault()); // keep selection in editor
  btn.addEventListener('click', () => format(btn.dataset.fmt));
});

const SHORTCUT_FORMATS = { b: 'bold', i: 'italic', k: 'link' };
$('editor').addEventListener('keydown', (e) => {
  const name = (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && SHORTCUT_FORMATS[e.key.toLowerCase()];
  if (name) { e.preventDefault(); format(name); }
});

$('mode-btn').addEventListener('click', () => { previewing = !previewing; renderMain(); });

$('delete-btn').addEventListener('click', () => {
  const memo = currentMemo();
  if (!memo || !confirm('Delete this note?')) return;
  deleteMemo(memo.id, () => { selectedId = null; refresh(); });
});

$('page-link').addEventListener('click', (e) => {
  e.preventDefault();
  const url = currentMemo()?.pageUrl;
  if (url) chrome.tabs.create({ url });
});

$('sidebar-toggle').addEventListener('click', () => document.body.classList.toggle('sidebar-hidden'));

$('search').addEventListener('input', (e) => { query = e.target.value.trim(); renderList(); });

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync') refresh();
});

refresh();
