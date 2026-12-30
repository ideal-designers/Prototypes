import { Component, EventEmitter, HostListener, Input, OnInit, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BreadcrumbItem, DS_COMPONENTS, DroplistItem, TabItem, ToastService } from '../../shared/ds';
import { BrStore } from './br-store.service';
import { BrFitChipsComponent } from './br-fit-chips.component';
import { BrColsDirective, BrCol } from './br-cols.directive';
import { BrRulesComponent } from './br-rules.component';
import { BrSyncRulesComponent } from './br-sync-rules.component';
import { CATEGORY_LABEL, PII_CATEGORIES, RuleSet, RuleTemplate, cloneRules, emptyRules } from './bulk-redaction.data';

type View = 'list' | 'form';

/**
 * Redaction › Templates — Figma 10.1–10.10, 11.4. Empty state → list (Edit / Duplicate / Delete) → New / Edit / Duplicate form.
 */
@Component({
  selector: 'fvdr-br-templates-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ...DS_COMPONENTS, BrRulesComponent, BrColsDirective, BrFitChipsComponent, BrSyncRulesComponent],
  template: `
    <fvdr-tabs class="tabs" *ngIf="view === 'list'" [tabs]="tabs" [activeId]="tpTab" (tabChange)="tpTab = $any($event)"></fvdr-tabs>
    <fvdr-br-sync-rules *ngIf="view === 'list' && tpTab === 'rules'" (manageTemplates)="tpTab = 'templates'"></fvdr-br-sync-rules>

    <!-- ═══ Empty state (Templates: None) ═══ -->
    <div class="empty" *ngIf="view === 'list' && tpTab === 'templates' && !store.templates.length">
      <h2 class="empty__title">You have no templates yet</h2>
      <p class="empty__sub">Save redaction rules as a template to reuse them in every new redaction</p>
      <fvdr-btn label="New template" variant="primary" iconName="plus" (clicked)="openNew()"></fvdr-btn>
    </div>

    <!-- ═══ List ═══ -->
    <div class="list" *ngIf="view === 'list' && tpTab === 'templates' && store.templates.length">
      <div class="tools">
        <fvdr-btn label="New template" variant="primary" iconName="plus" (clicked)="openNew()"></fvdr-btn>
        <span class="grow"></span>
        <fvdr-input class="search" placeholder="Search" iconLeft="search" size="m" [(ngModel)]="query"></fvdr-input>
      </div>
     <div [brCols]="cols" brColsKey="templates-v1" [brColsLead]="0" [brColsTailPx]="48">
      <div class="grid grid--head">
        <span class="h">Template name</span><span class="h">PII categories</span><span class="h">Custom terms</span><span class="h">Updated on</span>
        <span></span><span class="h h--end"><button type="button" class="ico" fvdrTooltip="Column settings"><fvdr-icon name="column-settings"></fvdr-icon></button></span>
      </div>
      <div class="grid grid--row" *ngFor="let t of rows" [class.grid--on]="menuFor === t.id" (click)="openEdit(t)">
        <span class="nm">{{ t.name }}</span>
        <span class="chipcell"><fvdr-br-fit-chips [labels]="allCats(t)" [exceptions]="t.doNotRedact.length"></fvdr-br-fit-chips></span>
        <span><fvdr-chip *ngIf="t.keywords.length; else dash" [label]="t.keywords.length + (t.keywords.length === 1 ? ' term' : ' terms')" variant="indigo" size="m"></fvdr-chip></span>
        <span class="upd">{{ t.updatedOn }}</span>
        <span></span>
        <span class="acts" [class.acts--open]="menuFor === t.id" (click)="$event.stopPropagation()">
          <button type="button" class="ico" aria-label="Row actions" (click)="menuFor = menuFor === t.id ? null : t.id"><fvdr-icon name="more"></fvdr-icon></button>
          <fvdr-droplist *ngIf="menuFor === t.id" class="rowmenu" [items]="rowItems" [minWidth]="180" (itemClick)="onRow(t, $event)"></fvdr-droplist>
        </span>
      </div>
      <p class="none" *ngIf="!rows.length">Nothing matches your search.</p>
     </div>
      <ng-template #dash><span class="dash">—</span></ng-template>
    </div>

    <!-- ═══ New / Edit / Duplicate ═══ -->
    <ng-container *ngIf="view === 'form'">
      <div class="form">
        <div class="form__in">
          <fvdr-input label="Template name" placeholder="Enter template name" [(ngModel)]="name"></fvdr-input>
          <div class="form__rules"><fvdr-br-rules picker="none" chipSize="S" [(rules)]="rules"></fvdr-br-rules></div>
        </div>
      </div>
      <footer class="foot">
        <fvdr-btn label="Cancel" variant="secondary" (clicked)="close()"></fvdr-btn>
        <fvdr-btn label="Save template" variant="primary" (clicked)="save()"></fvdr-btn>
      </footer>
    </ng-container>

    <!-- Delete confirmation (10.9) -->
    <fvdr-modal [visible]="!!deleting" title="Delete template" size="s" (closed)="deleting = null">
      <p class="dtxt">“{{ deleting?.name }}” will be deleted. Marks that were already created with it stay in the documents.</p>
      <div class="dfoot">
        <fvdr-btn label="Cancel" variant="secondary" (clicked)="deleting = null"></fvdr-btn>
        <fvdr-btn label="Delete" variant="danger" (clicked)="confirmDelete()"></fvdr-btn>
      </div>
    </fvdr-modal>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; flex: 1; min-height: 0; font-family: var(--font-family); color: var(--color-text-primary); }
    .grow { flex: 1; }
    .tabs { display: block; padding: var(--space-4) var(--space-6) 0; flex-shrink: 0; }
    .empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-3); padding: var(--space-8); text-align: center; }
    .empty__title { margin: 0; font-size: var(--font-size-xl); font-weight: var(--font-weight-semi); }
    .empty__sub { margin: 0 0 var(--space-6); color: var(--color-text-secondary); }
    .list { flex: 1; min-height: 0; overflow-y: auto; padding: var(--space-4) var(--space-6) var(--space-12); }
    .tools { display: flex; align-items: center; gap: var(--space-3); margin-bottom: var(--space-4); }
    .search { width: 320px; }
    .grid { display: grid; align-items: center; min-height: 48px; }
    .grid--head { background: var(--color-stone-200); border-radius: var(--radius-sm); font-weight: var(--font-weight-semi); }
    .grid--row { min-height: 48px; cursor: pointer; border-radius: var(--radius-sm); }
    .grid--row:hover { background: var(--color-hover-bg); }
    .grid--on { background: var(--color-selected-row); }
    .h { display: inline-flex; align-items: center; }
    .h--end { justify-content: flex-end; }
    .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .chipcell { min-width: 0; }
    .upd, .dash { color: var(--color-text-secondary); }
    .acts { position: relative; display: inline-flex; justify-content: flex-end; opacity: 0; }
    .grid--row:hover .acts, .acts--open { opacity: 1; }
    .rowmenu { position: absolute; top: 100%; right: 0; z-index: 40; }
    .rowmenu ::ng-deep .droplist__item { height: 32px; }
    .rowmenu ::ng-deep .droplist__icon { color: var(--color-text-secondary); margin-top: 0; }
    .rowmenu ::ng-deep .droplist__item--danger .droplist__icon { color: var(--color-error-600); }
    .ico { display: inline-flex; width: 28px; height: 28px; align-items: center; justify-content: center; border: none; background: transparent; cursor: pointer;
      border-radius: var(--radius-sm); color: var(--color-text-secondary); }
    .ico:hover { background: var(--color-stone-300); color: var(--color-text-primary); }
    .none { color: var(--color-text-secondary); text-align: center; padding: var(--space-8); }
    .form { flex: 1; min-height: 0; overflow-y: auto; padding: var(--space-6); }
    .form__in { max-width: 520px; }
    .form__rules { margin-top: var(--space-6); }
    .foot { display: flex; align-items: center; gap: var(--space-3); padding: 0 var(--space-6); height: 72px; flex-shrink: 0; border-top: 1px solid var(--color-divider); background: var(--color-stone-0); }
    .dtxt { margin: 0 0 var(--space-6); }
    .dfoot { display: flex; justify-content: flex-end; gap: var(--space-2); }
  `],
})
export class BrTemplatesPageComponent implements OnInit {
  /** Which tab opens first (the "Auto" chip in Redactions › Documents jumps straight to the rules). */
  @Input() set initialTab(t: 'templates' | 'rules' | undefined) { if (t) this.tpTab = t; }
  tpTab: 'templates' | 'rules' = 'templates';
  readonly tabs: TabItem[] = [{ id: 'templates', label: 'Templates' }, { id: 'rules', label: 'Auto-detection rules' }];
  store = inject(BrStore);
  private toast = inject(ToastService);

