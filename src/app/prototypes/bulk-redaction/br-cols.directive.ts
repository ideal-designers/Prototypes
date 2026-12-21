import { AfterViewInit, Directive, ElementRef, Input, NgZone, OnChanges, OnDestroy } from '@angular/core';

/** One resizable column: default / min / max width in px (the width includes the 16px cell padding on both sides). */
export interface BrCol { id: string; def: number; min: number; max: number; /** width used when a side panel is open */ compact?: number; }

const STYLE_ID = 'br-cols-style';
const CSS = `
.brc { position: relative; overflow-x: auto; }
.brc .grid.grid.grid { grid-template-columns: var(--brcols); column-gap: 0; padding: 0; min-width: max-content; }
/* every cell keeps 16px on both sides; the leading checkbox cell only on the left, the pinned last cell is centred */
.brc.brc--l0 .grid > :not(:last-child), .brc.brc--l1 .grid > :not(:first-child):not(:last-child) { padding-left: var(--space-4); padding-right: var(--space-4); }
.brc.brc--l1 .grid > :first-child { padding-left: var(--space-4); padding-right: 0; }
.brc .grid > :last-child { position: sticky; right: 0; z-index: 1; align-self: stretch; display: flex; align-items: center; justify-content: center; padding: 0; }
.brc .grid--head > :last-child { background: var(--color-stone-200); border-radius: 0 var(--radius-sm) var(--radius-sm) 0; z-index: 3; }
.brc .grid--row > :last-child { background: var(--color-stone-0); border-radius: 0 var(--radius-sm) var(--radius-sm) 0; }
.brc .newsec .grid--row > :last-child { background: var(--color-stone-100); }
.brc .grid--row:hover > :last-child, .brc .newsec .grid--row:hover > :last-child { background: var(--color-hover-bg); }
.brc .grid--sel > :last-child, .brc .grid--on > :last-child, .brc .grid--sel:hover > :last-child, .brc .grid--on:hover > :last-child,
.brc .newsec .grid--sel > :last-child, .brc .newsec .grid--on > :last-child { background: var(--color-selected-row); }
.brc .newsec, .brc .newhead, .brc .newline { min-width: max-content; }
.brc .grid--head > .brc-h { position: relative; align-self: stretch; border-radius: var(--radius-sm); white-space: nowrap; }
.brc .grid--head > .brc-h.brc-hover { background: var(--color-hover-bg); }
.brc .grid--head > .brc-h.brc-active { background: var(--chip-bg-green); }
.brc-rs { position: absolute; top: 0; bottom: 0; right: -3px; width: 6px; cursor: col-resize; z-index: 2; outline: none; }
.brc-rs::after { content: ''; position: absolute; top: 0; bottom: 0; left: 50%; width: 2px; transform: translateX(-50%); background: transparent; transition: background .12s ease, width .12s ease; }
.brc-rs:hover::after, .brc-rs:focus-visible::after { background: var(--color-primary-500); }
.brc-rs.brc-rs--on::after { width: 3px; background: var(--color-primary-500); }
.brc-line { position: absolute; top: 0; width: 1px; background: var(--color-divider); pointer-events: none; z-index: 4; }
.brc-line--on { background: var(--color-primary-500); }
.brc--resizing { user-select: none; }
.brc--compact .brc-rs { display: none; }
@media (max-width: 767px) { .brc-rs { display: none; } }
`;

/**
 * Resizable columns for a grid-based table (the same rules as the Documents table):
 * fixed px widths with default / min / max, a drag handle on the right edge of every header cell, hover lines,
 * double click = hug the content, arrows = nudge, widths remembered in localStorage.
 * The host wraps a `.grid--head` and `.grid--row`s; rows take their columns from the `--brcols` custom property.
 * Cells: [lead checkbox cell]? · one cell per column · filler · pinned last cell.
 */
@Directive({ selector: '[brCols]', standalone: true })
export class BrColsDirective implements AfterViewInit, OnChanges, OnDestroy {
  @Input('brCols') cols: BrCol[] = [];
  @Input() brColsKey = 'table';
  /** 1 when the first cell of every row is a checkbox cell. */
  @Input() brColsLead = 0;
  @Input() brColsLeadPx = 32;
  @Input() brColsTailPx = 48;
  /** Compact mode: only these columns are shown (the rest is hidden with CSS by the page). */
  @Input() brColsVisible: string[] | null = null;

