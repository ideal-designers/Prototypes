import { Component, OnInit, OnDestroy, HostListener, ElementRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TrackerService } from '../../services/tracker.service';
import { DS_COMPONENTS, SidebarNavItem, TabItem, ToastService } from '../../shared/ds';

interface Integration {
  id: string;
  name: string;
  /** logo shown in the list (24px tile) */
  logo: string;
  /** logo shown in the chip (16px) */
  chipLogo: string;
  /** the logo already carries its own tile/border */
  framed?: boolean;
}

interface Role {
  id: 'admin' | 'user' | 'custom';
  title: string;
  chip: string;
  body: string;
  icon: 'participants-admin' | 'participants' | 'participants-custom';
  color: string;
}

type FeatureState = 'yes' | 'no' | 'toggle';
interface Feature { id: string; label: string; state: FeatureState; on?: boolean; }

const A = 'assets/integrations/';

@Component({
  selector: 'fvdr-group-feature-permissions-v2',
  standalone: true,
  imports: [CommonModule, FormsModule, ...DS_COMPONENTS],
  template: `
    <div class="page">

      <!-- ── Sidebar ── -->
      <fvdr-sidebar-nav
        variant="vdr"
        accountName="Project Alpha"
        accountMark="PA"
        [items]="navItems"
        [(collapsed)]="sidebarCollapsed"
        (itemClick)="onNavItem($event)"
      />

      <div class="main">

        <!-- ── Header ── -->
        <header class="top-bar">
          <nav class="crumbs">
            <span>Participants</span><fvdr-icon name="chevron-right" />
            <strong>Blue Co.</strong>
          </nav>
          <div class="hdr-actions">
            <button class="ic-btn" fvdrTooltip="Theme" tooltipPosition="bottom" aria-label="Theme"><fvdr-icon name="theme-dark" /></button>
            <button class="ic-btn" fvdrTooltip="Help" tooltipPosition="bottom" aria-label="Help"><fvdr-icon name="help" /></button>
            <span class="avatar">TN</span>
          </div>
        </header>

        <div class="content">

          <!-- Group title -->
          <div class="group-title">
            <fvdr-icon name="participants" class="group-title__icon" />
            <h1>Blue Co.</h1>
            <button class="ic-btn ic-btn--sm" fvdrTooltip="More" tooltipPosition="bottom" aria-label="More"><fvdr-icon name="more" /></button>
          </div>

          <fvdr-tabs [tabs]="tabs" [(activeId)]="activeTab" />

          <div class="body">

            <!-- ── Roles ── -->
            <div class="roles">
              <button *ngFor="let r of roles" class="role" [class.role--sel]="role === r.id"
                      (click)="role = r.id" [attr.data-track]="'role-' + r.id">
                <span class="role__left"><fvdr-icon [name]="r.icon" [style.color]="r.color" /></span>
                <span class="role__mid">
                  <span class="role__head"><span class="role__title">{{ r.title }}</span><span class="role__chip">{{ r.chip }}</span></span>
                  <span class="role__body">{{ r.body }}</span>
                </span>
                <span class="role__radio" [class.role__radio--on]="role === r.id"></span>
              </button>
            </div>

            <!-- ── Features + Integrations ── -->
            <div class="features">
              <div class="feat-grid">
                <section class="feat" *ngFor="let s of sections" [style.grid-column]="s.col" [style.grid-row]="s.row">
                  <div class="feat__head">{{ s.title }}</div>
                  <div class="feat__cell" *ngFor="let f of s.items">
                    <span>{{ f.label }}</span>
                    <fvdr-icon *ngIf="f.state === 'yes'" name="check" class="mark mark--yes" />
                    <fvdr-icon *ngIf="f.state === 'no'" name="close" class="mark mark--no" />
                    <fvdr-toggle *ngIf="f.state === 'toggle'" size="s" [checked]="!!f.on" (checkedChange)="f.on = $event" />
                  </div>
                </section>
              </div>

              <!-- Integrations -->
              <section class="integ" (click)="$event.stopPropagation()">
                <div class="feat__head feat__head--row">
                  <span>Integrations</span>
                  <a href="#" class="learn" (click)="$event.preventDefault()">Learn more</a>
                </div>
                <p class="integ__hint">Choose which integrations are available to this group</p>

                <div class="field-wrap">
                  <div class="field" [class.field--open]="open" tabindex="0" role="combobox" [attr.aria-expanded]="open"
                       (click)="toggle()" (keydown.enter)="toggle()" (keydown.escape)="open = false" data-track="integrations-field">
                    <div class="field__chips">
                      <span class="field__ph" *ngIf="selected.length === 0">Select</span>
                      <span class="chip" *ngFor="let it of selectedItems">
                        <img class="chip__logo" [src]="it.chipLogo" alt="" />
                        {{ it.name }}
                        <button class="chip__x" (click)="remove(it, $event)" [attr.aria-label]="'Remove ' + it.name"
                                [attr.data-track]="'remove-' + it.id"><fvdr-icon name="cross-circle-light" /></button>
                      </span>
                    </div>
                    <button class="field__clear" *ngIf="selected.length" (click)="clearAll($event)" aria-label="Clear all"
                            fvdrTooltip="Clear all" tooltipPosition="top" data-track="clear-all"><fvdr-icon name="close" /></button>
                    <fvdr-icon name="chevron-down" class="field__chev" [class.field__chev--up]="open" />
                  </div>

                  <div class="panel" *ngIf="open" (click)="$event.stopPropagation()">
                    <div class="panel__search">
                      <fvdr-search placeholder="Search" [(ngModel)]="query" />
                    </div>
                    <div class="panel__list">
                      <div class="row row--all" (click)="toggleAll()" data-track="select-all">
                        <fvdr-checkbox [checked]="allSelected" [indeterminate]="someSelected && !allSelected" class="cb" />
                        <span>Select all</span>
                      </div>
                      <div class="row row--item" *ngFor="let it of filtered" [class.row--sel]="isSel(it)"
                           (click)="toggleItem(it)" [attr.data-track]="'pick-' + it.id">
                        <fvdr-checkbox [checked]="isSel(it)" class="cb" />
                        <span class="logo" [class.logo--bare]="it.framed"><img [src]="it.logo" alt="" /></span>
                        <span class="row__name">{{ it.name }}</span>
                      </div>
                      <div class="row row--empty" *ngIf="filtered.length === 0">No results for "{{ query }}"</div>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>

        <!-- ── Bottom bar ── -->
        <footer class="bottom">
          <fvdr-btn label="Cancel" variant="secondary" size="m" (clicked)="cancel()" dataTrack="cancel" />
          <fvdr-btn label="Save" variant="primary" size="m" (clicked)="save()" dataTrack="save" />
        </footer>

        <button class="chat" aria-label="Chat" fvdrTooltip="Chat" tooltipPosition="left"><fvdr-icon name="chat-add" /></button>
      </div>
    </div>

    <fvdr-toast-host />
  `,
  styles: [`
    :host { display: block; }
    .page { display: flex; height: 100vh; background: var(--color-stone-0, #fff); overflow: hidden;
            font-family: var(--font-family, 'Open Sans', sans-serif); color: var(--color-text-primary); }
    .main { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; }

    /* Side navigation per mockup (same overrides as the MCP tools prototype) */
    fvdr-sidebar-nav ::ng-deep .nav-item { color: var(--color-stone-900, #40424B); }
    fvdr-sidebar-nav ::ng-deep .nav-item--open, fvdr-sidebar-nav ::ng-deep .nav-item--active { color: var(--color-text-primary); background: none; }
    fvdr-sidebar-nav ::ng-deep .nav-subitems { gap: 8px; margin-top: -16px; }
    fvdr-sidebar-nav ::ng-deep .account-logo { background: var(--primitive-teal-500) !important; }
    fvdr-tabs ::ng-deep .tab-item:disabled { opacity: 1; cursor: default; }

    .top-bar { height: 64px; flex-shrink: 0; display: flex; align-items: center; justify-content: space-between;
               padding: 0 24px; border-bottom: 1px solid var(--color-divider); }
    .crumbs { display: flex; align-items: center; gap: 8px; font-size: 16px; color: var(--color-text-secondary); }
    .crumbs strong { color: var(--color-text-primary); font-weight: 600; }
    .crumbs fvdr-icon { font-size: 12px; }
    .hdr-actions { display: flex; align-items: center; gap: 16px; }
    .ic-btn { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border: 0;
              background: transparent; border-radius: 4px; color: var(--color-stone-900); font-size: 20px; cursor: pointer; }
    .ic-btn:hover { background: var(--color-hover-bg); }
    .ic-btn--sm { width: 24px; height: 24px; font-size: 16px; }
    .avatar { width: 40px; height: 40px; border-radius: 50%; background: #E4E7FA; color: var(--color-stone-900);
              display: inline-flex; align-items: center; justify-content: center; font-size: 14px; }

    .content { flex: 1; overflow-y: auto; padding: 24px; }
    .group-title { display: flex; align-items: center; gap: 8px; height: 28px; margin-bottom: 16px; }
    .group-title h1 { margin: 0; font-size: 20px; font-weight: 600; line-height: 28px; }
    .group-title__icon { font-size: 20px; color: var(--primitive-indigo-400); }

    .body { display: flex; gap: 32px; align-items: flex-start; margin-top: 24px; flex-wrap: wrap; }

    /* Roles */
    .roles { width: 480px; max-width: 100%; display: flex; flex-direction: column; gap: 16px; flex-shrink: 0; }
    .role { display: flex; align-items: stretch; height: 120px; padding: 0; text-align: left; font: inherit; cursor: pointer;
            background: #fff; border: 1px solid var(--color-stone-400); border-radius: 4px; overflow: hidden; }
    .role:hover { border-color: var(--color-stone-500); }
    .role--sel, .role--sel:hover { border-color: var(--color-primary-500); }
    .role__left { width: 72px; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
                  background: var(--color-stone-200, #F7F7F7); font-size: 20px; }
    .role--sel .role__left { background: var(--color-primary-50, #EBF8EF); }
    .role__mid { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; padding: 24px 16px; }
    .role__head { display: flex; align-items: center; gap: 16px; }
    .role__title { font-size: 16px; font-weight: 600; line-height: 24px; }
    .role__chip { height: 24px; padding: 0 12px; border-radius: 4px; background: var(--color-stone-200, #F7F7F7);
                  display: inline-flex; align-items: center; font-size: 14px; }
    .role__body { font-size: 14px; line-height: 20px; color: var(--color-text-secondary); }
    .role__radio { align-self: center; width: 16px; height: 16px; margin-right: 24px; border-radius: 50%; flex-shrink: 0;
                   border: 1.5px solid var(--color-stone-500); box-sizing: border-box; position: relative; }
    .role__radio--on { border-color: var(--color-primary-500); }
    .role__radio--on::after { content: ''; position: absolute; inset: 2.5px; border-radius: 50%; background: var(--color-primary-500); }

    /* Features */
    .features { flex: 1; min-width: 480px; max-width: 600px; }
    .feat-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 24px; row-gap: 16px; align-items: start; }
    .feat__head { height: 48px; padding: 0 16px; display: flex; align-items: center; background: var(--color-stone-200, #F7F7F7);
                  font-size: 14px; font-weight: 600; border-radius: 4px; }
    .feat__head--row { justify-content: space-between; }
    .feat > .feat__head + .feat__cell { margin-top: 8px; }
    .feat__cell { height: 48px; padding: 0 16px; display: flex; align-items: center; justify-content: space-between; font-size: 14px; }
    .mark { font-size: 16px; }
    .mark--yes { color: var(--color-primary-500); }
    .mark--no { color: var(--color-error-600, #E54430); }
    .learn { color: var(--color-primary-500); text-decoration: none; font-weight: 400; }
    .learn:hover { color: var(--color-primary-600); }

    /* Integrations */
    .integ { margin-top: 24px; }
    .integ__hint { margin: 8px 0 8px; padding: 8px 16px 0; font-size: 14px; line-height: 20px; }
    .field-wrap { position: relative; padding: 0 16px; }
    .field { min-height: 40px; display: flex; align-items: center; gap: 8px; padding: 5px 16px; background: #fff; cursor: pointer;
             border: 1px solid var(--color-stone-400); border-radius: 4px; box-sizing: border-box; outline: none; }
    .field:hover { border-color: var(--color-stone-500); }
    .field:focus-visible, .field--open { border-color: var(--color-primary-500); }
    .field__chips { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .field__ph { font-size: 15px; color: var(--color-text-placeholder); }
    .field__clear { border: 0; background: transparent; cursor: pointer; padding: 0; width: 16px; height: 16px; font-size: 14px;
                    color: var(--color-stone-900); display: inline-flex; align-items: center; justify-content: center; align-self: flex-start; margin-top: 6px; }
    .field__chev { font-size: 16px; color: var(--color-stone-900); align-self: flex-start; margin-top: 6px; transition: transform .15s; }
    .field__chev--up { transform: rotate(180deg); }
    .chip { height: 28px; padding: 0 8px; gap: 8px; display: inline-flex; align-items: center; border-radius: 4px; font-size: 14px; line-height: 20px;
            background: var(--color-stone-300, #ECEEF9); white-space: nowrap; }
    .chip__logo { width: 16px; height: 16px; object-fit: contain; }
    .chip__x { border: 0; background: transparent; padding: 0; width: 16px; height: 16px; cursor: pointer; display: inline-flex;
               align-items: center; justify-content: center; font-size: 16px; color: var(--color-text-secondary, #5F616A); }

    .panel { position: absolute; left: 16px; right: 16px; bottom: calc(100% + 4px); z-index: 30; background: #fff; border-radius: 4px;
             box-shadow: 0 2px 6px rgba(0,0,0,.1); max-height: 392px; display: flex; flex-direction: column; }
    .panel__search { padding: 16px; background: var(--color-bg-subtle, #FBFBFB); border-bottom: 1px solid var(--color-divider); border-radius: 4px 4px 0 0; flex-shrink: 0; }
    .panel__list { overflow-y: auto; }
    .row { height: 40px; display: flex; align-items: center; gap: 12px; padding: 0 32px; font-size: 14px; cursor: pointer; }
    .row--all { padding: 0 16px; gap: 16px; }
    .row:hover { background: var(--color-hover-bg); }
    .row--sel, .row--sel:hover { background: var(--chip-bg-green); }
    .row--empty { cursor: default; color: var(--color-text-secondary); padding: 0 16px; }
    .cb { pointer-events: none; }
    .row__name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .logo { width: 24px; height: 24px; box-sizing: border-box; border: 1px solid var(--color-divider); border-radius: 4px; background: #fff;
            display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .logo img { width: 16px; height: 16px; object-fit: contain; }
    .logo--bare { border: 0; }
    .logo--bare img { width: 24px; height: 24px; }

    .bottom { flex-shrink: 0; height: 72px; display: flex; align-items: center; gap: 16px; padding: 0 24px; border-top: 1px solid var(--color-divider); background: #fff; }
    .chat { position: absolute; right: 24px; bottom: 24px; width: 48px; height: 48px; border-radius: 50%; border: 0; cursor: pointer;
            background: var(--color-primary-500); color: #fff; font-size: 20px; display: inline-flex; align-items: center; justify-content: center;
            box-shadow: 0 2px 8px rgba(0,0,0,.2); }
    .chat:hover { background: var(--color-primary-600); }
  `],
})
export class GroupFeaturePermissionsV2Component implements OnInit, OnDestroy {
  private tracker = inject(TrackerService);
  private toast = inject(ToastService);
  private host = inject(ElementRef<HTMLElement>);

