import { Component, OnInit, OnDestroy, AfterViewInit, ElementRef, ViewChild, NgZone, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TrackerService } from '../../services/tracker.service';
import {
  DS_COMPONENTS, SidebarNavItem, TabItem, MultiselectOption, ToastService,
} from '../../shared/ds';

type ToolStatus = 'allow' | 'blocked';
type BulkState = 'allowed' | 'blocked' | 'mixed';

interface Tool {
  id: string;
  name: string;
  /** Technical MCP tool names (one UI tool can cover several) */
  codes?: string[];
  hint?: string;
  status: ToolStatus;
  /** Tool is switched off at corporate-account level */
  disabledInCA?: boolean;
  /** Get document content: user groups it is enabled for (via View permissions) */
  groups?: string[];
}

interface Module {
  id: 'read' | 'write';
  title: string;
  open: boolean;
  menuOpen: boolean;
  tools: Tool[];
}

const READ_TOOLS = [
  'Search documents', 'Get list of documents', 'Summarize document', 'Download documents',
  'Export document index', 'Get labels and attributes', 'View recycle bin', 'Get participants',
  'Get groups', 'Get current user', 'Get document permissions', 'Get group permissions',
  'Get Q&A threads', 'Search Q&A threads', 'Get Q&A settings', 'Get activity logs',
  'Export activity logs', 'Get permissions report', 'Get projects', 'Get project details',
  'Get terms of use', 'Get link templates',
];

const WRITE_TOOLS = [
  'Upload documents', 'Create folders', 'Copy documents', 'Rename or move documents',
  'Delete documents', 'Restore documents', 'Delete permanently', 'Add participants',
  'Update participant', 'Remove participants', 'Create group', 'Edit groups', 'Delete groups',
  'Ask question', 'Answer question', 'Assign experts', 'Create project', 'Close project',
  'Cancel project closure',
];

const TOOL_CODES: Record<string, string[]> = {
  'Search documents': [
    'search_documents'
  ],
  'Get list of documents': [
    'get_folder_documents'
  ],
  'Summarize document': [
    'get_document_summary'
  ],
  'Download documents': [
    'download_file'
  ],
  'Export document index': [
    'export_document_index'
  ],
  'Get labels and attributes': [
    'get_label_groups',
    'get_attributes'
  ],
  'View recycle bin': [
    'get_recycle_bin_documents'
  ],
  'Get participants': [
    'get_users',
    'get_user_details'
  ],
  'Get groups': [
    'get_groups',
    'get_group_details'
  ],
  'Get current user': [
    'get_current_user'
  ],
  'Get document permissions': [
    'get_permissions_by_document'
  ],
  'Get group permissions': [
    'get_permissions_by_folder_and_group'
  ],
  'Get Q&A threads': [
    'get_qna_threads',
    'get_qna_thread_details'
  ],
  'Search Q&A threads': [
    'search_qna_threads'
  ],
  'Get Q&A settings': [
    'get_qna_configuration'
  ],
  'Get activity logs': [
    'get_activity_logs',
    'get_report_actions'
  ],
  'Export activity logs': [
    'export_activity_logs'
  ],
  'Get permissions report': [
    'get_permissions_report'
  ],
  'Get projects': [
    'get_projects'
  ],
  'Get project details': [
    'get_project_details_by_id'
  ],
  'Get terms of use': [
    'get_terms_of_use'
  ],
  'Get link templates': [
    'get_link_templates'
  ],
  'Upload documents': [
    'upload_file'
  ],
  'Create folders': [
    'create_folders'
  ],
  'Copy documents': [
    'copy_documents'
  ],
  'Rename or move documents': [
    'rename_documents',
    'rename_file',
    'rename_folder',
    'move_documents'
  ],
  'Delete documents': [
    'delete_documents'
  ],
  'Restore documents': [
    'restore_documents_from_recycle_bin'
  ],
  'Delete permanently': [
    'delete_documents_from_recycle_bin'
  ],
  'Add participants': [
    'add_users_to_project'
  ],
  'Update participant': [
    'update_user'
  ],
  'Remove participants': [
    'delete_users'
  ],
  'Create group': [
    'create_group'
  ],
  'Edit groups': [
    'update_group',
    'patch_group'
  ],
  'Delete groups': [
    'delete_groups'
  ],
  'Ask question': [
    'ask_question'
  ],
  'Answer question': [
    'answer_question'
  ],
  'Assign experts': [
    'assign_experts'
  ],
  'Create project': [
    'create_project'
  ],
  'Close project': [
    'close_project'
  ],
  'Cancel project closure': [
    'cancel_closure_schedule'
  ]
};

const GROUP_ICON = '#6D81DC';
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

type FlowId = 'project' | 'ca' | 'template';
interface FlowDef { crumbs: string[]; mobileTitle: string; tabs: TabItem[]; banner?: string; }

const tabList = (...labels: string[]): TabItem[] => [
  ...labels.map(label => ({ id: slug(label), label, disabled: true })),
  { id: 'mcp', label: 'MCP tools' },
];

const FLOWS: Record<FlowId, FlowDef> = {
  project: {
    crumbs: ['Settings', 'Integrations & AI', 'MCP tools'],
    mobileTitle: 'Integrations & AI',
    tabs: [
      { id: 'integrations', label: 'Integrations', disabled: true },
      { id: 'mcp', label: 'MCP tools' },
      { id: 'ai', label: 'AI features', disabled: true },
    ],
  },
  ca: {
    crumbs: ['Settings', 'MCP tools'],
    mobileTitle: 'Settings',
    tabs: tabList('Security', 'Integrations'),
    banner: 'These settings apply to all projects. Tools blocked here can’t be used in any project.',
  },
  template: {
    crumbs: ['Projects', 'Template', 'MCP tools'],
    mobileTitle: 'Template',
    tabs: tabList('General', 'Branding', 'Labels', 'Terms of use', 'Watermarks', 'Participants', 'Security', 'AI tools', 'Integrations'),
    banner: 'This applies to new projects only and doesn’t affect the ones created before the settings update.',
  },
};

const accountNav = (active: string): SidebarNavItem[] => ([
  ['overview', 'Overview', 'nav-overview'],
  ['projects', 'Projects', 'nav-projects'],
  ['participants', 'Participants', 'nav-participants'],
  ['reports', 'Reports', 'nav-reports'],
  ['billing', 'Billing', 'nav-billing'],
  ['settings', 'Settings', 'nav-settings'],
] as const).map(([id, label, icon]) => ({ id, label, icon, iconActive: `${icon}-active` as const, active: id === active }));

