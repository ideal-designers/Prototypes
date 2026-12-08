import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, ViewChildren, QueryList, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DS_COMPONENTS, SidebarNavItem } from '../../shared/ds';
import { TrackerService } from '../../services/tracker.service';
import { ProtoGroup, VdrProtoSwitcherComponent } from '../_shared/proto-switcher.component';
import { HmLang, HmMessageComponent, HmMessageType } from './hm-message.component';

type Scenario = 'short' | 'long';
type MsgMode = 'warn' | 'billing' | 'promo';
type FileKind = 'folder' | 'pdf' | 'doc' | 'xls' | 'ppt';
interface DocRow { index: number; name: string; kind: FileKind; comments: number; labels: number; pages: number | null; added: string }
interface Crumb { id: string; label: string; more?: boolean; hidden?: string[] }
interface Candidate { items: Crumb[] }

const DRAWER_W = 640;
const GAP_BC = 16;       // min gap breadcrumbs → message
const GAP_ICONS = 24;    // message → icons block
const PRIORITY: HmMessageType[] = ['warn', 'billing', 'promo'];
const ACTIVE: Record<MsgMode, HmMessageType[]> = { warn: ['warn', 'billing', 'promo'], billing: ['billing', 'promo'], promo: ['promo'] };
const COMPACT_W = 40;

const LEVELS = (s: Scenario, lang: HmLang): string[] => {
  const root = lang === 'pt' ? 'Documentos' : 'Documents';
  return s === 'short' ? [root] : [root, '1. Corporate & organisational', '1.3 Finance', '1.3.2 Audit reports', 'FY 2025 statements'];
};

/**
 * Header messages + Drawer — Figma "Staging Hub – FVDR – NT" 40131:41382 (screens), 40111:18312 (Inline / Expandable).
 *
 *  · Click any row of the Documents table → a preview drawer pushes the page (header included) to the left, 300ms.
 *  · Header zone: breadcrumbs · ONE message · icons. Priority Warning → Billing → Promo (dismiss shows the next one).
 *    Drawer closed: the message is always full, only the breadcrumbs shrink. Drawer open: full while it fits
 *    (measured against the untruncated breadcrumbs), otherwise compact; then the breadcrumbs take the rest.
 *  · Full message hover: height bounce; compact message hover: opens right + down from its icon (icon never moves).
 */