  sidebarCollapsed = false;

  tabs: TabItem[] = [
    { id: 'feature', label: 'Feature permission' },
    { id: 'document', label: 'Document permission', disabled: true },
    { id: 'security', label: 'Security', disabled: true },
  ];
  activeTab = 'feature';

  navItems: SidebarNavItem[] = [
    { id: 'documents', label: 'Documents', icon: 'documents', iconActive: 'documents-active' },
    { id: 'participants', label: 'Participants', icon: 'nav-participants', iconActive: 'nav-participants-active', active: true },
    { id: 'permissions', label: 'Permissions', icon: 'nav-permissions', iconActive: 'nav-permissions-active' },
    { id: 'reports', label: 'Reports', icon: 'nav-reports', iconActive: 'nav-reports-active',
      children: [{ id: 'overview', label: 'Overview' }, { id: 'activity', label: 'Activity log' }] },
    { id: 'settings', label: 'Settings', icon: 'nav-settings', iconActive: 'nav-settings-active',
      children: [{ id: 'project', label: 'Project' }, { id: 'connections', label: 'Connections' }, { id: 'personal', label: 'Personal' }] },
    { id: 'recycle', label: 'Recycle bin', icon: 'recycle-bin', iconActive: 'recycle-bin-active' },
  ];

  roles: Role[] = [
    { id: 'admin', title: 'Administrator', chip: 'Full management', icon: 'participants-admin', color: '#EB5DB0',
      body: 'All documents, participants, permissions, reports, and project settings' },
    { id: 'user', title: 'User', chip: 'Limited access', icon: 'participants', color: '#6D81DC',
      body: 'Permitted documents and optional rights to view users and activity of their group' },
    { id: 'custom', title: 'Custom', chip: 'Limited management', icon: 'participants-custom', color: '#D1B200',
      body: 'Permitted documents and optional rights to view and manage selected groups' },
  ];
  role: Role['id'] = 'user';

