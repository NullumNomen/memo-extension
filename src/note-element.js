function debounce(fn, ms) {
  let timer;
  const debounced = function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), ms);
  };
  debounced.cancel = () => clearTimeout(timer);
  return debounced;
}

// Keep the whole note inside the window; returns true if it had to move
function clampToViewport(el) {
  const maxLeft = Math.max(0, document.documentElement.clientWidth - el.offsetWidth);
  const maxTop = Math.max(0, document.documentElement.clientHeight - el.offsetHeight);
  const left = Math.min(Math.max(parseInt(el.style.left) || 0, 0), maxLeft);
  const top = Math.min(Math.max(parseInt(el.style.top) || 0, 0), maxTop);
  const moved = left !== parseInt(el.style.left) || top !== parseInt(el.style.top);
  el.style.left = left + 'px';
  el.style.top = top + 'px';
  return moved;
}

function createNoteElement(memo, { onUpdate, onClose }) {
  const el = document.createElement('div');
  el.className = 'memo-note';
  el.dataset.id = memo.id;
  el.style.left = memo.x + 'px';
  el.style.top = memo.y + 'px';
  el.style.backgroundColor = memo.color;
  if (memo.width) el.style.width = memo.width + 'px';
  if (memo.height) el.style.height = memo.height + 'px';

  // Header
  const header = document.createElement('div');
  header.className = 'memo-header';

  const collapseBtn = document.createElement('button');
  collapseBtn.className = 'memo-btn memo-collapse-btn';
  collapseBtn.dataset.action = 'collapse';
  collapseBtn.textContent = memo.collapsed ? '▶' : '▼';

  const toggleBtn = document.createElement('button');
  toggleBtn.className = 'memo-btn memo-btn--label';
  toggleBtn.dataset.action = 'toggle';
  toggleBtn.textContent = memo.mode === 'edit' ? 'Md' : 'Ed';
  toggleBtn.addEventListener('click', () => {
    onUpdate(memo.id, { mode: memo.mode === 'edit' ? 'preview' : 'edit' });
  });

  const closeBtn = document.createElement('button');
  closeBtn.className = 'memo-btn';
  closeBtn.dataset.action = 'close';
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', () => {
    onClose(memo.id);
  });

  header.appendChild(collapseBtn);
  header.appendChild(toggleBtn);
  header.appendChild(closeBtn);
  el.appendChild(header);

  // Body
  let body;
  if (memo.mode === 'edit') {
    body = document.createElement('textarea');
    body.className = 'memo-textarea';
    body.value = memo.text;
    const saveText = debounce((text) => onUpdate(memo.id, { text }), 500);
    body.addEventListener('input', () => saveText(body.value));
    body.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        e.stopPropagation();
        saveText.cancel();
        onUpdate(memo.id, { text: body.value });
      }
    });
  } else {
    body = document.createElement('div');
    body.className = 'memo-preview';
    body.innerHTML = renderMarkdown(memo.text);
  }
  if (memo.collapsed) {
    body.style.display = 'none';
    el.classList.add('memo-note--collapsed');
  }
  el.appendChild(body);

  function toggleCollapse() {
    const collapsed = body.style.display !== 'none';
    body.style.display = collapsed ? 'none' : '';
    collapseBtn.textContent = collapsed ? '▶' : '▼';
    el.classList.toggle('memo-note--collapsed', collapsed);
    onUpdate(memo.id, { collapsed });
  }

  collapseBtn.addEventListener('click', toggleCollapse);
  header.addEventListener('dblclick', (e) => {
    if (e.target.dataset.action && e.target.dataset.action !== 'collapse') return;
    toggleCollapse();
  });

  makeDraggable(el, header, (x, y) => onUpdate(memo.id, { x, y }));

  if (typeof ResizeObserver !== 'undefined') {
    const saveSize = debounce((w, h) => onUpdate(memo.id, { width: w, height: h }), 300);
    const ro = new ResizeObserver((entries) => {
      if (el.isConnected) clampToViewport(el);
      for (const entry of entries) {
        saveSize(Math.round(entry.contentRect.width), Math.round(entry.contentRect.height));
      }
    });
    ro.observe(el);
  }

  return el;
}

function makeDraggable(el, handle, onPositionChange) {
  let startX, startY, startLeft, startTop;

  handle.addEventListener('mousedown', (e) => {
    if (e.target.dataset.action) return;
    e.preventDefault();
    startX = e.clientX;
    startY = e.clientY;
    startLeft = parseInt(el.style.left) || 0;
    startTop = parseInt(el.style.top) || 0;

    function onMouseMove(e) {
      el.style.left = startLeft + (e.clientX - startX) + 'px';
      el.style.top = startTop + (e.clientY - startY) + 'px';
      clampToViewport(el);
    }

    function onMouseUp() {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      onPositionChange(parseInt(el.style.left), parseInt(el.style.top));
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  });
}

if (typeof module !== 'undefined') {
  module.exports = { createNoteElement, clampToViewport, makeDraggable, debounce };
}