@Component({
  selector: 'fvdr-header-messages',
  standalone: true,
  imports: [CommonModule, FormsModule, ...DS_COMPONENTS, VdrProtoSwitcherComponent, HmMessageComponent],
  template: `
    <ng-template #bcTpl let-c="c" let-interactive="interactive" let-max="max">
      <nav class="bc" aria-label="Breadcrumb" [style.maxWidth.px]="max">
        <ng-container *ngFor="let it of c.items; let last = last">
          <span *ngIf="it.more" class="bc__wrap">
            <button type="button" class="bc__i bc__i--link bc__i--more" aria-label="Show hidden levels" [attr.aria-expanded]="interactive ? moreOpen : null"
                    (click)="interactive && toggleMore($event)">
              <fvdr-icon name="more" class="bc__dots"></fvdr-icon><fvdr-icon name="chevron-right" class="bc__sep"></fvdr-icon>
            </button>
            <div class="bc__menu" *ngIf="interactive && moreOpen" role="menu">
              <button type="button" class="bc__mi" role="menuitem" *ngFor="let h of it.hidden" (click)="moreOpen = false">{{ h }}</button>
            </div>
          </span>
          <button *ngIf="!it.more && !last" type="button" class="bc__i bc__i--link" [title]="it.label">
            <span class="bc__l">{{ it.label }}</span><fvdr-icon name="chevron-right" class="bc__sep"></fvdr-icon>
          </button>
          <button *ngIf="!it.more && last" type="button" class="bc__i bc__i--cur">
            <span class="bc__l">{{ it.label }}</span><fvdr-icon name="chevron-down" class="bc__trail"></fvdr-icon>
          </button>
        </ng-container>
      </nav>
    </ng-template>

    <div class="app" #app>
      <fvdr-sidebar-nav variant="vdr" accountName="Project Cerato" accountMark="PA" [items]="vdrNav" [collapsed]="true"></fvdr-sidebar-nav>

      <div class="main">
        <header class="hdr" #hdr>
          <div class="hdr__bc" #bcHost><ng-container *ngTemplateOutlet="bcTpl; context: { c: crumbs, interactive: true, max: crumbMax }"></ng-container></div>
          <span class="hdr__grow"></span>
          <!-- zero-width anchor: sits exactly 24px left of the icons block, so the messages stay glued to it while the header resizes -->
          <div class="hdr__anchor">
            <div class="msgs" role="region" aria-label="Messages">
              <hm-message *ngFor="let m of shown; trackBy: trackMsg" #msgCmp [type]="m" [lang]="lang" [compact]="msgCompact" [gone]="msgGone" [points]="points" (measured)="msgW = $event; layout()" (closeClick)="closeMsg()"></hm-message>
            </div>
          </div>
          <div class="hdr__right" #icons>
            <button type="button" class="hdr__act" aria-label="Dark mode" fvdrTooltip="Dark mode" tooltipPosition="bottom"><fvdr-icon name="theme-dark"></fvdr-icon></button>
            <button type="button" class="hdr__act" aria-label="Help" fvdrTooltip="Help" tooltipPosition="bottom"><fvdr-icon name="help"></fvdr-icon></button>
            <button type="button" class="hdr__act" aria-label="Guide" fvdrTooltip="Guide" tooltipPosition="bottom"><fvdr-icon name="bookmark"></fvdr-icon></button>
            <fvdr-avatar initials="TN" size="md"></fvdr-avatar>
          </div>
        </header>

        <div class="content">
          <div class="bar">
            <fvdr-btn label="Upload" iconName="upload" variant="primary"></fvdr-btn>
            <fvdr-btn label="Download" iconName="download" variant="secondary"></fvdr-btn>
            <fvdr-btn [iconOnly]="true" iconName="more" variant="secondary" ariaLabel="More"></fvdr-btn>
            <span class="grow"></span>
            <div class="search"><fvdr-search placeholder="Search" [filter]="true"></fvdr-search></div>
          </div>

          <div class="docs">
            <nav class="quick" [class.quick--rail]="drawerOpen" aria-label="Quick access">
              <div class="quick__head"><span class="quick__t">Quick access</span><fvdr-icon name="chevron-left"></fvdr-icon></div>
              <a class="quick__i"><fvdr-icon name="history"></fvdr-icon><span class="quick__t">Recent</span></a>
              <a class="quick__i"><fvdr-icon name="star"></fvdr-icon><span class="quick__t">Favorites</span></a>
              <a class="quick__i"><fvdr-icon name="upload"></fvdr-icon><span class="quick__t">New</span></a>
              <a class="quick__i"><fvdr-icon name="note"></fvdr-icon><span class="quick__t">Notes</span></a>
              <a class="quick__i quick__i--on"><span class="quick__mark">PC</span><span class="quick__t">Project Cerato</span></a>
            </nav>

            <div class="tbl" [class.tbl--narrow]="drawerOpen" role="table">
              <div class="tr tr--h" role="row">
                <span><fvdr-checkbox [ngModel]="false"></fvdr-checkbox></span><span></span><span>Index</span><span>Name</span><span>Comments</span><span>Labels</span>
                <span class="wide">Pages</span><span class="wide sortcol">Added on<fvdr-icon name="sort"></fvdr-icon></span>
              </div>
              <div class="tr tr--row" *ngFor="let r of rows" role="row" tabindex="0" [class.tr--sel]="r === selected" (click)="select(r)" (keydown.enter)="select(r)">
                <span><fvdr-checkbox [ngModel]="r === selected" (click)="$event.stopPropagation()"></fvdr-checkbox></span>
                <span><fvdr-file-icon [type]="r.kind === 'folder' ? 'folder-colored' : r.kind"></fvdr-file-icon></span>
                <span>{{ r.index }}</span><span class="name">{{ r.name }}</span>
                <span><fvdr-counter [value]="r.comments"></fvdr-counter></span>
                <span><fvdr-counter [value]="r.labels"></fvdr-counter></span>
                <span class="wide">{{ r.pages ?? '—' }}</span><span class="wide">{{ r.added }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Preview drawer: slides in from the right while the main area narrows at the same time -->
      <aside class="drawer" [class.drawer--open]="drawerOpen" [style.width.px]="drawerOpen ? drawerW : 0" [attr.aria-hidden]="!drawerOpen">
        <div class="drawer__in" [style.width.px]="drawerW">
          <div class="drawer__head" *ngIf="selected as s">
            <fvdr-btn [iconOnly]="true" iconName="close" variant="ghost" ariaLabel="Close preview" (clicked)="closeDrawer()"></fvdr-btn>
            <fvdr-file-icon [type]="s.kind === 'folder' ? 'folder-colored' : s.kind"></fvdr-file-icon>
            <span class="drawer__title">{{ s.kind === 'folder' ? s.name : 'Protocol / ' + s.name }}</span>
            <fvdr-btn label="Open" variant="secondary"></fvdr-btn>
          </div>
          <div class="drawer__body">
            <div class="sheet" aria-label="Page preview">
              <span class="sheet__h"></span>
              <span class="sheet__l sheet__l--w80"></span><span class="sheet__l"></span><span class="sheet__l"></span><span class="sheet__l sheet__l--w60"></span>
              <span class="sheet__gap"></span>
              <span class="sheet__l"></span><span class="sheet__l"></span><span class="sheet__l sheet__l--w80"></span><span class="sheet__l"></span><span class="sheet__l sheet__l--w40"></span>
              <span class="sheet__gap"></span>
              <span class="sheet__l"></span><span class="sheet__l sheet__l--w60"></span><span class="sheet__l"></span><span class="sheet__l"></span>
            </div>
            <div class="pager" role="toolbar" aria-label="Pages and zoom">
              <fvdr-btn [iconOnly]="true" iconName="chevron-up" variant="ghost" size="s" ariaLabel="Previous page"></fvdr-btn>
              <span class="pager__n">1 / 12</span>
              <fvdr-btn [iconOnly]="true" iconName="chevron-down" variant="ghost" size="s" ariaLabel="Next page"></fvdr-btn>
              <span class="pager__div"></span>
              <fvdr-btn [iconOnly]="true" iconName="minus" variant="ghost" size="s" ariaLabel="Zoom out"></fvdr-btn>
              <span class="pager__n">100%</span>
              <fvdr-btn [iconOnly]="true" iconName="plus" variant="ghost" size="s" ariaLabel="Zoom in"></fvdr-btn>
            </div>
          </div>
        </div>
      </aside>

      <!-- off-screen twins of every breadcrumb variant: their widths drive the layout -->
      <div class="measure" aria-hidden="true">
        <div class="measure__bc" *ngFor="let c of candidates"><ng-container *ngTemplateOutlet="bcTpl; context: { c: c, interactive: false, max: null }"></ng-container></div>
      </div>

      <fvdr-vdr-proto-switcher [groups]="groups" [showRestart]="true" (changed)="onOption($event)" (restart)="restart()"></fvdr-vdr-proto-switcher>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100vh; --hm-ease: cubic-bezier(0.4, 0, 0.2, 1); }
    .app { position: relative; display: flex; height: 100%; overflow: hidden; background: var(--color-bg-page); color: var(--color-text-primary); font-family: var(--font-family); font-size: var(--font-size-base); }
    .main { position: relative; flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; }
    .grow { flex: 1; }

    /* ── Header (64px) — messages live in an absolute zone over it, so opening one never moves the page ── */
    .hdr { position: relative; z-index: 100; display: flex; align-items: center; gap: var(--space-6); height: 64px; flex: 0 0 auto; padding: 0 var(--space-6);
      background: var(--color-stone-0); border-bottom: 1px solid var(--color-divider); }
    .hdr__bc { min-width: 0; display: flex; }
    .hdr__grow { flex: 1 1 0; min-width: 0; }
    .hdr__anchor { position: relative; align-self: stretch; width: 0; flex: 0 0 0; }
    .msgs { position: absolute; top: var(--space-3); right: 0; display: flex; align-items: flex-start; gap: var(--space-4); z-index: 160; }
    .hdr__right { display: flex; align-items: center; gap: var(--space-4); flex: 0 0 auto; }
    .hdr__act { display: grid; place-items: center; width: 36px; height: 36px; margin: 0 calc(-1 * var(--space-2) + 2px); padding: 0; /* 24px in layout, 36px to hit */ border: 0; border-radius: var(--radius-sm); background: transparent;
      color: var(--color-text-secondary); font-size: var(--font-size-4xl); cursor: pointer; }
    .hdr__act:hover { background: var(--color-hover-bg); color: var(--color-text-primary); }

    /* breadcrumbs — same look as the DS fvdr-breadcrumbs, but built here because the reduction rules differ */
    .bc { display: flex; align-items: center; flex-wrap: nowrap; min-width: 0; overflow: hidden; }
    .bc__wrap { position: relative; display: inline-flex; }
    .bc__i { display: inline-flex; align-items: center; gap: var(--space-2); flex: 0 1 auto; min-width: 0; padding: var(--space-2) var(--space-2) var(--space-2) 0; border: 0; background: transparent;
      font: inherit; font-weight: var(--font-weight-semi); line-height: 1.5; white-space: nowrap; border-radius: var(--radius-sm); }
    .bc__i--link { color: var(--color-text-secondary); cursor: pointer; flex-shrink: 0; }
    .bc__i--link:hover { color: var(--color-text-primary); }
    .bc__i--cur { color: var(--color-text-primary); cursor: default; }
    .bc__l { min-width: 0; max-width: 200px; overflow: hidden; text-overflow: ellipsis; }
    .bc__sep, .bc__trail { flex: 0 0 auto; font-size: var(--font-size-lg); }
    .bc__sep { color: var(--color-stone-500); }
    .bc__trail, .bc__dots { color: var(--color-text-secondary); font-size: var(--font-size-lg); }
    .bc__menu { position: absolute; top: 100%; left: 0; z-index: 200; display: flex; flex-direction: column; min-width: 200px; padding: var(--space-1); background: var(--color-stone-0);
      border: 1px solid var(--color-divider); border-radius: var(--radius-sm); box-shadow: var(--shadow-popup); }
    .bc__mi { padding: var(--space-2) var(--space-3); border: 0; border-radius: var(--radius-sm); background: transparent; font: inherit; text-align: left; white-space: nowrap; cursor: pointer; }
    .bc__mi:hover { background: var(--color-hover-bg); }
    .measure { position: absolute; left: -9999px; top: 0; visibility: hidden; pointer-events: none; font-family: var(--font-family); font-size: var(--font-size-base); }
    .measure__bc { display: inline-flex; width: max-content; }

    /* ── Page ── */
    .content { flex: 1 1 auto; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: var(--space-6); padding: var(--space-6); }
    .bar { display: flex; align-items: center; gap: var(--space-2); }
    .search { width: 320px; }
    .docs { display: flex; gap: var(--space-6); align-items: flex-start; }
    .quick { flex: 0 0 320px; width: 320px; overflow: hidden; display: flex; flex-direction: column; gap: var(--space-1); transition: flex-basis 300ms var(--hm-ease), width 300ms var(--hm-ease); }
    .quick--rail { flex-basis: 56px; width: 56px; }
    .quick__head { display: flex; align-items: center; justify-content: space-between; height: 48px; padding: 0 var(--space-4); border-radius: var(--radius-sm); background: var(--color-bg-surface); font-weight: var(--font-weight-semi); white-space: nowrap; }
    .quick__i { display: flex; align-items: center; gap: var(--space-3); height: 40px; padding: 0 var(--space-4); border-radius: var(--radius-sm); color: var(--color-text-primary); white-space: nowrap; }
    .quick__i fvdr-icon { color: var(--color-icon); flex: 0 0 auto; }
    .quick__i--on { margin-top: var(--space-4); background: var(--color-primary-50); }
    .quick__mark { display: grid; place-items: center; flex: 0 0 24px; width: 24px; height: 24px; border-radius: var(--radius-sm); background: var(--color-primary-500); color: var(--color-stone-0); font-size: 10px; }
    .quick--rail .quick__head fvdr-icon { display: none; }
    .quick--rail .quick__t { opacity: 0; }
    .quick__t { transition: opacity 150ms ease; }
    .tbl { flex: 1; min-width: 0; }
    .tr { display: grid; grid-template-columns: 32px 32px 56px minmax(160px, 1fr) 130px 100px 96px 150px; align-items: center; height: 40px; padding: 0 var(--space-4); }
    .tbl--narrow .tr { grid-template-columns: 32px 32px 48px minmax(0, 1fr) 90px 70px; }
    .tbl--narrow .wide { display: none; }
    .tr--h { height: 48px; border-radius: var(--radius-sm); background: var(--color-bg-surface); font-weight: var(--font-weight-semi); }
    .tr--row { cursor: pointer; border-radius: var(--radius-sm); }
    .tr--row:hover { background: var(--color-hover-bg); }
    .tr--row:focus-visible { outline: 2px solid var(--color-primary-500); outline-offset: -2px; }
    .tr--sel, .tr--sel:hover { background: var(--color-primary-50); }
    .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-right: var(--space-2); }
    .sortcol { display: inline-flex; align-items: center; gap: var(--space-2); }

    /* ── Drawer ── */
    .drawer { position: relative; z-index: 50; flex: 0 0 auto; width: 0; overflow: hidden; background: var(--color-stone-0); border-left: 1px solid transparent;
      transition: width 300ms var(--hm-ease), border-color 300ms var(--hm-ease); }
    .drawer--open { border-left-color: var(--color-divider); }
    .drawer__in { display: flex; flex-direction: column; height: 100%; }
    .drawer__head { display: flex; align-items: center; gap: var(--space-3); height: 64px; flex: 0 0 auto; padding: 0 var(--space-4); border-bottom: 1px solid var(--color-divider); }
    .drawer__title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--font-size-md); font-weight: var(--font-weight-semi); }
    .drawer__body { position: relative; flex: 1; min-height: 0; overflow: auto; display: flex; justify-content: center; padding: var(--space-6); background: var(--color-stone-200); }
    .sheet { display: flex; flex-direction: column; gap: var(--space-3); align-self: flex-start; width: 100%; max-width: 480px; min-height: 560px; padding: var(--space-8); background: var(--color-stone-0); box-shadow: var(--shadow-popup); }
    .sheet__h { height: var(--space-5); width: 50%; margin-bottom: var(--space-2); border-radius: var(--radius-sm); background: var(--color-stone-400); }
    .sheet__l { height: var(--space-2); border-radius: var(--radius-sm); background: var(--color-stone-300); }
    .sheet__l--w80 { width: 80%; } .sheet__l--w60 { width: 60%; } .sheet__l--w40 { width: 40%; }
    .sheet__gap { height: var(--space-3); }
    .pager { position: absolute; left: 50%; bottom: var(--space-6); transform: translateX(-50%); display: flex; align-items: center; gap: var(--space-1); padding: var(--space-1) var(--space-2);
      border-radius: var(--radius-md); background: var(--color-stone-0); box-shadow: var(--shadow-popup); white-space: nowrap; }
    .pager__n { min-width: 48px; text-align: center; font-size: var(--font-size-base); }
    .pager__div { width: 1px; height: var(--space-4); margin: 0 var(--space-2); background: var(--color-divider); }

    @media (prefers-reduced-motion: reduce) { .drawer, .quick, .quick__t { transition: none; } }
  `],
})
export class HeaderMessagesComponent implements OnInit, AfterViewInit, OnDestroy {
  private tracker = inject(TrackerService);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('app', { static: true }) private appRef!: ElementRef<HTMLElement>;
  @ViewChild('hdr', { static: true }) private hdrRef!: ElementRef<HTMLElement>;
  @ViewChild('icons', { static: true }) private iconsRef!: ElementRef<HTMLElement>;
  @ViewChild('bcHost', { static: true }) private bcHostRef!: ElementRef<HTMLElement>;
  @ViewChildren('msgCmp') private msgCmps!: QueryList<HmMessageComponent>;