  readonly cols: BrCol[] = [
    { id: 'name', def: 304, min: 192, max: 560 }, { id: 'cats', def: 480, min: 272, max: 800 },
    { id: 'terms', def: 176, min: 136, max: 320 }, { id: 'updated', def: 176, min: 136, max: 320 },
  ];

  @Output() crumbsChange = new EventEmitter<BreadcrumbItem[]>();

  view: View = 'list';
  query = '';
  menuFor: string | null = null;
  deleting: RuleTemplate | null = null;
  /** Form state: editing an existing template, or a new one (also for Duplicate). */
  editId: string | null = null;
  mode: 'new' | 'edit' | 'duplicate' = 'new';
  name = '';
  rules: RuleSet = emptyRules();

  readonly rowItems: DroplistItem[] = [
    { id: 'edit', label: 'Edit', icon: 'edit' },
    { id: 'duplicate', label: 'Duplicate', icon: 'copy-outline' },
    { id: 'delete', label: 'Delete', icon: 'trash', variant: 'danger' },
  ];

  ngOnInit(): void { this.crumbs(); }
  @HostListener('document:click') closeMenu(): void { this.menuFor = null; }

  crumbs(): void {
    const base: BreadcrumbItem[] = [{ id: 'redaction', label: 'Redaction' }, { id: 'templates', label: 'Templates' }];
    const last = this.mode === 'edit' ? 'Edit template' : this.mode === 'duplicate' ? 'Duplicate template' : 'New template';
    this.crumbsChange.emit(this.view === 'form' ? [...base, { id: 'form', label: last }] : base);
  }
  /** Breadcrumb "Templates" while in the form, or the menu item. */
  backToList(): void { if (this.view === 'form') this.close(); }