  private widths: Record<string, number> = {};
  private ready = false;
  private resizing: string | null = null;
  private x0 = 0; private w0 = 0;
  private lines: HTMLElement[] = [];
  private handles = new Map<string, HTMLElement>();
  private cleanups: (() => void)[] = [];

  constructor(private el: ElementRef<HTMLElement>, private zone: NgZone) {}

  private get host(): HTMLElement { return this.el.nativeElement; }
  private get storeKey(): string { return 'fvdr-br-cols:' + this.brColsKey; }

  ngAfterViewInit(): void {
    if (!document.getElementById(STYLE_ID)) {
      const s = document.createElement('style'); s.id = STYLE_ID; s.textContent = CSS; document.head.appendChild(s);
    }
    this.host.classList.add('brc', this.brColsLead ? 'brc--l1' : 'brc--l0');
    this.loadWidths();
    this.setupHeader();
    this.ready = true;
    this.apply();
  }

  ngOnChanges(): void { if (this.ready) { this.setupHeader(); this.apply(); } }

  ngOnDestroy(): void {
    this.cleanups.forEach(f => f());
    this.stopDrag();
  }

  private loadWidths(): void {
    let saved: Record<string, number> = {};
    try { saved = JSON.parse(localStorage.getItem(this.storeKey) || '{}') || {}; } catch { saved = {}; }
    this.widths = {};
    for (const c of this.cols) this.widths[c.id] = typeof saved[c.id] === 'number' ? Math.min(1000, Math.max(64, saved[c.id])) : c.def;
  }
  private save(): void { try { localStorage.setItem(this.storeKey, JSON.stringify(this.widths)); } catch { /* ignore */ } }

  private visibleCols(): BrCol[] { return this.brColsVisible ? this.cols.filter(c => this.brColsVisible!.includes(c.id)) : this.cols; }

  private apply(): void {
    const parts: string[] = [];
    if (this.brColsLead) parts.push(this.brColsLeadPx + 'px');
    const compact = !!this.brColsVisible && this.visibleCols().length < this.cols.length;
    // compact (a side panel is open): columns shrink to their minimum so the table fits without scrolling
    this.visibleCols().forEach(c => parts.push((compact ? (c.compact ?? c.min) : this.widths[c.id]) + 'px'));
    parts.push('minmax(0, 1fr)', this.brColsTailPx + 'px');
    this.host.style.setProperty('--brcols', parts.join(' '));
    this.host.classList.toggle('brc--compact', !!this.brColsVisible && this.visibleCols().length < this.cols.length);
  }

  /** Adds a drag handle to every header cell that belongs to a resizable column. */
  private setupHeader(): void {
    const head = this.host.querySelector<HTMLElement>('.grid--head'); if (!head) return;
    this.cols.forEach((c, i) => {
      const cell = head.children[this.brColsLead + i] as HTMLElement | undefined; if (!cell) return;
      let h = cell.querySelector<HTMLElement>(':scope > .brc-rs');
      if (h) { this.handles.set(c.id, h); return; }
      cell.classList.add('brc-h');
      h = document.createElement('span');
      h.className = 'brc-rs'; h.tabIndex = 0; h.setAttribute('role', 'separator'); h.setAttribute('aria-orientation', 'vertical');
      h.setAttribute('aria-label', 'Resize column ' + (cell.textContent || c.id).trim());
      h.addEventListener('mousedown', e => this.startDrag(e, c));
      h.addEventListener('keydown', e => this.onKey(e, c));
      h.addEventListener('dblclick', e => { e.stopPropagation(); this.hug(c); });
      h.addEventListener('click', e => e.stopPropagation());
      cell.appendChild(h);
      cell.addEventListener('mouseenter', () => this.enter(c, cell));
      cell.addEventListener('mouseleave', () => { if (!this.resizing) this.clearLines(cell); });
      this.handles.set(c.id, h);
    });
  }

