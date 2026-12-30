import { renderMarkdown } from '../shared/markdown';
import { saveErrorMessage } from '../shared/storage';
import type { Memo, MemoChanges } from '../shared/types';

const SAVE_TEXT_DELAY = 500;
const SAVE_SIZE_DELAY = 300;

export interface NoteHandlers {
  /** Must reject when the change could not be saved. */
  onUpdate(changes: MemoChanges): Promise<void>;
  onClose(): void;
}

function makeButton(className: string, action: string, label: string, title: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.className = className;
  btn.dataset.action = action;
  btn.textContent = label;
  btn.title = title;
  return btn;
}

/** One floating note. Holds typed text until storage has confirmed it. */
export class NoteView {
  readonly el = document.createElement('div');
  /** Latest known stored state; the content script keeps it current. */
  memo: Memo;

  private readonly mode: Memo['mode'];
  private readonly shownText: string;
  private readonly body: HTMLTextAreaElement | HTMLDivElement;
  private readonly errorBar = document.createElement('div');
  private dirty = false;
  private textTimer?: ReturnType<typeof setTimeout>;
  private sizeTimer?: ReturnType<typeof setTimeout>;
  private resizeObserver?: ResizeObserver;

  constructor(memo: Memo, private readonly handlers: NoteHandlers) {
    this.memo = memo;
    this.mode = memo.mode;
    this.shownText = memo.text || '';

    const { el } = this;
    el.className = 'memo-note';
    el.dataset.id = memo.id;
    el.style.left = memo.x + 'px';
    el.style.top = memo.y + 'px';
    el.style.backgroundColor = memo.color;
    if (memo.width) el.style.width = memo.width + 'px';
    if (memo.height) el.style.height = memo.height + 'px';

    this.errorBar.className = 'memo-error';
    this.errorBar.setAttribute('role', 'alert');
    this.errorBar.hidden = true;

    this.body = this.mode === 'edit' ? this.createEditor() : this.createPreview();
    el.append(this.createHeader(), this.errorBar, this.body);
    this.watchSize();
  }

  get textarea(): HTMLTextAreaElement | null {
    return this.body instanceof HTMLTextAreaElement ? this.body : null;
  }

  get text(): string {
    return this.textarea?.value ?? this.shownText;
  }

  /** True while the note has text that storage has not confirmed. */
  get hasUnsavedText(): boolean {
    return this.dirty;
  }

  /** Whether the note on screen no longer matches the stored memo. */
  isOutdated(memo: Memo): boolean {
    return memo.mode !== this.mode || (memo.text || '') !== this.text;
  }

  /** Saves typed text now. Resolves to false if that failed. */
  async flush(): Promise<boolean> {
    clearTimeout(this.textTimer);
    if (!this.dirty) return true;
    const text = this.text;
    const ok = await this.update({ text });
    if (ok && this.text === text) this.dirty = false;
    return ok;
  }

  /** Keeps the whole note inside the window. */
  clamp(): void {
    const { el } = this;
    const { clientWidth, clientHeight } = document.documentElement;
    const maxLeft = Math.max(0, clientWidth - el.offsetWidth);
    const maxTop = Math.max(0, clientHeight - el.offsetHeight);
    el.style.left = Math.min(Math.max(parseInt(el.style.left) || 0, 0), maxLeft) + 'px';
    el.style.top = Math.min(Math.max(parseInt(el.style.top) || 0, 0), maxTop) + 'px';
  }

  destroy(): void {
    this.resizeObserver?.disconnect();
    clearTimeout(this.sizeTimer);
    clearTimeout(this.textTimer);
    this.el.remove();
  }

  private get collapsed(): boolean {
    return this.el.classList.contains('memo-note--collapsed');
  }

  private async update(changes: MemoChanges): Promise<boolean> {
    try {
      await this.handlers.onUpdate(changes);
      // A move that worked says nothing about text that did not save
      if ('text' in changes || !this.dirty) this.errorBar.hidden = true;
      return true;
    } catch (error) {
      this.errorBar.textContent = saveErrorMessage(error);
      this.errorBar.hidden = false;
      return false;
    }
  }

