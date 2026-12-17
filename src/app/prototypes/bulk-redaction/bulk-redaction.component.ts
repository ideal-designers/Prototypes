import { Component, DoCheck, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BreadcrumbItem, DS_COMPONENTS, HeaderAction, RadioOption, SidebarNavItem, ToastService } from '../../shared/ds';
import { TrackerService } from '../../services/tracker.service';
import { ProtoGroup, VdrProtoSwitcherComponent } from '../_shared/proto-switcher.component';
import { BrStore, ExistingMarksMode, SyncRule } from './br-store.service';
import { nodeById } from './bulk-redaction.data';
import { BrRedactionPageComponent } from './br-redaction-page.component';
import { BrDocumentsPageComponent } from './br-documents-page.component';
import { BrTemplatesPageComponent } from './br-templates-page.component';
import { BrViewerComponent } from './br-viewer.component';
import { StartRequest, ViewRequest } from './br-types';
import { BrPdfService } from './br-pdf.service';

type Page = 'documents' | 'redactions' | 'templates';

/**
 * Bulk redaction — one concept: a Redaction section in the main menu (Redactions + Templates), plus the Documents list
 * as a second way in (select files → More actions → Redact). Figma: "Bulk redaction — Final flow (Redaction section)".
 */
@Component({
  selector: 'fvdr-bulk-redaction',
  standalone: true,
  imports: [
    CommonModule, FormsModule, ...DS_COMPONENTS, VdrProtoSwitcherComponent,
    BrRedactionPageComponent, BrDocumentsPageComponent, BrTemplatesPageComponent, BrViewerComponent,
  ],
  providers: [BrStore],
  template: `
    <div class="page">
      <fvdr-sidebar-nav variant="vdr" accountName="Project Alpha" accountMark="PA" [items]="navItems"
                        [(collapsed)]="sidebarCollapsed" (subItemClick)="onSub($event.subItem.id)"></fvdr-sidebar-nav>

      <div class="main">
        <fvdr-header [breadcrumbs]="crumbs" [actions]="headerActions" userName="TN" (breadcrumbClick)="onCrumb($event)"></fvdr-header>

        <ng-container *ngFor="let e of [epoch + '|' + (docRedact ? 'redactions' : page) + '|' + inlineRev]">
          <fvdr-br-documents-page *ngIf="page === 'documents' && !docRedact" (crumbsChange)="setCrumbs($event)" (redactRequest)="onRedact($event)"></fvdr-br-documents-page>
          <fvdr-br-redaction-page #rp *ngIf="page === 'redactions' || docRedact" (crumbsChange)="setCrumbs($event)" (startRequest)="onStart($event)"
                                  (viewRequest)="onView($event)" (manageTemplates)="go('templates')" (backToDocuments)="go('documents')"></fvdr-br-redaction-page>
          <fvdr-br-templates-page #tp *ngIf="page === 'templates'" (crumbsChange)="setCrumbs($event)"></fvdr-br-templates-page>
        </ng-container>
      </div>

      <!-- Full-screen viewer -->
      <fvdr-br-viewer *ngIf="viewer" [ids]="viewer.ids" [index]="viewer.index" concept="c2"
                      (indexChange)="viewer.index = $event" (closed)="viewer = null"
                      (openFolder)="onOpenFolder($event)" (manageTemplates)="viewer = null; go('templates')"></fvdr-br-viewer>

      <!-- What to do with files that already have marks -->
      <fvdr-modal [visible]="!!pending" title="Redaction marks found" size="s" confirmLabel="Continue" cancelLabel="Cancel"
                  (confirmed)="confirmExisting()" (cancelled)="cancelExisting()" (closed)="cancelExisting()">
        <p class="ex__txt">Some of the selected files already have redaction marks. Choose how you want to proceed:</p>
        <fvdr-radio [options]="existingOptions" [value]="existingMode" (valueChange)="existingMode = $any($event)"></fvdr-radio>
      </fvdr-modal>

      <!-- Another auto-detect rule already covers some of these folders -->
      <fvdr-modal [visible]="!!syncPending" title="Auto-detect is already on" size="s" confirmLabel="Continue" cancelLabel="Cancel"
                  (confirmed)="confirmSync()" (cancelled)="syncPending = null" (closed)="syncPending = null">
        <ng-container *ngIf="syncPending as sp">
          <p class="ex__txt">New files in <b>{{ syncNames(sp.rules) }}</b> are already checked automatically with
            <b>{{ syncTemplates(sp.rules) }}</b>. You are turning it on with <b>{{ templateLabel(sp.req) }}</b> as well.</p>
          <fvdr-radio [options]="syncOptions" [value]="syncMode" (valueChange)="syncMode = $any($event)"></fvdr-radio>
        </ng-container>
      </fvdr-modal>

      <fvdr-vdr-proto-switcher [groups]="groups" (changed)="onOption($event)" (restart)="restart()"></fvdr-vdr-proto-switcher>
      <fvdr-toast-host></fvdr-toast-host>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100vh; overflow: hidden; font-family: var(--font-family);
      font-size: var(--font-size-base, 14px); color: var(--color-text-primary); }
    .page { display: flex; height: 100%; background: var(--color-stone-0); }
    .main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .ex__txt { margin: 0 0 var(--space-4); }
    /* sidebar: sub-items sit 16px under their section (the DS list gap leaves 24px) and the active one is black, not green */
    :host ::ng-deep .nav-subitems { margin-top: -8px; }
    :host ::ng-deep .nav-subitem.nav-subitem--active, :host ::ng-deep .nav-subitem.nav-subitem--active .nav-subitem__lbl { color: var(--color-text-primary) !important; }
    /* Figma: the current breadcrumb has no dropdown arrow */
    :host ::ng-deep .bc-trail { display: none; }
    /* every modal in this prototype is 512px wide */
    :host ::ng-deep .modal__title { font-size: var(--font-size-lg) !important; font-weight: var(--font-weight-semi) !important; }
    :host ::ng-deep .modal { width: 512px !important; max-width: calc(100vw - var(--space-8)); }
    /* the wizard / progress bars live at the bottom, so the prototype switcher goes to the top */
    fvdr-vdr-proto-switcher { top: var(--space-3); bottom: auto; }
  `],
})
export class BulkRedactionComponent implements OnInit, OnDestroy, DoCheck {
  private tracker = inject(TrackerService);
  private toast = inject(ToastService);
  private store = inject(BrStore);
  private pdf = inject(BrPdfService);