  private enter(c: BrCol, cell: HTMLElement): void {
    if (this.resizing) return;
    cell.classList.add('brc-hover');
    this.drawLines(cell, false);
  }
  private drawLines(cell: HTMLElement, on: boolean): void {
    this.lines.forEach(l => l.remove());
    const hostRect = this.host.getBoundingClientRect(); const r = cell.getBoundingClientRect();
    const left = r.left - hostRect.left + this.host.scrollLeft;
    // the lines only run through the table: from the top of the header to the bottom of the last row
    const grids = Array.from(this.host.querySelectorAll<HTMLElement>('.grid'));
    const top = grids[0].getBoundingClientRect().top - hostRect.top + this.host.scrollTop;
    const height = grids[grids.length - 1].getBoundingClientRect().bottom - grids[0].getBoundingClientRect().top;
    this.lines = [left, left + r.width].map(x => {
      const d = document.createElement('div');
      d.className = 'brc-line' + (on ? ' brc-line--on' : '');
      d.style.left = x + 'px'; d.style.top = top + 'px'; d.style.height = height + 'px';
      this.host.appendChild(d); return d;
    });
  }
  private clearLines(cell?: HTMLElement): void {
    this.lines.forEach(l => l.remove()); this.lines = [];
    (cell ? [cell] : Array.from(this.host.querySelectorAll('.brc-hover, .brc-active'))).forEach(e => e.classList.remove('brc-hover', 'brc-active'));
  }
  private cellOf(c: BrCol): HTMLElement | null {
    const head = this.host.querySelector<HTMLElement>('.grid--head'); const i = this.cols.indexOf(c);
    return head ? (head.children[this.brColsLead + i] as HTMLElement) : null;
  }

  private startDrag(e: MouseEvent, c: BrCol): void {
    e.preventDefault(); e.stopPropagation();
    this.resizing = c.id; this.x0 = e.clientX; this.w0 = this.widths[c.id];
    this.host.classList.add('brc--resizing');
    this.handles.get(c.id)?.classList.add('brc-rs--on');
    const cell = this.cellOf(c); if (cell) { cell.classList.add('brc-active'); cell.classList.remove('brc-hover'); this.drawLines(cell, true); }
    document.body.style.cursor = 'col-resize';
    document.addEventListener('mousemove', this.onMove);
    document.addEventListener('mouseup', this.onUp);
  }
  private onMove = (e: MouseEvent): void => {
    const c = this.cols.find(x => x.id === this.resizing); if (!c) return;
    this.widths[c.id] = Math.min(c.max, Math.max(c.min, Math.round(this.w0 + e.clientX - this.x0)));
    this.apply();
    const cell = this.cellOf(c); if (cell) this.drawLines(cell, true);
  };
  private onUp = (): void => { this.save(); this.stopDrag(); };
  private stopDrag(): void {
    if (this.resizing) this.handles.get(this.resizing)?.classList.remove('brc-rs--on');
    this.resizing = null;
    this.host.classList.remove('brc--resizing');
    this.clearLines();
    document.body.style.cursor = '';
    document.removeEventListener('mousemove', this.onMove);
    document.removeEventListener('mouseup', this.onUp);
  }

  private onKey(e: KeyboardEvent, c: BrCol): void {
    const step = e.shiftKey ? 32 : 8;
    const d = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
    if (!d) return;
    e.preventDefault();
    this.widths[c.id] = Math.min(c.max, Math.max(c.min, this.widths[c.id] + d));
    this.apply(); this.save();
  }

  /** Double click: the column hugs its widest content (header label included) plus the 16px paddings. */
  private hug(c: BrCol): void {
    const idx = this.brColsLead + this.cols.indexOf(c);
    const saved = this.widths[c.id];
    this.widths[c.id] = 2000; this.apply();                       // let truncated cells show their natural width
    let w = 0;
    this.host.querySelectorAll<HTMLElement>('.grid').forEach(row => {
      const cell = row.children[idx] as HTMLElement | undefined; if (!cell) return;
      const hugEl = cell.querySelector<HTMLElement & { brHugWidth?: () => number }>('[data-brc-hug]');
      if (hugEl?.brHugWidth) {            // adaptive content (chips that collapse): hug the fully expanded version
        const cs = getComputedStyle(cell);
        w = Math.max(w, hugEl.brHugWidth() + parseFloat(cs.paddingLeft || '0') + parseFloat(cs.paddingRight || '0'));
        return;
      }
      const range = document.createRange();
      const nodes = Array.from(cell.childNodes).filter(n => !(n instanceof HTMLElement && n.classList.contains('brc-rs')));
      if (!nodes.length) return;
      range.setStartBefore(nodes[0]); range.setEndAfter(nodes[nodes.length - 1]);
      const rr = range.getBoundingClientRect(); if (!rr.width) return;
      w = Math.max(w, rr.right - cell.getBoundingClientRect().left + parseFloat(getComputedStyle(cell).paddingRight || '0'));
    });
    this.widths[c.id] = w ? Math.min(1000, Math.max(64, Math.ceil(w))) : saved;
    this.apply(); this.save(); this.clearLines();
  }
}