  get rows(): RuleTemplate[] {
    const q = this.query.trim().toLowerCase();
    return this.store.templates.filter(t => !q || t.name.toLowerCase().includes(q));
  }
  allCats(t: RuleTemplate): string[] {
    return t.categories.length === PII_CATEGORIES.length ? ['All categories'] : t.categories.map(c => CATEGORY_LABEL[c]);
  }
  catChips(t: RuleTemplate): string[] {
    if (t.categories.length === PII_CATEGORIES.length) return ['All categories'];
    const l = t.categories.map(c => CATEGORY_LABEL[c]);
    return l.length > 2 ? [...l.slice(0, 2), `+${l.length - 2}`] : l;
  }

  // ── Form ─────────────────────────────────────────────────────────────────
  openNew(): void { this.mode = 'new'; this.editId = null; this.name = ''; this.rules = emptyRules(); this.view = 'form'; this.crumbs(); }
  openEdit(t: RuleTemplate): void { this.mode = 'edit'; this.editId = t.id; this.name = t.name; this.rules = cloneRules(t); this.view = 'form'; this.crumbs(); }
  /** Duplicate: a copy is opened for editing and only exists once it is saved. */
  duplicate(t: RuleTemplate): void { this.mode = 'duplicate'; this.editId = null; this.name = `${t.name} (copy)`; this.rules = cloneRules(t); this.view = 'form'; this.crumbs(); }
  close(): void { this.view = 'list'; this.crumbs(); }

  save(): void {
    const name = this.name.trim();
    const hasRules = this.rules.categories.length > 0 || this.rules.keywords.length > 0;
    if (!name && !hasRules) { this.toast.show({ variant: 'error', message: 'Enter a template name and add at least one PII category or custom term', duration: 5000 }); return; }
    if (!name) { this.toast.show({ variant: 'error', message: 'Enter a template name', duration: 4000 }); return; }
    if (!hasRules) { this.toast.show({ variant: 'error', message: 'Add at least one PII category or custom term', duration: 4000 }); return; }
    if (this.mode === 'edit' && this.editId) { this.store.updateTemplate(this.editId, this.rules, name); this.toast.show({ variant: 'success', message: 'Template updated', duration: 4000 }); }
    else { this.store.saveTemplate(name, this.rules); this.toast.show({ variant: 'success', message: this.mode === 'duplicate' ? 'Template duplicated' : 'Template saved', duration: 4000 }); }
    this.close();
  }

  // ── Row actions ──────────────────────────────────────────────────────────
  onRow(t: RuleTemplate, item: DroplistItem): void {
    this.menuFor = null;
    if (item.id === 'edit') this.openEdit(t);
    if (item.id === 'duplicate') this.duplicate(t);
    if (item.id === 'delete') this.deleting = t;
  }
  confirmDelete(): void {
    const t = this.deleting;
    this.deleting = null;
    if (!t) return;
    const removed = this.store.deleteTemplate(t.id);
    if (!removed) return;
    this.toast.show({ variant: 'success', message: 'Template deleted', duration: 6000,
      actions: [{ label: 'Undo', onClick: () => this.store.restoreTemplate(removed.t, removed.index) }] });
  }
}