/** Tools blocked by default in the account-level mockups */
const ACCOUNT_BLOCKED = ['Delete documents', 'Delete permanently', 'Remove participants', 'Delete groups', 'Close project'];

/** Corporate account and template have no project groups, so "Get document content" is a plain tool */
const accountModules = (): Module[] => {
  const tool = (name: string): Tool => ({
    id: slug(name), name, codes: TOOL_CODES[name]?.slice(0, 1),
    status: ACCOUNT_BLOCKED.includes(name) ? 'blocked' : 'allow',
  });
  const docTool: Tool = {
    id: 'get-document-content', name: 'Get document content', codes: ['read_file_content'],
    hint: 'Available to users with download permission by default', status: 'allow',
  };
  return [
    { id: 'read', title: 'Read-only', open: false, menuOpen: false, tools: [docTool, ...READ_TOOLS.map(tool)] },
    { id: 'write', title: 'Write and delete', open: false, menuOpen: false, tools: WRITE_TOOLS.map(tool) },
  ];
};

@Component({
  selector: 'fvdr-mcp-tools-v0',
  standalone: true,
  imports: [CommonModule, FormsModule, ...DS_COMPONENTS],
  template: `
    <!-- Bulk status control (module header on desktop, page toolbar on mobile) -->
    <ng-template #bulkTpl let-m>
      <div class="bulk" (click)="$event.stopPropagation()">
        <button class="bulk-btn" [class.bulk-btn--open]="m.menuOpen"
                (click)="toggleMenu(m)" [attr.data-track]="'bulk-' + m.id"
                [fvdrTooltip]="bulkLabel(m)" [tooltipDisabled]="!compact || mobile || m.menuOpen" tooltipPosition="top"
                [attr.aria-label]="bulkLabel(m)">
          <fvdr-icon [name]="bulkIcon(m)" />
          <span class="btn-text">{{ bulkLabel(m) }}</span>
          <fvdr-icon [name]="m.menuOpen ? 'chevron-up' : 'chevron-down'" />
        </button>
        <div class="bulk-menu" *ngIf="m.menuOpen">
          <button class="bulk-opt" [class.bulk-opt--sel]="bulkState(m) === 'allowed'"
                  (click)="applyBulk(m, 'allow')" data-track="bulk-all-allowed">
            <fvdr-icon name="finished" /> All allowed
          </button>
          <button class="bulk-opt" [class.bulk-opt--sel]="bulkState(m) === 'blocked'"
                  (click)="applyBulk(m, 'blocked')" data-track="bulk-blocked">
            <fvdr-icon name="forbid" /> All blocked
          </button>
          <button class="bulk-opt bulk-opt--mixed bulk-opt--sel" *ngIf="bulkState(m) === 'mixed'" disabled>
            <fvdr-icon name="more" /> {{ bulkLabel(m) }}
          </button>
        </div>
      </div>
    </ng-template>

    <div class="page" [class.page--compact]="compact" [class.page--mobile]="mobile" [class.page--cat]="mobile && !!activeMod" (click)="closeMenus()">

      <!-- ── Sidebar ── -->
      <fvdr-sidebar-nav
        [variant]="isProject ? 'vdr' : 'ca'"
        [accountName]="isProject ? 'Project Alpha' : 'Acme account'"
        accountMark="PA"
        [items]="navItems"
        [(collapsed)]="sidebarCollapsed"
        (itemClick)="onNavItem($event)"
      />

      <div class="main">

        <!-- ── Header ── -->
        <header class="top-bar" *ngIf="!(mobile && activeMod)">
          <strong class="m-top-title" *ngIf="mobile">{{ flowDef.mobileTitle }}</strong>
          <nav class="crumbs" *ngIf="!mobile">
            <ng-container *ngFor="let c of flowDef.crumbs; let last = last">
              <span *ngIf="!last">{{ c }}</span><fvdr-icon name="chevron-right" *ngIf="!last" />
              <strong *ngIf="last">{{ c }}</strong>
            </ng-container>
          </nav>
          <div class="hdr-actions" *ngIf="!mobile">
            <button class="ic-btn" fvdrTooltip="Help" tooltipPosition="bottom" aria-label="Help"><fvdr-icon name="help" /></button>
            <span class="avatar">TN</span>
          </div>
        </header>

        <div class="content">
          <div class="tabs-wrap" *ngIf="!mobile"><fvdr-tabs [tabs]="tabs" [activeId]="'mcp'" /></div>
          <fvdr-dropdown *ngIf="mobile && !activeMod" class="m-section" size="l" [options]="sectionOptions" value="mcp" />

          <!-- Account-level flows: scope banner -->
          <div class="scope-banner" *ngIf="flowDef.banner && !activeMod">
            <fvdr-icon name="toast-info" />
            <span>{{ flowDef.banner }} <a class="learn-link" href="#" (click)="$event.preventDefault()" data-track="learn-more">Learn more</a></span>
          </div>

          <!-- Search (v0: sits where "How it works" used to be) -->
          <div class="search-row" *ngIf="!mobile">
            <fvdr-search placeholder="Search" [(ngModel)]="query" data-track="search" />
            <a class="learn-link" *ngIf="isProject" href="#" (click)="$event.preventDefault()" data-track="learn-more">Learn more <fvdr-icon name="link" /></a>
          </div>

          <!-- ── Mobile: main page = one card per tool category + help link ── -->
          <div class="m-main" *ngIf="mobile && !activeMod">
            <button class="m-card" *ngFor="let m of modules" (click)="openModule(m); $event.stopPropagation()" [attr.data-track]="'open-' + m.id">
              <span class="m-card-text">
                <span class="m-card-title">{{ m.title }}</span>
                <span class="m-card-sub">{{ bulkLabel(m) }}</span>
              </span>
              <fvdr-icon name="chevron-right" />
            </button>
            <a class="learn-link m-learn" *ngIf="isProject" href="#" (click)="$event.preventDefault()" data-track="learn-more">Learn more <fvdr-icon name="link" /></a>
          </div>

          <!-- ── Mobile: category page header (back + title + search) ── -->
          <div class="m-cat-head" *ngIf="mobile && activeMod">
            <div class="m-cat-top">
              <button class="m-back" (click)="closeModule(); $event.stopPropagation()" fvdrTooltip="Back" tooltipPosition="bottom"
                      aria-label="Back to MCP tools" data-track="back">
                <fvdr-icon name="arrow-right" class="flip" />
              </button>
              <strong>{{ activeMod.title }}</strong>
            </div>
            <fvdr-search size="l" placeholder="Search" [(ngModel)]="query" data-track="search" />
          </div>
          <div class="m-bulk" *ngIf="mobile && activeMod">
            <ng-container *ngTemplateOutlet="bulkTpl; context: { $implicit: activeMod }" />
          </div>

          <!-- ── Table ── -->
          <div class="table" #tableEl [class.table--hidden]="mobile && !activeMod">
            <div class="thead">
              <button class="exp-btn" *ngIf="!mobile" (click)="toggleAll(); $event.stopPropagation()"
                      [fvdrTooltip]="anyOpen ? 'Collapse all' : 'Expand all'" tooltipPosition="right"
                      data-track="toggle-all">
                <fvdr-icon name="angles" [class.rot]="anyOpen" />
              </button>
              <span class="th-tools">Tools</span>
              <span class="th-status">Status</span>
            </div>

            <ng-container *ngFor="let m of shownModules">
              <!-- Module header row (desktop) -->
              <div class="group-row" *ngIf="!mobile">
                <button class="exp-btn" (click)="m.open = !m.open; $event.stopPropagation()"
                        [attr.data-track]="'toggle-' + m.id">
                  <fvdr-icon [name]="m.open ? 'chevron-down' : 'chevron-right'" />
                </button>
                <span class="group-name">{{ m.title }}</span>
                <ng-container *ngTemplateOutlet="bulkTpl; context: { $implicit: m }" />
              </div>

              <!-- Tool rows -->
              <ng-container *ngIf="mobile || m.open">
                <div class="tool-row" [class.tool-row--alt]="odd" [class.tool-row--groups]="showGroups(t)" *ngFor="let t of visible(m); let odd = odd">
                  <div class="tool-name">
                    <span class="tool-title">{{ t.name }}</span>
                    <code class="tool-code" *ngFor="let c of t.codes">{{ c }}</code>
                    <span class="tool-hint" *ngIf="t.hint">{{ t.hint }}</span>
                    <span class="tool-hint" *ngIf="mobile && t.disabledInCA">Disabled at the corporate account level</span>
                  </div>

                  <!-- Get document content: groups enabled via View permissions -->
                  <div class="tool-groups" *ngIf="!t.disabledInCA && t.groups !== undefined" (click)="$event.stopPropagation()">
                    <ng-container *ngIf="t.groups.length === 0">
                      <span class="groups-label">Enabled for groups with view permission</span>
                      <button class="link-btn" (click)="openGroups(t)" data-track="add-group">
                        <fvdr-icon name="plus" /> Add groups
                      </button>
                    </ng-container>
                    <ng-container *ngIf="t.groups.length > 0">
                      <span class="groups-label">Enabled for groups with view permission</span>
                      <span class="groups-actions">
                      <span class="pop-host" (mouseenter)="showPopover(t)" (mouseleave)="hidePopover()">
                        <button class="link-btn link-btn--plain" (click)="openGroups(t)" (focus)="showPopover(t)" (blur)="hidePopover()" data-track="groups-count">
                          {{ t.groups.length }} of {{ groupOptions.length }} groups
                        </button>
                        <div class="popover" *ngIf="popoverFor === t" role="tooltip">
                          <div class="pop-title">Groups</div>
                          <div class="pop-scroll">
                            <div class="pop-item" *ngFor="let g of selectedOf(t)">
                              <fvdr-icon name="participants" [style.color]="GROUP_ICON" />{{ g.label }}
                            </div>
                          </div>
                        </div>
                      </span>
                      <button class="icon-btn" (click)="openGroups(t)" fvdrTooltip="Edit groups" tooltipPosition="top"
                              aria-label="Edit groups" data-track="edit-groups">
                        <fvdr-icon name="edit" />
                      </button>
                      </span>
                    </ng-container>
                  </div>

                  <div class="seg" [class.seg--ca]="t.disabledInCA" (click)="$event.stopPropagation()"
                       [fvdrTooltip]="t.disabledInCA ? 'Tool disabled in CA' : ''" tooltipPosition="top">
                    <button class="seg-btn seg-btn--allow" [class.on]="t.status === 'allow'"
                            [disabled]="t.disabledInCA" (click)="setStatus(t, 'allow')"
                            [attr.data-track]="'allow-' + t.id" aria-label="Allowed"
                            fvdrTooltip="Allowed" [tooltipDisabled]="!compact" tooltipPosition="top">
                      <fvdr-icon name="finished" /> <span class="btn-text">Allowed</span>
                    </button>
                    <button class="seg-btn seg-btn--block" [class.on]="t.status === 'blocked'"
                            [disabled]="t.disabledInCA" (click)="setStatus(t, 'blocked')"
                            [attr.data-track]="'block-' + t.id" aria-label="Blocked"
                            fvdrTooltip="Blocked" [tooltipDisabled]="!compact" tooltipPosition="top">
                      <fvdr-icon name="forbid" /> <span class="btn-text">Blocked</span>
                    </button>
                  </div>
                </div>
              </ng-container>
            </ng-container>

            <div class="empty" *ngIf="query && noResults">No tools match "{{ query }}"</div>
          </div>
        </div>
      </div>

      <!-- Prototype controls: flow switcher + scenarios -->
      <div class="proto-panel" (click)="$event.stopPropagation()">
        <span class="proto-title">Prototype · flow</span>
        <fvdr-segment [items]="flowItems" [activeId]="flow" (activeIdChange)="setFlow($event)" />
        <label *ngIf="isProject"><input type="checkbox" [checked]="docTool.disabledInCA" (change)="toggleCA()" data-track="scenario-ca" />
          “Get document content” disabled in CA</label>
      </div>
    </div>

    <!-- ── Modal: Add / Edit groups ── -->
    <div class="overlay" *ngIf="groupsTool && !mobile" (click)="onOverlayClick($event)">
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-head">
          <span>{{ groupsTool.groups?.length ? 'Edit groups' : 'Add groups' }}</span>
          <button class="ic-btn" (click)="closeGroups()" aria-label="Close" data-track="modal-close"><fvdr-icon name="close" /></button>
        </div>
        <p class="modal-text">
          Users in selected groups with view permission can read document content through connected MCP integrations.
        </p>
        <fvdr-multiselect label="Groups" placeholder="Select" searchPlaceholder="Search"
                          [options]="groupOptions" [(values)]="draftGroups" [maxChips]="3" />
        <div class="modal-foot">
          <fvdr-btn label="Cancel" variant="secondary" size="m" (clicked)="closeGroups()" />
          <fvdr-btn label="Save" variant="primary" size="m"
                    dataTrack="confirm-groups" (clicked)="confirmGroups()" />
        </div>
      </div>
    </div>

    <!-- ── Mobile: full-screen group picker ── -->
    <div class="picker" *ngIf="groupsTool && mobile" role="dialog" aria-modal="true">
      <div class="picker-head">
        <fvdr-checkbox [checked]="draftGroups.length === groupDefs.length"
                       [indeterminate]="draftGroups.length > 0 && draftGroups.length < groupDefs.length"
                       (checkedChange)="toggleAllGroups()" />
        <strong class="picker-title">Selected: {{ draftGroups.length }}</strong>
        <button class="ic-btn" (click)="closeGroups()" fvdrTooltip="Close" tooltipPosition="bottom" aria-label="Close" data-track="modal-close">
          <fvdr-icon name="close" />
        </button>
      </div>
      <div class="picker-search"><fvdr-search size="l" placeholder="Search" [(ngModel)]="groupQuery" /></div>
      <p class="picker-text">Users in selected groups with view permission can read document content through connected MCP integrations.</p>
      <div class="picker-list">
        <div class="picker-row" *ngFor="let g of filteredGroups" [class.picker-row--on]="isPicked(g.value)"
             (click)="togglePick(g.value)" [attr.data-track]="'pick-' + g.value">
          <fvdr-checkbox [checked]="isPicked(g.value)" />
          <fvdr-icon name="participants" [style.color]="GROUP_ICON" />
          <span>{{ g.label }}</span>
        </div>
        <div class="empty" *ngIf="!filteredGroups.length">No groups match "{{ groupQuery }}"</div>
      </div>
      <div class="picker-foot">
        <fvdr-btn class="picker-btn" label="Save" variant="primary" size="l" [disabled]="!canSaveGroups"
                  dataTrack="confirm-groups" (clicked)="confirmGroups()" />
        <fvdr-btn class="picker-btn" label="Cancel" variant="secondary" size="l" (clicked)="closeGroups()" />
      </div>
    </div>

    <fvdr-toast-host />
  `,
  styles: [`
    :host { display: block; }
    .page { display: flex; height: 100vh; background: var(--color-stone-0, #fff); overflow: hidden;
            font-family: var(--font-family, 'Open Sans', sans-serif); color: var(--color-text-primary); }
    .main { flex: 1; min-width: 0; display: flex; flex-direction: column; }

    .top-bar { height: 64px; flex-shrink: 0; display: flex; align-items: center; justify-content: space-between;
               padding: 0 24px; border-bottom: 1px solid var(--color-divider); }
    .crumbs { display: flex; align-items: center; gap: 8px; font-size: 16px; color: var(--color-text-secondary); }
    .crumbs strong { color: var(--color-text-primary); font-weight: 600; }
    .crumbs fvdr-icon { font-size: 12px; }
    .hdr-actions { display: flex; align-items: center; gap: 16px; }
    .ic-btn { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px;
              border: 0; background: transparent; border-radius: 4px; color: var(--color-stone-900); font-size: 20px; cursor: pointer; }
    .ic-btn:hover { background: var(--color-hover-bg); }
    .avatar { width: 40px; height: 40px; border-radius: 50%; background: #E4E7FA; color: var(--color-stone-900);
              display: inline-flex; align-items: center; justify-content: center; font-size: 14px; }

    .content { flex: 1; overflow-y: auto; padding: 24px; }
    .search-row { display: flex; justify-content: space-between; align-items: center; gap: 24px; margin: 24px 0 16px; }
    .learn-link { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; color: var(--color-primary-500); text-decoration: none; white-space: nowrap; }
    .learn-link:hover { color: var(--color-primary-600); }
    .learn-link fvdr-icon { font-size: 14px; }
    .search-row fvdr-search { width: 304px; }

    .table { width: 100%; }
    .thead, .group-row, .tool-row { display: flex; align-items: center; gap: 12px; padding: 0 16px 0 12px; }
    .thead { height: 48px; background: var(--color-stone-200, #F7F7F7); border-radius: 4px; font-size: 14px; font-weight: 600; }
    .th-tools { flex: 1; }
    .page { --status-w: 176px; }
    .page--compact { --status-w: 88px; }
    .th-status { width: var(--status-w); }
    .exp-btn { width: 24px; height: 24px; border: 0; background: transparent; cursor: pointer; border-radius: 4px;
               color: var(--color-stone-900); display: inline-flex; align-items: center; justify-content: center; font-size: 14px; }
    .exp-btn:hover { background: var(--color-hover-bg); }

    .group-row { height: 64px; background: var(--color-bg-subtle, #FBFBFB); }
    .rot { display: inline-flex; transform: rotate(180deg); }
    .group-name { font-weight: 600; font-size: 14px; line-height: 20px; }
    /* Side navigation per mockup: open "Settings" is just bold (no green fill), active sub-item is bold dark,
       sub-items sit 8px below their parent and 8px apart, project mark is teal */
    fvdr-sidebar-nav ::ng-deep .nav-item { color: var(--color-stone-900, #40424B); }
    fvdr-sidebar-nav ::ng-deep .nav-item--open { color: var(--color-text-primary); }
    fvdr-sidebar-nav ::ng-deep .nav-item--active { background: none; }
    fvdr-sidebar-nav ::ng-deep .nav-subitems { gap: 8px; margin-top: -16px; }
    fvdr-sidebar-nav ::ng-deep .nav-subitem--active { color: var(--color-text-primary); }
    fvdr-sidebar-nav ::ng-deep .account-logo { background: var(--primitive-teal-500) !important; }
    /* other tabs are not part of this prototype: not clickable, but keep the normal look */
    fvdr-tabs ::ng-deep .tab-item:disabled { opacity: 1; cursor: default; }

    .bulk { position: relative; margin-left: auto; width: var(--status-w); }
    .bulk-btn { width: 100%; height: 32px; padding: 0 12px; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; text-align: left;
                border: 1px solid var(--color-stone-500); background: #fff; border-radius: 4px; font: inherit; font-size: 14px; }
    .bulk-btn--open { background: var(--color-stone-300, #ECEEF9); }
    .bulk-btn fvdr-icon { font-size: 14px; }
    .bulk-btn fvdr-icon { flex-shrink: 0; }
    .bulk-btn .btn-text { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bulk-menu { position: absolute; top: 36px; left: 0; z-index: 20; width: 172px; padding: 4px 0; background: #fff;
                 border-radius: 4px; box-shadow: 0 4px 16px rgba(31,33,41,.16); }
    .bulk-opt { width: 100%; height: 32px; padding: 0 12px; display: flex; align-items: center; gap: 8px; border: 0;
                background: #fff; font: inherit; font-size: 14px; cursor: pointer; text-align: left; }
    .bulk-opt:hover:not(:disabled) { background: var(--color-hover-bg); }
    .bulk-opt--sel { background: var(--color-primary-50, #EBF8EF); }
    .bulk-opt:disabled { cursor: default; color: var(--color-text-primary); }
    .bulk-opt--sel fvdr-icon { color: var(--color-primary-500); }

    .tool-row { height: 64px; padding-left: 48px; }
    .tool-row--alt { background: var(--color-bg-subtle, #FBFBFB); }
    .tool-name { flex: 0 0 auto; display: flex; flex-wrap: wrap; align-items: center; column-gap: 8px; max-width: 420px; }
    .tool-title { font-size: 14px; }
    .tool-code { display: inline-flex; align-items: center; justify-content: center; min-width: 16px; padding: 0 4px; border-radius: 4px; background: var(--color-stone-300, #ECEEF9);
                 font-family: inherit; font-size: 12px; font-weight: 600; line-height: 16px; color: var(--color-text-secondary, #5F616A); white-space: nowrap; }
    .tool-hint { flex-basis: 100%; font-size: 12px; color: var(--color-text-secondary); }

    .tool-groups { flex: 1; display: flex; align-items: center; gap: 8px; font-size: 14px; flex-wrap: nowrap; white-space: nowrap; min-width: 0; }
    .groups-label { color: var(--color-text-primary); }
    .link-btn { display: inline-flex; align-items: center; gap: 6px; border: 0; background: transparent; cursor: pointer;
                color: var(--color-primary-500); font: inherit; font-size: 14px; }
    .link-btn:hover { color: var(--color-primary-600); }
    .groups-actions { display: inline-flex; align-items: center; gap: 8px; }
    .pop-host { position: relative; display: inline-flex; }
    .link-btn--plain { padding: 0; }
    .popover { position: absolute; top: 100%; left: 0; z-index: 40; margin-top: 8px; width: 300px; background: #fff;
               border: 1px solid var(--color-divider); border-radius: 4px; box-shadow: 0 2px 12px rgba(0,0,0,.1); padding-bottom: 8px; white-space: normal; }
    .pop-title { padding: 16px 16px 8px; font-size: 14px; font-weight: 600; line-height: 20px; }
    .pop-scroll { max-height: 400px; overflow-y: auto; }
    .pop-sub, .pop-item { min-height: 40px; padding: 8px 16px; display: flex; align-items: center; gap: 8px; font-size: 14px; line-height: 20px; }
    .pop-item fvdr-icon { font-size: 16px; flex-shrink: 0; }
    .icon-btn { width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 4px; background: transparent; color: var(--color-text-secondary, #5F616A); font-size: 16px; cursor: pointer; }
    .icon-btn:hover { background: var(--color-hover-bg); }
    .tool-row .seg { margin-left: auto; }
    .tool-groups ~ .seg { margin-left: 0; }

    .seg { width: var(--status-w); display: inline-flex; flex-shrink: 0; }
    .seg-btn { height: 32px; padding: 0 12px; display: inline-flex; align-items: center; gap: 6px; font: inherit; font-size: 14px;
               border: 1px solid var(--color-stone-400); background: #fff; color: var(--color-text-primary); cursor: pointer; }
    .seg-btn:first-child { border-radius: 4px 0 0 4px; }
    .seg-btn:last-child { border-radius: 0 4px 4px 0; border-left: 0; }
    .seg-btn fvdr-icon { font-size: 14px; }
    .seg-btn.on { background: var(--color-primary-50, #EBF8EF); border-color: var(--color-primary-500); position: relative; z-index: 1; }
    .seg-btn.on fvdr-icon { color: var(--color-primary-500); }
    .seg-btn:last-child.on { border-left: 1px solid var(--color-primary-500); margin-left: -1px; }
    .seg-btn--block.on { background: var(--chip-bg-danger, #fff0ee); border-color: var(--color-danger); }
    .seg-btn--block.on fvdr-icon { color: var(--color-danger); }
    .seg-btn--block:last-child.on { border-left: 1px solid var(--color-danger); }
    .seg-btn:disabled { color: var(--color-text-disabled); cursor: not-allowed; background: #fff; border-color: var(--color-stone-400); }
    .seg-btn:disabled.on { background: var(--color-primary-50, #EBF8EF); border-color: var(--color-primary-500); opacity: .6; }
    .seg-btn--block:disabled.on { background: var(--chip-bg-danger, #fff0ee); border-color: var(--color-danger); }
    /* small screens: statuses are icon-only (labels move to tooltips) */
    /* groups setting keeps its own column; the button/link goes under the "Enable with view permissions:" text */
    /* title and "Enable with view permissions:" share one baseline row */
    /* when it no longer fits, the groups setting moves under the tool title/description */
    .page--compact .tool-row--groups { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px; row-gap: 4px; align-items: start; padding-top: 10px; padding-bottom: 10px; height: auto; min-height: 64px; }
    .page--compact .tool-row--groups .tool-name { grid-column: 1; grid-row: 1; }
    .page--compact .tool-row--groups .tool-groups { grid-column: 1; grid-row: 2; }
    .page--compact .tool-row--groups .seg { grid-column: 2; grid-row: 1 / span 2; align-self: center; margin-left: 0; }
    .tool-title { line-height: 20px; }
    .page--compact .tool-row--groups .tool-groups { flex-wrap: wrap; align-items: center; gap: 0 8px; white-space: normal; }
    .page--compact .tool-row--groups .groups-label { line-height: 20px; }
    .page--compact .tool-row--groups .link-btn { height: 24px; }
    .page--compact .tool-row--groups .icon-btn { width: 24px; height: 24px; }
    .page--compact .btn-text { display: none; }
    .page--compact .seg-btn { flex: 1; justify-content: center; padding: 0; gap: 0; }
    .page--compact .bulk-btn { padding: 0 8px; gap: 4px; justify-content: center; }
    .page--compact .bulk-menu { left: auto; right: 0; }

    /* ── Mobile (< 768px): main page + one page per category (mockup "MCP tools V0 – Mobile") ── */
    .table--hidden { display: none; }
    .flip { display: inline-flex; transform: rotate(180deg); }
    /* the sidebar burger floats over the top-left corner instead of pushing the content aside */
    /* below 1024px the sidebar becomes a burger: float it over the header corner instead of pushing the content aside */
    @media (max-width: 1023px) {
      .page { position: relative; }
      .page fvdr-sidebar-nav ::ng-deep .burger-btn { position: absolute; top: 12px; left: 8px; z-index: 50; }
      .top-bar { padding-left: 56px; }
    }
    .page--mobile { position: relative; }
    .page--mobile fvdr-sidebar-nav ::ng-deep .burger-btn { position: absolute; top: 12px; left: 8px; z-index: 50; }
    .page--mobile.page--cat fvdr-sidebar-nav ::ng-deep .burger-btn { display: none; }
    .page--mobile .main { width: 100%; }
    .page--mobile .top-bar { height: 64px; padding: 0 16px 0 56px; border-bottom: 0; }
    .m-top-title { font-size: 16px; font-weight: 600; }
    .page--mobile .content { padding: 0 16px 16px; }
    .m-section { display: block; margin: 0 0 16px; }
    .m-main { display: flex; flex-direction: column; gap: 8px; padding-top: 16px; border-top: 1px solid var(--color-divider); margin: 0 -16px; padding-left: 16px; padding-right: 16px; }
    .m-card { display: flex; align-items: center; gap: 12px; width: 100%; padding: 16px; text-align: left; font: inherit;
              background: var(--color-stone-0, #fff); border: 1px solid var(--color-stone-400); border-radius: var(--radius-md, 8px); cursor: pointer; color: inherit; }
    .m-card:hover { background: var(--color-hover-bg); }
    .m-card-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
    .m-card-title { font-size: 14px; font-weight: 600; line-height: 20px; }
    .m-card-sub { font-size: 14px; line-height: 20px; color: var(--color-text-secondary); }
    .m-card > fvdr-icon { font-size: 16px; color: var(--color-stone-900); }
    .m-learn { align-self: flex-start; margin-top: 8px; }
    .m-cat-head { display: flex; flex-direction: column; gap: 16px; margin: 0 -16px 16px; padding: 12px 16px 16px; border-bottom: 1px solid var(--color-divider); }
    .m-cat-top { display: flex; align-items: center; gap: 8px; margin-left: -4px; font-size: 16px; }
    .m-back { width: 40px; height: 40px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 4px;
              background: transparent; color: var(--color-stone-900); font-size: 16px; cursor: pointer; }
    .m-back:hover { background: var(--color-hover-bg); }
    .m-bulk { margin-bottom: 16px; }
    .m-bulk .bulk { margin-left: 0; width: 100%; }
    .m-bulk .bulk-btn { height: 48px; padding: 0 16px; gap: 8px; font-size: 16px; justify-content: flex-start; }
    .m-bulk .bulk-btn fvdr-icon { font-size: 16px; }
    .m-bulk .bulk-btn .btn-text { display: block; }
    .m-bulk .bulk-menu { left: 0; right: 0; width: auto; top: 52px; }
    .m-bulk .bulk-opt { height: 48px; padding: 0 16px; font-size: 16px; }
    .page--mobile { --status-w: 80px; }
    .page--mobile .thead { padding: 0 16px; }
    .page--mobile .tool-row { min-height: 72px; height: auto; padding: 16px; align-items: flex-start; }
    .page--mobile .tool-row--groups { align-items: start; row-gap: 12px; }
    .page--mobile .tool-row--groups .seg { grid-row: 1; align-self: start; }
    .page--mobile .tool-row--groups .tool-groups { grid-column: 1 / -1; grid-row: 2; flex-direction: column; align-items: flex-start; gap: 4px; }
    .page--mobile .seg-btn { height: 40px; }
    .page--mobile .tool-name { flex-direction: column; align-items: flex-start; gap: 4px; flex: 1; min-width: 0; }
    .page--mobile .tool-hint { flex-basis: auto; }
    .page--mobile .tool-code { display: inline-block; max-width: 100%; white-space: normal; overflow-wrap: anywhere; text-align: left; }
    .page--mobile .seg--ca { opacity: .5; }

    /* full-screen group picker */
    .picker { position: fixed; inset: 0; z-index: 100; background: #fff; display: flex; flex-direction: column; }
    .picker-head { display: flex; align-items: center; gap: 16px; padding: 12px 16px; }
    .picker-title { flex: 1; font-size: 16px; font-weight: 600; }
    .picker-search { padding: 0 16px 16px; border-bottom: 1px solid var(--color-divider); }
    .picker-text { margin: 0; padding: 12px 16px 8px; font-size: 14px; line-height: 20px; color: var(--color-text-secondary); }
    .picker-list { flex: 1; overflow-y: auto; }
    .picker-row { display: flex; align-items: center; gap: 12px; height: 48px; padding: 0 16px; border-bottom: 1px solid var(--color-divider); font-size: 14px; cursor: pointer; }
    .picker-row fvdr-checkbox { pointer-events: none; }
    .picker-row fvdr-icon { font-size: 16px; }
    .picker-row--on { background: var(--color-primary-50, #EBF8EF); }
    .picker-foot { display: flex; flex-direction: column; gap: 16px; padding: 24px 16px; border-top: 1px solid var(--color-divider); }
    .picker-btn { display: block; width: 100%; }
    .picker-btn ::ng-deep button { width: 100%; }
    .tabs-wrap { overflow-x: auto; }
    .scope-banner { display: inline-flex; align-items: flex-start; gap: var(--space-2, 8px); margin-top: var(--space-6, 24px); padding: var(--space-2, 8px) var(--space-3, 12px);
                    background: var(--color-stone-200, #F7F7F7); border-radius: var(--radius-sm, 4px); font-size: 14px; line-height: 24px; }
    .scope-banner fvdr-icon { font-size: 16px; margin-top: 4px; flex-shrink: 0; color: var(--color-stone-900, #40424B); }
    .page--mobile .scope-banner { display: flex; margin: 0 0 16px; line-height: 20px; }
    .page--mobile .scope-banner fvdr-icon { margin-top: 2px; }

    .empty { padding: 48px; text-align: center; color: var(--color-text-secondary); }

    .proto-panel { position: fixed; right: 80px; bottom: 16px; z-index: 30; padding: 10px 12px; background: #fff; border-radius: 8px;
                   box-shadow: 0 2px 12px rgba(31,33,41,.18); font-size: 13px; display: flex; flex-direction: column; gap: 6px; }
    .proto-title { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: var(--color-text-secondary); }
    .proto-panel label { display: flex; align-items: center; gap: 8px; cursor: pointer; }

    .overlay { position: fixed; inset: 0; z-index: 100; background: rgba(31,33,41,.5); display: flex; align-items: center; justify-content: center; }
    .modal { width: 512px; padding: 24px; background: #fff; border-radius: 4px; box-shadow: 0 8px 32px rgba(31,33,41,.24);
             display: flex; flex-direction: column; gap: 16px; }
    .modal-head { display: flex; align-items: center; justify-content: space-between; font-size: 16px; font-weight: 600; }
    .modal-text { margin: 0; font-size: 16px; line-height: 1.5; }
    .modal-foot { display: flex; justify-content: flex-end; gap: 16px; margin-top: 8px; }
  `],
})
export class McpToolsV0Component implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('tableEl') tableEl?: ElementRef<HTMLElement>;
  private zone = inject(NgZone);
  private ro?: ResizeObserver;
  /** table narrower than this → icon-only statuses */
  private static readonly COMPACT_BELOW = 960;
  compact = false;

  private tracker = inject(TrackerService);
  private toast = inject(ToastService);

  sidebarCollapsed = false;
  query = '';

  /** Three flows of the same settings: a single project, the corporate account, the project template */
  flow: FlowId = 'project';
  readonly flowItems = [
    { id: 'project', label: 'Project' },
    { id: 'ca', label: 'CA settings' },
    { id: 'template', label: 'Template' },
  ];
  get flowDef(): FlowDef { return FLOWS[this.flow]; }
  get isProject(): boolean { return this.flow === 'project'; }
  get tabs(): TabItem[] { return this.flowDef.tabs; }
  get navItems(): SidebarNavItem[] {
    return this.isProject ? this.projectNav : this.flow === 'ca' ? this.caNav : this.templateNav;
  }

  setFlow(id: string): void {
    if (!(id in FLOWS) || id === this.flow) return;
    this.closeMenus();
    this.flow = id as FlowId;
    this.query = '';
    this.activeMod = null;
    this.groupsTool = null;
    this.sidebarCollapsed = !this.isProject;
    const url = new URL(window.location.href);
    this.isProject ? url.searchParams.delete('flow') : url.searchParams.set('flow', id);
    window.history.replaceState(window.history.state, '', url);
  }

  private readonly caNav = accountNav('settings');
  private readonly templateNav = accountNav('projects');

  private readonly projectNav: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'nav-overview', iconActive: 'nav-overview-active' },
    { id: 'documents', label: 'Documents', icon: 'documents', iconActive: 'documents-active' },
    { id: 'checklist', label: 'Due diligence checklist', icon: 'nav-checklist', iconActive: 'nav-checklist' },
    { id: 'participants', label: 'Participants', icon: 'nav-participants', iconActive: 'nav-participants-active' },
    { id: 'permissions', label: 'Permissions', icon: 'nav-permissions', iconActive: 'nav-permissions-active' },
    { id: 'qa', label: 'Q&A', icon: 'nav-qa', iconActive: 'nav-qa-active' },
    { id: 'reports', label: 'Reports', icon: 'nav-reports', iconActive: 'nav-reports-active',
      children: [{ id: 'overview', label: 'Overview' }, { id: 'activity', label: 'Activity log' }] },
    { id: 'settings', label: 'Settings', icon: 'nav-settings', iconActive: 'nav-settings-active', open: true,
      children: [{ id: 'project', label: 'Project' }, { id: 'connections', label: 'Integrations & AI', active: true }, { id: 'personal', label: 'Personal' }] },
    { id: 'archiving', label: 'Project archiving', icon: 'nav-archiving', iconActive: 'nav-archiving-active' },
    { id: 'recycle', label: 'Recycle bin', icon: 'recycle-bin', iconActive: 'recycle-bin-active' },
  ];

  /** Only user groups can be picked: administrators always have access by their permissions,
   *  so this setting is an exception for groups that only have View permission. */
  readonly groupDefs: { value: string; label: string }[] = [
    { value: 'blue', label: 'Blue team' },
    { value: 'green', label: 'Green Co' },
    { value: 'red', label: 'Red Co' },
    { value: 'yellow', label: 'Yellow team' },
    { value: 'bidder1', label: 'Bidder 1' },
    { value: 'bidder2', label: 'Bidder 2' },
    { value: 'advisors', label: 'Advisors' },
    { value: 'legal', label: 'Legal team' },
    { value: 'finance', label: 'Finance team' },
    { value: 'auditors', label: 'Auditors' },
  ];
  readonly groupOptions: MultiselectOption[] = this.groupDefs.map(g => ({
    value: g.value, label: g.label, icon: 'participants', iconColor: GROUP_ICON,
  }));

  readonly GROUP_ICON = GROUP_ICON;
  popoverFor: Tool | null = null;
  private popoverTimer: ReturnType<typeof setTimeout> | null = null;

  showPopover(t: Tool): void {
    if (this.popoverTimer) { clearTimeout(this.popoverTimer); this.popoverTimer = null; }
    this.popoverFor = t;
  }
  hidePopover(): void {
    if (this.popoverTimer) clearTimeout(this.popoverTimer);
    this.popoverTimer = setTimeout(() => (this.popoverFor = null), 120);
  }
  selectedOf(t: Tool) {
    return this.groupDefs.filter(g => (t.groups ?? []).includes(g.value));
  }


  docTool: Tool = {
    id: 'get-document-content', name: 'Get document content', codes: ['read_file_content'],
    hint: 'Available to users with download permission by default', status: 'allow', groups: [],
  };

  private readonly projectModules: Module[] = [
    {
      id: 'read', title: 'Read-only', open: true, menuOpen: false,
      tools: [this.docTool, ...READ_TOOLS.map(n => ({ id: slug(n), name: n, codes: TOOL_CODES[n]?.slice(0, 1), status: 'allow' as ToolStatus }))],
    },
    {
      id: 'write', title: 'Write and delete', open: false, menuOpen: false,
      tools: WRITE_TOOLS.map(n => ({ id: slug(n), name: n, codes: TOOL_CODES[n]?.slice(0, 1), status: 'allow' as ToolStatus })),
    },
  ];

  private readonly modulesByFlow: Record<FlowId, Module[]> = {
    project: this.projectModules,
    ca: accountModules(),
    template: accountModules(),
  };
  get modules(): Module[] { return this.modulesByFlow[this.flow]; }

  groupsTool: Tool | null = null;
  draftGroups: string[] = [];
  groupQuery = '';

  /** Mobile: replaces the tabs, same items */
  get sectionOptions() { return this.tabs.map(t => ({ value: t.id, label: t.label, disabled: !!t.disabled })); }

  get filteredGroups() {
    const q = this.groupQuery.trim().toLowerCase();
    return q ? this.groupDefs.filter(g => g.label.toLowerCase().includes(q)) : this.groupDefs;
  }
  isPicked(v: string): boolean { return this.draftGroups.includes(v); }
  togglePick(v: string): void {
    this.draftGroups = this.isPicked(v) ? this.draftGroups.filter(x => x !== v) : [...this.draftGroups, v];
  }
  toggleAllGroups(): void {
    this.draftGroups = this.draftGroups.length === this.groupDefs.length ? [] : this.groupDefs.map(g => g.value);
  }
  /** Mobile Save is disabled while nothing is selected, unless there is something to clear (Edit groups) */
  get canSaveGroups(): boolean { return this.draftGroups.length > 0 || (this.groupsTool?.groups?.length ?? 0) > 0; }

  /** As in the mockup: arrows point inward as soon as something is expanded, outward when everything is collapsed */
  get anyOpen(): boolean { return this.modules.some(m => m.open); }
  get noResults(): boolean { return this.shownModules.every(m => this.visible(m).length === 0); }

  /** Mobile (< 768px): the page is split into a main page and one page per tool category */
  mobile = false;
  activeMod: Module | null = null;
  private mql?: MediaQueryList;
  private onMql = (e: MediaQueryListEvent) => this.zone.run(() => this.setMobile(e.matches));

  get shownModules(): Module[] { return this.mobile ? (this.activeMod ? [this.activeMod] : []) : this.modules; }
  allowedCount(m: Module): number { return m.tools.filter(t => t.status === 'allow').length; }
  blockedCount(m: Module): number { return m.tools.length - this.allowedCount(m); }

  openModule(m: Module): void { this.closeMenus(); this.query = ''; this.activeMod = m; this.scrollTop(); }
  closeModule(): void { this.closeMenus(); this.query = ''; this.activeMod = null; this.scrollTop(); }
  private scrollTop(): void { document.querySelector('.content')?.scrollTo({ top: 0 }); }
  private setMobile(v: boolean): void {
    this.mobile = v;
    if (!v) this.activeMod = null;
    if (v) this.compact = true;
  }

  visible(m: Module): Tool[] {
    const q = this.query.trim().toLowerCase();
    return q ? m.tools.filter(t => t.name.toLowerCase().includes(q)) : m.tools;
  }

  /** Groups setting only makes sense while the tool can be enabled; if it is disabled in CA there is nothing to choose */
  showGroups(t: Tool): boolean { return t.groups !== undefined && !t.disabledInCA; }

  onNavItem(item: SidebarNavItem): void { if (item.children) item.open = !item.open; }

  toggleAll(): void {
    const open = !this.anyOpen;
    this.modules.forEach(m => (m.open = open));
  }

  bulkState(m: Module): BulkState {
    const n = m.tools.filter(t => t.status === 'allow').length;
    return n === m.tools.length ? 'allowed' : n === 0 ? 'blocked' : 'mixed';
  }
  bulkLabel(m: Module): string {
    const s = this.bulkState(m);
    if (s === 'allowed') return 'All allowed';
    if (s === 'blocked') return 'All blocked';
    return `${m.tools.filter(t => t.status === 'allow').length} of ${m.tools.length} allowed`;
  }
  bulkIcon(m: Module): 'finished' | 'forbid' | 'more' {
    const s = this.bulkState(m);
    return s === 'allowed' ? 'finished' : s === 'blocked' ? 'forbid' : 'more';
  }

  toggleMenu(m: Module): void {
    const was = m.menuOpen;
    this.closeMenus();
    m.menuOpen = !was;
  }
  closeMenus(): void { this.modules.forEach(x => (x.menuOpen = false)); }

  applyBulk(m: Module, status: ToolStatus): void {
    m.tools.filter(t => !t.disabledInCA).forEach(t => (t.status = status));
    m.menuOpen = false;
    this.toast.show({ variant: 'success', message: 'Settings updated', duration: 3000 });
  }

  setStatus(t: Tool, s: ToolStatus): void {
    if (t.disabledInCA || t.status === s) return;
    t.status = s;
    this.toast.show({ variant: 'success', message: 'Settings updated', duration: 3000 });
  }

  toggleCA(): void {
    this.docTool.disabledInCA = !this.docTool.disabledInCA;
    if (this.docTool.disabledInCA) this.docTool.status = 'blocked';
  }

  openGroups(t: Tool): void {
    this.groupsTool = t;
    this.groupQuery = '';
    this.draftGroups = [...(t.groups ?? [])];
  }
  closeGroups(): void { this.groupsTool = null; }
  onOverlayClick(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.closeGroups();
  }
  confirmGroups(): void {
    if (!this.groupsTool) return;
    this.groupsTool.groups = [...this.draftGroups];
    this.groupsTool = null;
    this.toast.show({ variant: 'success', message: 'Settings updated', duration: 3000 });
    this.tracker.trackTask('mcp-tools-v0', 'task_complete');
  }

  ngOnInit(): void {
    this.tracker.trackPageView('mcp-tools-v0');
    const fromUrl = new URL(window.location.href).searchParams.get('flow');
    if (fromUrl) this.setFlow(fromUrl);
    if (typeof window !== 'undefined' && window.matchMedia) {
      this.mql = window.matchMedia('(max-width: 767px)');
      this.setMobile(this.mql.matches);
      this.mql.addEventListener('change', this.onMql);
    }
  }
  ngAfterViewInit(): void {
    if (!this.tableEl || typeof ResizeObserver === 'undefined') return;
    this.ro = new ResizeObserver(entries => {
      const compact = this.mobile || entries[0].contentRect.width < McpToolsV0Component.COMPACT_BELOW;
      if (compact !== this.compact) this.zone.run(() => (this.compact = compact));
    });
    this.ro.observe(this.tableEl.nativeElement);
  }

  ngOnDestroy(): void { this.ro?.disconnect(); this.mql?.removeEventListener('change', this.onMql); this.tracker.destroyListeners(); }
}