  sections: { title: string; col: number; row: number; items: Feature[] }[] = [
    { title: 'Project management', col: 1, row: 1, items: [
      { id: 'settings', label: 'Project settings and archiving', state: 'yes' },
      { id: 'recycle', label: 'Recycle bin', state: 'yes' },
      { id: 'qa', label: 'Q&A setup', state: 'yes' },
      { id: 'ddc', label: 'Due diligence checklist', state: 'toggle', on: false },
    ] },
    { title: 'Documents', col: 2, row: 1, items: [
      { id: 'docs', label: 'View and manage all documents', state: 'yes' },
      { id: 'perms', label: 'View and manage permissions', state: 'yes' },
      { id: 'ai', label: 'AI search', state: 'no' },
    ] },
    { title: 'Participants', col: 1, row: 2, items: [
      { id: 'users', label: 'View users of own group', state: 'toggle', on: false },
    ] },
    { title: 'Reports', col: 2, row: 2, items: [
      { id: 'own', label: 'View own activity', state: 'yes' },
      { id: 'group', label: 'View activity of own group', state: 'toggle', on: false },
    ] },
  ];

  readonly integrations: Integration[] = [
    { id: 'emma', name: 'Emma', logo: A + 'emma.svg', chipLogo: A + 'emma.svg' },
    { id: 'jurimesh', name: 'Jurimesh', logo: A + 'jurimesh.svg', chipLogo: A + 'jurimesh.svg' },
    { id: 'prudentia', name: 'Prudentia sciences', logo: A + 'prudentia.png', chipLogo: A + 'prudentia.png' },
    { id: 'copilot', name: 'Microsoft Copilot', logo: A + 'copilot.svg', chipLogo: A + 'copilot-chip.svg', framed: true },
    { id: 'claude', name: 'Claude', logo: A + 'claude.png', chipLogo: A + 'claude.png' },
    { id: 'chatgpt', name: 'ChatGPT', logo: A + 'chatgpt.png', chipLogo: A + 'chatgpt.png' },
    { id: 'rogo', name: 'Rogo', logo: A + 'rogo.png', chipLogo: A + 'rogo.png' },
  ];