  @ViewChild('rp') rp?: BrRedactionPageComponent;
  @ViewChild('tp') tp?: BrTemplatesPageComponent;

  page: Page = 'redactions';
  templates: 'saved' | 'none' = 'saved';
  epoch = 0;
  sidebarCollapsed = false;
  crumbs: BreadcrumbItem[] = [{ id: 'redaction', label: 'Redaction' }];
  viewer: ViewRequest | null = null;
  /** Redaction started from Documents › All: the wizard shows inside the Documents section (menu and breadcrumbs stay there). */
  docRedact = false;
  inlineRev = 0;
  pending: StartRequest | null = null;
  syncPending: { req: StartRequest; rules: SyncRule[] } | null = null;
  syncMode: 'replace' | 'both' = 'replace';
  existingMode: ExistingMarksMode = 'merge';

  readonly headerActions: HeaderAction[] = [
    { id: 'theme', icon: 'theme-dark', label: 'Dark mode' },
    { id: 'help', icon: 'help', label: 'Help' },
  ];
  readonly syncOptions: RadioOption[] = [
    { value: 'replace', label: 'Replace it: new files are checked with the new template only' },
    { value: 'both', label: 'Keep both: new files are checked with both templates' },
  ];
  readonly existingOptions: RadioOption[] = [
    { value: 'merge', label: 'Merge with existing marks' },
    { value: 'keep', label: 'Keep existing marks only' },
    { value: 'replace', label: 'Replace with new detection results' },
  ];

  navItems: SidebarNavItem[] = [];
  private badge: number | null = null;
  flow: 'default' | 'findings' = 'default';