  private createHeader(): HTMLElement {
    const header = document.createElement('div');
    header.className = 'memo-header';

    const collapseBtn = makeButton('memo-btn memo-collapse-btn', 'collapse', '▼', 'Collapse');
    const setCollapsed = (collapsed: boolean) => {
      this.el.classList.toggle('memo-note--collapsed', collapsed);
      collapseBtn.textContent = collapsed ? '▶' : '▼';
      collapseBtn.title = collapsed ? 'Expand' : 'Collapse';
    };
    setCollapsed(!!this.memo.collapsed);
    const toggleCollapsed = () => {
      setCollapsed(!this.collapsed);
      void this.update({ collapsed: this.collapsed });
    };
    collapseBtn.addEventListener('click', toggleCollapsed);
    header.addEventListener('dblclick', (e) => {
      if (!(e.target as HTMLElement).dataset.action) toggleCollapsed();
    });

    const editing = this.mode === 'edit';
    const modeBtn = makeButton(
      'memo-btn memo-btn--label', 'toggle', editing ? 'Md' : 'Ed', editing ? 'Preview markdown' : 'Edit',
    );
    modeBtn.addEventListener('click', async () => {
      // Switching re-renders the note from storage, so typed text must be in there first
      if (this.dirty && !(await this.flush())) return;
      void this.update({ mode: editing ? 'preview' : 'edit' });
    });

    const closeBtn = makeButton('memo-btn', 'close', '✕', 'Close (restore it from the MemoDesk popup)');
    closeBtn.addEventListener('click', () => this.handlers.onClose());

    header.append(collapseBtn, modeBtn, closeBtn);
    this.makeDraggable(header);
    return header;
  }

  private createEditor(): HTMLTextAreaElement {
    const textarea = document.createElement('textarea');
    textarea.className = 'memo-textarea';
    textarea.value = this.shownText;
    textarea.addEventListener('input', () => {
      this.dirty = true;
      clearTimeout(this.textTimer);
      this.textTimer = setTimeout(() => void this.flush(), SAVE_TEXT_DELAY);
    });
    textarea.addEventListener('blur', () => void this.flush());
    textarea.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void this.flush();
      }
    });
    return textarea;
  }

  private createPreview(): HTMLDivElement {
    const preview = document.createElement('div');
    preview.className = 'memo-preview';
    preview.innerHTML = renderMarkdown(this.shownText);
    return preview;
  }

  private makeDraggable(handle: HTMLElement): void {
    handle.addEventListener('pointerdown', (down) => {
      if (down.button !== 0 || (down.target as HTMLElement).dataset.action) return;
      down.preventDefault();
      // Capture keeps the drag going over iframes and outside the window
      handle.setPointerCapture(down.pointerId);
      const { style } = this.el;
      const startLeft = parseInt(style.left) || 0;
      const startTop = parseInt(style.top) || 0;

      const onMove = (e: PointerEvent) => {
        style.left = startLeft + (e.clientX - down.clientX) + 'px';
        style.top = startTop + (e.clientY - down.clientY) + 'px';
        this.clamp();
      };
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('lostpointercapture', () => {
        handle.removeEventListener('pointermove', onMove);
        const x = parseInt(style.left);
        const y = parseInt(style.top);
        if (x !== startLeft || y !== startTop) void this.update({ x, y });
      }, { once: true });
    });
  }

  private watchSize(): void {
    // The first report is the size the note opened with, not a change by the user
    let known: string | undefined;
    this.resizeObserver = new ResizeObserver(([entry]) => {
      if (!this.el.isConnected) return;
      this.clamp();
      if (this.collapsed) return;
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      const size = `${width}x${height}`;
      const changed = known !== undefined && known !== size;
      known = size;
      if (!changed) return;
      clearTimeout(this.sizeTimer);
      this.sizeTimer = setTimeout(() => void this.update({ width, height }), SAVE_SIZE_DELAY);
    });
    this.resizeObserver.observe(this.el);
  }
}