  readonly points = '2,754';
  scenario: Scenario = 'short';
  drawerOpen = false;
  selected: DocRow | null = null;
  moreOpen = false;

  // message state
  mode: MsgMode = 'warn';
  lang: HmLang = 'en';
  dismissed = new Set<HmMessageType>();
  msgW = 0;                 // hug width of the shown message
  msgCompact = false;
  msgGone = false;          // closing (slot collapses, layout already ignores it)
  get shown(): HmMessageType[] {
    const m = PRIORITY.find(t => ACTIVE[this.mode].includes(t) && !this.dismissed.has(t));
    return m ? [m] : [];
  }
  trackMsg = (_: number, m: HmMessageType) => m + this.lang;

  // breadcrumbs
  candidates: Candidate[] = this.buildCandidates('short', 'en');
  widths: number[] = [];
  crumbIdx = 0;
  crumbMax: number | null = null;
  get crumbs(): Candidate { return this.candidates[Math.min(this.crumbIdx, this.candidates.length - 1)]; }

  drawerW = DRAWER_W;
  private ro?: ResizeObserver;

  readonly vdrNav: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'nav-overview', iconActive: 'nav-overview-active' },
    { id: 'documents', label: 'Documents', icon: 'documents', iconActive: 'documents-active', active: true },
    { id: 'checklist', label: 'Due diligence checklist', icon: 'nav-checklist', iconActive: 'nav-checklist' },
    { id: 'participants', label: 'Participants', icon: 'users-groups', iconActive: 'users-groups-active' },
    { id: 'permissions', label: 'Permissions', icon: 'nav-permissions', iconActive: 'nav-permissions-active' },
    { id: 'settings', label: 'Settings', icon: 'nav-settings', iconActive: 'nav-settings-active' },
  ];
  readonly rows: DocRow[] = [
    { index: 1, name: '1. Corporate & organisational', kind: 'folder', comments: 1, labels: 1, pages: null, added: 'Nov 16, 2021' },
    { index: 2, name: '2. Financial information', kind: 'folder', comments: 4, labels: 3, pages: null, added: 'Nov 16, 2021' },
    { index: 3, name: '3. Intellectual property', kind: 'folder', comments: 2, labels: 2, pages: null, added: 'Nov 16, 2021' },
    { index: 4, name: '4. Employees', kind: 'folder', comments: 2, labels: 4, pages: null, added: 'Nov 16, 2021' },
    { index: 5, name: 'Ready for review.docx', kind: 'doc', comments: 5, labels: 2, pages: 12, added: 'Nov 16, 2021' },
    { index: 6, name: 'Summary.pdf', kind: 'pdf', comments: 4, labels: 2, pages: 123, added: 'Nov 16, 2021' },
    { index: 7, name: 'Budget 2025.xlsx', kind: 'xls', comments: 0, labels: 1, pages: 8, added: 'Nov 17, 2021' },
    { index: 8, name: 'Investor presentation.pptx', kind: 'ppt', comments: 3, labels: 0, pages: 34, added: 'Nov 18, 2021' },
    { index: 9, name: 'Audit report FY 2025.pdf', kind: 'pdf', comments: 1, labels: 2, pages: 225, added: 'Nov 18, 2021' },
    { index: 10, name: 'Shareholder agreement.docx', kind: 'doc', comments: 2, labels: 1, pages: 41, added: 'Nov 19, 2021' },
  ];

  get groups(): ProtoGroup[] {
    return [
      { id: 'crumbs', label: 'Breadcrumbs', value: this.scenario, options: [{ id: 'short', label: '1 level' }, { id: 'long', label: '5+ levels' }] },
      { id: 'message', label: 'Message', value: this.mode, options: [{ id: 'warn', label: 'Warning' }, { id: 'billing', label: 'Billing' }, { id: 'promo', label: 'Promo' }] },
      { id: 'lang', label: 'Language', value: this.lang, options: [{ id: 'en', label: 'EN' }, { id: 'pt', label: 'PT' }] },
    ];
  }

  ngOnInit(): void { this.tracker.trackPageView('header-messages'); }

  ngAfterViewInit(): void {
    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(this.appRef.nativeElement);
    this.measureCrumbs();
    (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready.then(() => this.measureCrumbs());
  }

  ngOnDestroy(): void { this.ro?.disconnect(); this.tracker.destroyListeners(); }

  /* ── events ── */
  select(r: DocRow): void { this.selected = r; this.drawerOpen = true; this.layout(); }
  closeDrawer(): void { this.drawerOpen = false; this.layout(); }

  onOption(e: { group: string; value: string }): void {
    if (e.group === 'message') {
      this.mode = e.value as MsgMode;
      this.msgW = 0; this.msgGone = false; this.msgCompact = false;
      this.cdr.detectChanges();
      this.layout();
      return;
    }
    if (e.group === 'lang') { this.lang = e.value as HmLang; this.msgW = 0; this.msgCompact = false; }
    else if (e.group === 'crumbs') this.scenario = e.value as Scenario;
    else return;
    this.candidates = this.buildCandidates(this.scenario, this.lang);
    this.widths = [];
    this.moreOpen = false;
    this.cdr.detectChanges();
    this.measureCrumbs();
  }

  restart(): void {
    this.drawerOpen = false; this.selected = null; this.moreOpen = false;
    this.dismissed.clear(); this.msgGone = false; this.msgW = 0; this.msgCompact = false;
    this.cdr.detectChanges();
    this.layout();
  }

  closeMsg(): void {
    const cur = this.shown[0];
    if (!cur) return;
    this.msgGone = true;
    this.layout();
    setTimeout(() => {          // after the 200ms collapse the next message by priority takes its place
      this.dismissed.add(cur); this.msgGone = false; this.msgW = 0; this.msgCompact = false;
      this.cdr.detectChanges();
      this.layout();
    }, 220);
  }

  toggleMore(e: Event): void { e.stopPropagation(); this.moreOpen = !this.moreOpen; }

  @HostListener('document:click') onDocClick(): void { this.moreOpen = false; }
  @HostListener('document:keydown.escape')
  onEsc(): void {
    if (this.msgCmps?.some(m => m.open)) return;   // Esc first closes an opened message
    if (this.drawerOpen) this.closeDrawer();
  }

  /* ── breadcrumbs ── */
  private buildCandidates(s: Scenario, lang: HmLang): Candidate[] {
    const lv = LEVELS(s, lang);
    const item = (l: string, i: number): Crumb => ({ id: 'l' + i, label: l });
    const full: Candidate = { items: lv.map(item) };
    const out: Candidate[] = [full];
    // first › … › last N (N shrinks to 1)
    for (let n = lv.length - 2; n >= 1; n--) {
      const hiddenCount = lv.length - 1 - n;
      out.push({ items: [item(lv[0], 0), { id: 'more', label: '…', more: true, hidden: lv.slice(1, 1 + hiddenCount) }, ...lv.slice(lv.length - n).map((l, k) => item(l, lv.length - n + k))] });
    }
    return out;
  }

  private measureCrumbs(): void {
    const els = Array.from(this.appRef.nativeElement.querySelectorAll<HTMLElement>('.measure__bc'));
    this.widths = els.map(e => Math.ceil(e.getBoundingClientRect().width));
    this.layout();
  }

  /* ── the collapsing logic ── */
  layout(): void {
    if (!this.widths.length || !this.widths[0]) return;
    const app = this.appRef.nativeElement;
    const winW = app.clientWidth;
    const sidebar = app.querySelector('fvdr-sidebar-nav') as HTMLElement | null;
    const sidebarW = sidebar?.offsetWidth || 72;
    this.drawerW = Math.min(DRAWER_W, Math.round(winW * 0.5));
    const cs = getComputedStyle(this.hdrRef.nativeElement);
    const padL = parseFloat(cs.paddingLeft) || 0;
    const padR = parseFloat(cs.paddingRight) || 0;
    const iconsW = this.iconsRef.nativeElement.offsetWidth;

    // geometry of the header once the drawer has finished moving (so nothing depends on the running animation)
    const headerW = winW - sidebarW - (this.drawerOpen ? this.drawerW : 0);
    const room = (headerW - padR - iconsW - GAP_ICONS) - padL;           // from the first crumb to the last message

    const hasMsg = this.shown.length > 0 && !this.msgGone && this.msgW > 0;
    const fullW = this.msgW;
    // free space right of the UNtruncated breadcrumbs
    const avail = room - (this.widths[0] + GAP_BC);
    const compact = hasMsg && this.drawerOpen && avail < fullW;     // drawer closed → never compact

    const mw = !hasMsg ? 0 : compact ? COMPACT_W : fullW;
    const availBc = room - (mw ? GAP_BC + mw : 0);
    let idx = this.widths.findIndex(w => w <= availBc);
    let max: number | null = null;
    if (idx < 0) { idx = this.widths.length - 1; max = Math.max(availBc, 0); }

    this.msgCompact = compact; this.crumbIdx = idx; this.crumbMax = max;
    this.cdr.detectChanges();
  }
}