  get groups(): ProtoGroup[] {
    return [
      { id: 'flow', label: 'Flow', value: this.flow, options: [{ id: 'default', label: 'Default' }, { id: 'findings', label: 'New findings' }] },
      { id: 'templates', label: 'Templates', value: this.templates, options: [{ id: 'saved', label: '3 saved' }, { id: 'none', label: 'None' }] },
    ];
  }

  ngOnInit(): void {
    this.tracker.trackPageView('bulk-redaction');
    this.pdf.items(); // warm the mock document so detection and the viewer feel instant
    this.store.reset(true);
    this.buildNav();
  }
  ngOnDestroy(): void { this.tracker.destroyListeners(); }
  /** Green counter next to Redactions: new marks auto-detect found while the person was away (New findings flow only). */
  ngDoCheck(): void {
    const n = this.store.newBadge();
    if (n === this.badge) return;
    this.badge = n;
    // the DS sidebar is OnPush: a new array reference makes it re-render the badge
    this.navItems = this.navItems.map(i => i.id !== 'redaction' ? i
      : { ...i, open: i.open || n != null, children: i.children!.map(c => (c.id === 'redactions' ? { ...c, badge: n } : c)) });
  }

  // ── Prototype controls ───────────────────────────────────────────────────
  onOption(e: { group: string; value: string }): void {
    if (e.group === 'templates') { this.templates = e.value as 'saved' | 'none'; this.restart(); }
    if (e.group === 'flow') { this.flow = e.value as 'default' | 'findings'; if (this.flow === 'findings') this.templates = 'saved'; this.restart(); }
  }
  restart(): void {
    this.store.reset(this.templates === 'saved');
    this.badge = null;
    this.viewer = null;
    this.pending = null;
    this.page = 'redactions';
    this.buildNav();
    this.epoch++;
    if (this.flow === 'findings') {
      // the person is on another page (Documents) while auto-detect finds new marks: the menu shows the green counter
      this.page = 'documents';
      this.store.seedFindings().then(() => { this.badge = this.store.newBadge(); this.buildNav(); this.go('documents'); });
    }
  }

  // ── Shell ────────────────────────────────────────────────────────────────
  private buildNav(): void {
    this.navItems = [
      { id: 'dashboard', label: 'Dashboard', icon: 'nav-overview', iconActive: 'nav-overview-active' },
      { id: 'documents', label: 'Documents', icon: 'documents', iconActive: 'documents-active', open: this.page === 'documents', active: this.page === 'documents',
        children: [{ id: 'all', label: 'All', active: this.page === 'documents' }, { id: 'notes', label: 'Notes' }, { id: 'external', label: 'External links' }, { id: 'signatures', label: 'Signatures' }] },
      // Redaction: its own section in the main menu, two sub-items; the green badge shows new auto-detect findings
      { id: 'redaction', label: 'Redaction', icon: 'redact', iconActive: 'redact', open: this.page !== 'documents' || this.badge != null, active: this.page !== 'documents',
        children: [{ id: 'redactions', label: 'Redactions', active: this.page === 'redactions', badge: this.badge }, { id: 'templates', label: 'Templates', active: this.page === 'templates' }] },
      { id: 'checklist', label: 'Due diligence checklist', icon: 'nav-checklist', iconActive: 'nav-checklist' },
      { id: 'participants', label: 'Participants', icon: 'users-groups', iconActive: 'users-groups-active' },
      { id: 'permissions', label: 'Permissions', icon: 'nav-permissions', iconActive: 'nav-permissions-active' },
      { id: 'qna', label: 'Q&A', icon: 'nav-qa', iconActive: 'nav-qa-active' },
      { id: 'reports', label: 'Reports', icon: 'nav-reports', iconActive: 'nav-reports-active' },
      { id: 'settings', label: 'Settings', icon: 'nav-settings', iconActive: 'nav-settings-active' },
      { id: 'archiving', label: 'Project archiving', icon: 'nav-archiving', iconActive: 'nav-archiving-active' },
    ];
  }
  /** Moves between the three screens and keeps the menu in step (also when the move did not come from the menu). */
  go(p: Page, keepInline = false): void {
    this.viewer = null;
    if (this.docRedact && p === 'redactions' && !keepInline) this.inlineRev++;   // the menu opens a fresh Redactions page
    this.docRedact = false;
    this.page = p;
    this.navItems.forEach(i => { i.active = false; i.children?.forEach(c => (c.active = false)); });
    const sec = this.navItems.find(i => i.id === (p === 'documents' ? 'documents' : 'redaction'));
    if (sec) { sec.active = true; sec.open = true; const c = sec.children?.find(x => x.id === (p === 'documents' ? 'all' : p)); if (c) c.active = true; }
    this.navItems = [...this.navItems];
  }
  onSub(id: string): void {
    if (id === 'all') this.go('documents');
    else if (id === 'redactions') { if (this.page === 'redactions') this.rp?.backToList(); else this.go('redactions'); }
    else if (id === 'templates') { if (this.page === 'templates') this.tp?.backToList(); else this.go('templates'); }
  }
  onCrumb(id: string): void {
    if (this.docRedact && id === 'documents') this.rp?.backToList();
    if (this.page === 'redactions' && !this.docRedact && (id === 'redaction' || id === 'redactions')) this.rp?.backToList();
    if (this.page === 'templates' && id === 'templates') this.tp?.backToList();
  }