  selected: string[] = [];
  saved: string[] = [];
  open = false;
  query = '';

  /** chips keep the order in which integrations were picked (as in the mockup) */
  get selectedItems(): Integration[] {
    return this.selected.map(id => this.integrations.find(i => i.id === id)).filter((i): i is Integration => !!i);
  }
  get filtered(): Integration[] {
    const q = this.query.trim().toLowerCase();
    return q ? this.integrations.filter(i => i.name.toLowerCase().includes(q)) : this.integrations;
  }
  get allSelected(): boolean { return this.selected.length === this.integrations.length; }
  get someSelected(): boolean { return this.selected.length > 0; }

  isSel(i: Integration): boolean { return this.selected.includes(i.id); }
  toggle(): void { this.open = !this.open; if (!this.open) this.query = ''; }
  toggleItem(i: Integration): void {
    this.selected = this.isSel(i) ? this.selected.filter(x => x !== i.id) : [...this.selected, i.id];
  }
  toggleAll(): void { this.selected = this.allSelected ? [] : this.integrations.map(i => i.id); }
  remove(i: Integration, e: Event): void { e.stopPropagation(); this.selected = this.selected.filter(x => x !== i.id); }
  clearAll(e: Event): void { e.stopPropagation(); this.selected = []; }

  cancel(): void { this.selected = [...this.saved]; this.open = false; this.query = ''; }
  save(): void {
    this.saved = [...this.selected];
    this.open = false;
    this.toast.show({ variant: 'success', message: 'Group settings saved', duration: 3000 });
    this.tracker.trackTask('group-feature-permissions-v2', 'task_complete');
  }

  onNavItem(item: SidebarNavItem): void { if (item.children) item.open = !item.open; }

  /** click anywhere outside the integrations select closes the list */
  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    if (!this.open) return;
    const t = e.target as HTMLElement;
    if (!t.closest('.integ')) { this.open = false; this.query = ''; }
  }

  ngOnInit(): void { this.tracker.trackPageView('group-feature-permissions-v2'); }
  ngOnDestroy(): void { this.tracker.destroyListeners(); }
}
