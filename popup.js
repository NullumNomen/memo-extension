function getSelectedColor() {
  return document.querySelector('.swatch.selected')?.dataset.color || '#f6e05e';
}

function truncate(text, maxLen) {
  const firstLine = text.split('\n')[0].replace(/^#+\s*/, '');
  return firstLine.length > maxLen
    ? firstLine.slice(0, maxLen) + '…'
    : firstLine || 'Empty note';
}

function renderNoteList(memos, grouped) {
  const list = document.getElementById('note-list');
  const empty = document.getElementById('empty-state');

  list.querySelectorAll('.note-item, .page-group').forEach((el) => el.remove());

  if (memos.length === 0) {
    empty.style.display = 'block';
    return;
  }

  empty.style.display = 'none';
  let lastUrl = null;
  memos.forEach((memo) => {
    if (grouped && siteKey(memo.pageUrl) !== lastUrl) {
      lastUrl = siteKey(memo.pageUrl);
      const group = document.createElement('a');
      group.className = 'page-group';
      group.textContent = lastUrl || '(unknown site)';
      group.title = memo.pageUrl || '';
      group.href = memo.pageUrl || '#';
      group.addEventListener('click', (e) => {
        e.preventDefault();
        if (memo.pageUrl) chrome.tabs.create({ url: memo.pageUrl });
      });
      list.appendChild(group);
    }

    const item = document.createElement('div');
    // All notes always shows the memo's own color; gray hidden style is only for This site
    const dimmed = memo.hidden && !grouped;
    item.className = 'note-item' + (dimmed ? ' note-item--hidden' : '');
    item.style.backgroundColor = dimmed ? '' : memo.color;

    const label = document.createElement('span');
    label.className = 'note-item-label';
    label.textContent = truncate(memo.text, 30);

    const actions = document.createElement('div');
    actions.className = 'note-item-actions';

    // Restore only on the current site; All notes is read-only for hidden state
    if (memo.hidden && !grouped) {
      const restoreBtn = document.createElement('button');
      restoreBtn.className = 'note-action-btn note-action-restore';
      restoreBtn.textContent = 'Restore';
      restoreBtn.addEventListener('click', () => {
        updateMemo(memo.id, { hidden: false }, refreshList);
      });
      actions.appendChild(restoreBtn);
    }

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'note-action-btn note-action-delete';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', () => {
      deleteMemo(memo.id, refreshList);
    });
    actions.appendChild(deleteBtn);

    // Read-only preview: lets you view a memo from any site without restoring it there
    const body = document.createElement('div');
    body.className = 'note-item-body';
    body.hidden = true;
    body.textContent = memo.text || '(empty)';

    label.addEventListener('click', () => { body.hidden = !body.hidden; });

    item.appendChild(label);
    item.appendChild(actions);
    item.appendChild(body);
    list.appendChild(item);
  });
}

let currentPageUrl = null;
let showAll = false;

function refreshList() {
  loadMemos((memos) => {
    if (showAll) {
      const sorted = [...memos].sort((a, b) =>
        siteKey(a.pageUrl).localeCompare(siteKey(b.pageUrl)));
      renderNoteList(sorted, true);
    } else {
      renderNoteList(memos.filter((m) => siteKey(m.pageUrl) === siteKey(currentPageUrl)), false);
    }
  });
}

function setView(all) {
  showAll = all;
  document.getElementById('tab-page').classList.toggle('selected', !all);
  document.getElementById('manage-btn').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('manage.html') });
  });
  document.getElementById('tab-all').classList.toggle('selected', all);
  refreshList();
}

document.addEventListener('DOMContentLoaded', () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    currentPageUrl = (tabs[0]?.url || '').split('#')[0];
    refreshList();
  });

  document.getElementById('tab-page').addEventListener('click', () => setView(false));
  document.getElementById('tab-all').addEventListener('click', () => setView(true));

  document.querySelectorAll('.swatch').forEach((swatch) => {
    swatch.addEventListener('click', () => {
      document.querySelectorAll('.swatch').forEach((s) => s.classList.remove('selected'));
      swatch.classList.add('selected');
    });
  });

  document.getElementById('new-note-btn').addEventListener('click', () => {
    const memo = {
      id: generateId(),
      pageUrl: currentPageUrl,
      text: '',
      color: getSelectedColor(),
      x: 60 + Math.floor(Math.random() * 400),
      y: 60 + Math.floor(Math.random() * 200),
      mode: 'edit',
    };
    addMemo(memo, refreshList);
  });
});