  // ── Shared flows ─────────────────────────────────────────────────────────
  /** Pages report their breadcrumbs while they are being created: apply them after the current check pass. */
  setCrumbs(c: BreadcrumbItem[]): void { queueMicrotask(() => (this.crumbs = c)); }
  onView(r: ViewRequest): void { this.viewer = r; }
  /** Documents › All → More actions → Redact: the wizard opens on step 2 with the selection carried over. */
  onRedact(nodes: string[]): void { this.store.wizardSeed = nodes; this.docRedact = true; }
  /** Folder clicked in the viewer: leave the viewer and show that folder in the Redactions table. */
  onOpenFolder(id: string): void {
    this.viewer = null;
    setTimeout(() => this.rp?.reveal(id));
  }

  /** PRD #1: detection starts immediately — only question is what to do with files that already have marks. */
  onStart(req: StartRequest): void {
    const clash = req.autoDetect ? this.store.syncConflicts(req.nodes, req.templateId) : [];
    if (clash.length) { this.syncMode = 'replace'; this.syncPending = { req, rules: clash }; return; }
    this.checkExisting(req);
  }
  confirmSync(): void {
    const sp = this.syncPending;
    this.syncPending = null;
    if (!sp) return;
    sp.req.replaceSync = this.syncMode === 'replace';
    this.checkExisting(sp.req);
  }
  syncNames(rules: SyncRule[]): string { return [...new Set(rules.flatMap(r => r.project ? ['the whole project'] : r.scope.map(i => nodeById(i).name)))].join(', '); }
  syncTemplates(rules: SyncRule[]): string { return [...new Set(rules.map(r => r.templateName))].join(', '); }
  templateLabel(req: StartRequest): string { return this.store.template(req.templateId)?.name ?? 'custom rules'; }
  private checkExisting(req: StartRequest): void {
    if (this.store.files(req.nodes).some(f => this.store.hasMarks(f))) {
      this.existingMode = 'merge';
      this.pending = req;
      return;
    }
    this.run(req, 'replace');
  }
  cancelExisting(): void { this.pending = null; }
  confirmExisting(): void {
    const req = this.pending;
    this.pending = null;
    if (req) this.run(req, this.existingMode);
  }
  private run(req: StartRequest, mode: ExistingMarksMode): void {
    this.store.startDetection(req.nodes, req.rules, mode, { templateId: req.templateId, autoDetect: req.autoDetect, replaceSync: req.replaceSync });
    this.toast.show({ variant: 'success', message: 'Detection started', duration: 4000 });
    req.done();
    if (this.docRedact) this.go('redactions', true);   // results live on Redactions
    this.tracker.trackTask('bulk-redaction', 'task_complete');
  }
}
