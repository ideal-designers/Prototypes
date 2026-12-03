import { Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DS_COMPONENTS, FvdrIconName, SegmentItem, SidebarNavItem, ToastService } from '../../shared/ds';
import { TrackerService } from '../../services/tracker.service';

const SLUG = 'permissions-file-type-rules';

/**
 * Permissions — File type rules. Click a file type or group to edit it inline,
 * pick the permission from the dropdown, and use the trash icon in the last column
 * to delete a rule. The footer's Cancel / Save applies every pending change at once.
 */

type View = 'documents' | 'rules';
type FieldKind = 'types' | 'groups' | 'perm';

interface PermCol { label: string; icon: FvdrIconName }

interface RuleState {
  enabled: boolean;
  types: string[];
  groups: string[];   // group names, or [ALL_GROUPS]
  level: number;      // 0–7, cumulative across PERM_COLS
  applyNoAccess?: boolean;  // set in the Add rule dialog
  folders?: string[];       // folders selected in the Add rule dialog
}

type ModalPicker = 'types' | 'groups' | 'folders' | 'perm';

interface ModalDraft {
  types: string[];
  groups: string[];
  level: number;
  applyNoAccess: boolean;
  folders: string[];
}

interface FileTypeRule extends RuleState { id: number }

interface TableRow {
  key: number;        // stable key for trackBy (0 = new rule)
  rule: FileTypeRule | null;
  editing: boolean;
}

interface DocRow {
  name: string;
  index?: string;
  type?: 'folder' | 'xls' | 'pdf' | 'doc';
  room?: boolean;
  level: number;
  ruleManaged?: boolean;
  ruleNote?: string;
}

interface Cell { on: boolean; top: boolean }

interface FieldErrors { types?: string; groups?: string }

const ALL_GROUPS = 'All groups';

const GROUP_OPTIONS = ['Bidder Seller', 'Bidder Brd', 'Seller', 'Seller Unt', 'Seller Dept', 'Seller Tm'];

const FILE_TYPE_CATEGORIES: { label: string; types: string[] }[] = [
  { label: 'Spreadsheets', types: ['XLS', 'XLSX', 'XLSM', 'CSV'] },
  { label: 'Documents',    types: ['PDF', 'DOC', 'DOCX'] },
  { label: 'Images',       types: ['JPG', 'PNG', 'RAW'] },
];

const PERM_COLS: PermCol[] = [
  { label: 'Fence',     icon: 'perm-fence' },
  { label: 'View',      icon: 'perm-view' },
  { label: 'Encrypted', icon: 'perm-encrypted' },
  { label: 'PDF',       icon: 'perm-pdf' },
  { label: 'Original',  icon: 'perm-original' },
  { label: 'Upload',    icon: 'perm-upload' },
  { label: 'Manage',    icon: 'perm-manage' },
];

const LEVEL_LABELS = ['No access', ...PERM_COLS.map(c => c.label)];

/** Icons for levels 0–7; "No access" uses the close icon, as in the Figma dropdown. */
const PERM_ICONS: FvdrIconName[] = ['cancel', ...PERM_COLS.map(c => c.icon)];

const LEVEL_OPTIONS = LEVEL_LABELS.map((label, level) => ({ level, label, icon: PERM_ICONS[level] }));

const DEFAULT_LEVEL = 2;

/** Order-insensitive comparison of two lists of picked values. */
function sameItems(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sorted = (list: string[]) => [...list].sort().join('\u0000');
  return sorted(a) === sorted(b);
}

const DOCUMENT_GROUPS = ['Yellow Co.', 'Red Co.', 'Green Co.', 'Blue Co.', 'White team'];

const DOCUMENTS: DocRow[] = [
  { name: 'Room name', room: true, level: 5 },
  { name: 'Stage folder', index: '1', type: 'folder', level: 2 },
  { name: 'Organizational chart and management', index: '2', type: 'folder', level: 7 },
  { name: 'Corporate DD — Product and Services', index: '3', type: 'folder', level: 2 },
  { name: 'Financial DD — Accounts Receivables', index: '4', type: 'folder', level: 2 },
  { name: 'Key contacts by function', index: '5', type: 'xls', level: 5, ruleManaged: true, ruleNote: 'Set by a file type rule (XLSX, CSV, XLS). You can change permissions manually.' },
  { name: 'Tax accounting.xlsx', index: '6', type: 'xls', level: 5, ruleManaged: true, ruleNote: 'Set by a file type rule (XLSX, CSV, XLS). You can change permissions manually.' },
  { name: 'Tax returns.pdf', index: '7', type: 'pdf', level: 2 },
  { name: 'Registration with tax authorities', index: '8', type: 'doc', level: 2, ruleManaged: true },
];


/** File types a document of each kind can match in a rule (folders match none). */
const DOC_TYPE_EXTENSIONS: Record<string, string[]> = {
  xls: ['XLSX', 'CSV', 'XLS'],
  pdf: ['PDF'],
  doc: ['DOC', 'DOCX'],
};

const SEED_RULES: FileTypeRule[] = [
  { id: 1, enabled: true,  types: ['XLSX', 'CSV', 'XLS'], groups: [ALL_GROUPS], level: 5 },
  { id: 2, enabled: true,  types: ['DOC'], groups: ['Bidder Seller', 'Seller', 'Seller Unt'], level: 2 },
  { id: 3, enabled: true,  types: ['JPG'], groups: ['Seller Dept'], level: 7 },
  { id: 4, enabled: false, types: ['RAW'], groups: [ALL_GROUPS], level: 2 },
  { id: 5, enabled: false, types: ['DOC', 'PDF'], groups: ['Seller Tm', 'Bidder Brd'], level: 2 },
];

@Component({
  selector: 'fvdr-permissions-file-type-rules',
  standalone: true,
  imports: [CommonModule, FormsModule, ...DS_COMPONENTS],
  template: `
    <div class="shell">

      <fvdr-sidebar-nav
        variant="vdr"
        accountName="Project Alpha"
        [items]="navItems"
        [(collapsed)]="sidebarCollapsed"
        (itemClick)="onNavItem($event)"
        (subItemClick)="onSubNav($event.subItem.id)"
      />

      <div class="main">

        <header class="top-bar">
          <fvdr-breadcrumbs [items]="breadcrumbs" />
          <div class="hdr-actions">
            <button class="ic-btn" aria-label="Dark theme" fvdrTooltip="Dark theme" tooltipPosition="bottom">
              <fvdr-icon name="theme-dark" />
            </button>
            <button class="ic-btn" aria-label="Help" fvdrTooltip="Help" tooltipPosition="bottom">
              <fvdr-icon name="help" />
            </button>
            <fvdr-avatar initials="TN" size="md" />
          </div>
        </header>

        <!-- ═══ Documents entry ═══ -->
        <div class="content" *ngIf="view === 'documents'; else rulesView">
          <div class="toolbar">
            <button type="button" class="tool-btn" (click)="setView('rules')">
              <fvdr-icon name="settings-filter" />
              File type rules
              <fvdr-counter [value]="ruleCount" size="s" />
            </button>
            <button type="button" class="tool-btn">
              <fvdr-icon name="download" />
              Export
            </button>
            <button type="button" class="tool-btn">
              <fvdr-icon name="view-as" />
              View as
            </button>
            <button type="button" class="link-btn">Permissions log</button>
          </div>

          <div class="split">
            <section class="panel groups-panel">
              <div class="panel-head">
                <span>Groups</span>
                <button type="button" class="link-btn">
                  <fvdr-icon name="folder-outline" />
                  By documents
                </button>
              </div>
              <ul class="group-list">
                <li class="group-row" *ngFor="let g of documentGroups; let i = index" [class.is-selected]="i === 0">
                  <fvdr-icon name="chevron-right" class="chev" />
                  <fvdr-icon name="group" class="grp" [style.color]="groupIconColor(g)" />
                  <span>{{ g }}</span>
                </li>
              </ul>
            </section>

            <section class="panel docs-panel">
              <div class="panel-head docs-head">
                <span>Documents</span>
                <div class="perm-heads">
                  <div class="perm-head" *ngFor="let c of permCols">
                    <fvdr-icon [name]="c.icon" />
                    <span>{{ c.label }}</span>
                  </div>
                </div>
              </div>
              <div class="doc-row" *ngFor="let d of documents">
                <div class="doc-name">
                  <span class="doc-index" *ngIf="d.index">{{ d.index }}</span>
                  <span class="room-mark" *ngIf="d.room">RN</span>
                  <fvdr-file-icon *ngIf="d.type" [type]="d.type" />
                  <span class="doc-title">{{ d.name }}</span>
                  <button
                    *ngIf="d.ruleManaged && d.type === 'xls'"
                    type="button"
                    class="rule-badge"
                    aria-label="Rules applied"
                    [fvdrTooltip]="d.ruleNote ?? 'Permissions set by a file type rule. Change them in File type rules.'"
                    tooltipPosition="top"
                    (click)="setView('rules')"
                  >Rules applied</button>
                </div>
                <div class="bar-wrap">
                  <span class="bar-slot">
                    <fvdr-icon *ngIf="d.level === 0" name="close" />
                  </span>
                  <div class="bar">
                    <span
                      class="bar-cell"
                      *ngFor="let c of cells(d.level); let i = index"
                      [class.on]="c.on"
                      [class.top]="c.top"
                      [class.editable]="d.ruleManaged"
                      (click)="setDocLevel(d, i + 1)"
                    ></span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>

        <!-- ═══ File type rules ═══ -->
        <ng-template #rulesView>
          <div class="content">

            <div class="rules-top">
              <fvdr-btn label="Add rule" iconName="plus" [disabled]="!canAddRule" (clicked)="addRule()" />
            </div>

            <div class="rules-note">
              <fvdr-icon name="info" />
              <p>Rules apply to every new upload of the selected file types. Existing files are updated when you save a rule.</p>
            </div>

            <div class="rules-table" *ngIf="tableRows.length; else emptyState">

              <div class="tbl-head rule-grid grid--inline">
                <span>File type</span>
                <span>Groups</span>
                <span>Permissions</span>
                <span></span>
              </div>

              <div
                *ngFor="let row of tableRows; trackBy: trackRow"
                class="tbl-row rule-grid grid--inline"
                [class.is-editing]="row.editing"
                [class.is-muted]="hasDrafts && !row.editing"
                (click)="enterEdit(row)"
              >
                <!-- File types -->
                <div class="cell-field">
                  <ng-container *ngIf="inputMode(row); else staticTypes">
                    <div
                      class="field"
                      [class.is-open]="isPicker(row, 'types')"
                      [class.is-error]="!!errors[row.key]?.types"
                      (click)="openPicker(row, 'types')"
                    >
                      <span class="chip" *ngFor="let t of stateOf(row).types">
                        {{ t }}
                        <button type="button" class="chip-x" [attr.aria-label]="'Remove ' + t" (click)="removeChip(row, 'types', t, $event)">
                          <fvdr-icon name="close" />
                        </button>
                      </span>
                      <span class="field-placeholder" *ngIf="!stateOf(row).types.length">Select</span>
                      <fvdr-icon name="chevron-down" class="field-chev" />
                    </div>
                    <div class="field-error" *ngIf="errors[row.key]?.types">{{ errors[row.key]?.types }}</div>

                    <div class="picker" *ngIf="isPicker(row, 'types')">
                      <fvdr-search placeholder="Search" [(ngModel)]="pickerQuery" />
                      <div class="picker-list">
                        <div class="picker-cat" *ngFor="let cat of filteredCategories">
                          <div class="picker-row picker-row--cat">
                            <fvdr-icon name="chevron-down" class="cat-chev" />
                            <fvdr-checkbox
                              [label]="cat.label"
                              [checked]="allTypesOf(row.key, cat.types)"
                              [indeterminate]="someTypesOf(row.key, cat.types)"
                              (checkedChange)="toggleCategory(row.key, cat.types, $event)"
                            />
                          </div>
                          <div class="picker-sub">
                            <div class="picker-row" *ngFor="let t of cat.types">
                              <fvdr-checkbox
                                [label]="t"
                                [checked]="isTypeSelected(row.key, t)"
                                (checkedChange)="toggleType(row.key, t)"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </ng-container>

                  <ng-template #staticTypes>
                    <div class="static">
                      <span class="tag" *ngFor="let t of stateOf(row).types">{{ t }}</span>
                      <button
                        *ngIf="pencilVisible(row)"
                        type="button"
                        class="edit-ic"
                        aria-label="Edit file types"
                        fvdrTooltip="Edit file types"
                        tooltipPosition="top"
                        (click)="openPicker(row, 'types')"
                      >
                        <fvdr-icon name="edit" />
                      </button>
                    </div>
                  </ng-template>
                </div>

                <!-- Groups -->
                <div class="cell-field">
                  <ng-container *ngIf="inputMode(row); else staticGroups">
                    <div
                      class="field"
                      [class.is-open]="isPicker(row, 'groups')"
                      [class.is-error]="!!errors[row.key]?.groups"
                      (click)="openPicker(row, 'groups')"
                    >
                      <span class="chip chip--group" *ngFor="let g of stateOf(row).groups">
                        <fvdr-icon [name]="g === allGroupsLabel ? 'users-groups' : 'participants'" />
                        {{ g }}
                        <button type="button" class="chip-x" [attr.aria-label]="'Remove ' + g" (click)="removeChip(row, 'groups', g, $event)">
                          <fvdr-icon name="close" />
                        </button>
                      </span>
                      <span class="field-placeholder" *ngIf="!stateOf(row).groups.length">Select</span>
                      <fvdr-icon name="chevron-down" class="field-chev" />
                    </div>
                    <div class="field-error" *ngIf="errors[row.key]?.groups">{{ errors[row.key]?.groups }}</div>

                    <div class="picker picker--groups" *ngIf="isPicker(row, 'groups')">
                      <fvdr-search placeholder="Search" [(ngModel)]="pickerQuery" />
                      <div class="picker-list">
                        <div class="picker-row">
                          <fvdr-checkbox
                            [label]="allGroupsLabel"
                            [checked]="isGroupSelected(row.key, allGroupsLabel)"
                            (checkedChange)="toggleGroup(row.key, allGroupsLabel)"
                          />
                        </div>
                        <div
                          class="picker-row picker-row--group"
                          *ngFor="let g of filteredGroupOptions"
                          [class.is-checked]="isGroupSelected(row.key, g)"
                        >
                          <fvdr-checkbox
                            [checked]="isGroupSelected(row.key, g)"
                            [disabled]="isGroupSelected(row.key, allGroupsLabel)"
                            (checkedChange)="toggleGroup(row.key, g)"
                          />
                          <fvdr-icon [name]="g === allGroupsLabel ? 'users-groups' : 'participants'" class="grp-icon" />
                          <span>{{ g }}</span>
                        </div>
                      </div>
                    </div>
                  </ng-container>

                  <ng-template #staticGroups>
                    <div class="static">
                      <span class="tag tag--group" *ngFor="let g of stateOf(row).groups">
                        <fvdr-icon [name]="g === allGroupsLabel ? 'users-groups' : 'participants'" />
                        {{ g }}
                      </span>
                      <button
                        *ngIf="pencilVisible(row)"
                        type="button"
                        class="edit-ic"
                        aria-label="Edit groups"
                        fvdrTooltip="Edit groups"
                        tooltipPosition="top"
                        (click)="openPicker(row, 'groups')"
                      >
                        <fvdr-icon name="edit" />
                      </button>
                    </div>
                  </ng-template>
                </div>

                <!-- Permission level: a dropdown in D, the bar in C -->
                <div class="cell-field">
                  <div class="perm-value perm-trigger" [class.is-open]="isPicker(row, 'perm')" (click)="openPicker(row, 'perm')">
                    <fvdr-icon [name]="permIcon(levelOf(row))" />
                    <span>{{ levelLabels[levelOf(row)] }}</span>
                    <fvdr-icon name="chevron-down" class="perm-chev" />
                  </div>
                  <div class="picker picker--perm" *ngIf="isPicker(row, 'perm')">
                    <button
                      *ngFor="let o of levelOptions"
                      type="button"
                      class="perm-option"
                      [class.is-selected]="o.level === levelOf(row)"
                      (click)="pickLevel(row, o.level, $event)"
                    >
                      <fvdr-icon [name]="o.icon" />
                      <span>{{ o.label }}</span>
                    </button>
                  </div>
                </div>


                <div class="cell-actions">
                  <button
                    *ngIf="row.rule && !row.editing"
                    type="button"
                    class="row-del"
                    aria-label="Delete rule"
                    fvdrTooltip="Delete rule"
                    tooltipPosition="top"
                    (click)="askDelete(row.key, $event)"
                  >
                    <fvdr-icon name="trash" />
                  </button>
                </div>
              </div>
            </div>

            <ng-template #emptyState>
              <div class="empty">
                <div class="empty-art" aria-hidden="true">
                  <span class="empty-folder"></span>
                </div>
                <p class="empty-title">No file type rules yet</p>
                <p class="empty-text">Set permissions once for each file type</p>
                <fvdr-btn label="Add rule" iconName="plus" (clicked)="addRule()" />
              </div>
            </ng-template>

          </div>

          <footer class="edit-bar" *ngIf="hasChanges">
            <fvdr-btn variant="secondary" label="Cancel" (clicked)="cancelAll()" />
            <fvdr-btn label="Save" (clicked)="saveAll()" />
            <div class="changes-count" role="status">
              <fvdr-icon name="finished" />
              <span>{{ changedFileCount }} {{ changedFileCount === 1 ? 'file' : 'files' }} will be changed</span>
            </div>
            <div class="warn" *ngIf="lowerAccessWarning as warning">
              <fvdr-icon name="warning" />
              <span>{{ warning }}</span>
            </div>
          </footer>
        </ng-template>

      </div>

      <fvdr-modal
        [visible]="pendingDeleteKey !== null"
        title="Delete rule"
        size="s"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        confirmVariant="danger"
        (confirmed)="confirmDelete()"
        (cancelled)="cancelDelete()"
        (closed)="cancelDelete()"
      >
        <p class="confirm-text">You can't recover it later. Are you sure you want to delete rule?</p>
      </fvdr-modal>

      <fvdr-toast-host />
    </div>
  `,
  styles: [`
    :host { display: block; height: 100vh; }

    .shell {
      display: flex;
      height: 100vh;
      overflow: hidden;
      font-family: var(--font-family);
      background: var(--color-stone-0);
      color: var(--color-text-primary);
    }
    .main { flex: 1; display: flex; flex-direction: column; min-width: 0; overflow: hidden; }

    /* ── Header ── */
    .top-bar {
      height: 64px; min-height: 64px;
      border-bottom: 1px solid var(--color-divider);
      display: flex; align-items: center; justify-content: space-between;
      padding: 0 var(--space-6);
      flex-shrink: 0;
    }
    .hdr-actions { display: flex; align-items: center; gap: var(--space-6); }
    .ic-btn {
      background: none; border: none; cursor: pointer;
      width: 24px; height: 24px; padding: 0;
      display: flex; align-items: center; justify-content: center;
      color: var(--color-text-secondary); font-size: 20px;
      border-radius: var(--radius-sm);
    }
    .ic-btn:hover { color: var(--color-text-primary); }

    /* ── Content ── */
    .content {
      flex: 1; min-height: 0;
      overflow-y: auto;
      display: flex; flex-direction: column; gap: var(--space-4);
      padding: var(--space-6);
    }

    /* ── Shared buttons ── */
    .toolbar { display: flex; align-items: center; gap: var(--space-4); flex-shrink: 0; }
    .tool-btn {
      height: 40px; padding: 0 var(--space-3);
      display: inline-flex; align-items: center; gap: var(--space-2);
      white-space: nowrap;
      background: var(--color-stone-0);
      border: 1px solid var(--color-stone-400);
      border-radius: var(--radius-md);
      color: var(--color-text-primary);
      font: inherit; font-size: var(--font-size-base);
      cursor: pointer;
    }
    .tool-btn:hover { background: var(--color-hover-bg); }
    .link-btn {
      background: none; border: none; padding: 0; cursor: pointer;
      display: inline-flex; align-items: center; gap: var(--space-1);
      color: var(--color-primary-500); font: inherit; font-size: var(--font-size-base);
    }

    /* ── Documents entry ── */
    .split { flex: 1; min-height: 0; display: flex; gap: var(--space-4); }
    .panel { display: flex; flex-direction: column; min-width: 0; }
    .groups-panel { width: 320px; flex-shrink: 0; }
    .docs-panel { flex: 1; }
    .panel-head {
      min-height: 48px; display: flex; align-items: center; justify-content: space-between;
      padding: 0 var(--space-4);
      background: var(--color-stone-200);
      font-weight: 600;
    }
    .group-list { list-style: none; margin: 0; padding: 0; }
    .group-row {
      height: 40px; display: flex; align-items: center;
      padding: 0 var(--space-4);
      border-bottom: 1px solid var(--color-divider);
      cursor: pointer;
    }
    .group-row:hover { background: var(--color-hover-bg); }
    .group-row.is-selected { background: var(--color-primary-50); }
    .group-row .chev { color: var(--color-stone-600); margin-right: var(--space-4); }
    .group-row .grp { font-size: 16px; flex-shrink: 0; margin-right: var(--space-2); }
    .docs-head { gap: var(--space-4); }
    .doc-row {
      min-height: 40px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 458px);
      align-items: center; column-gap: var(--space-4);
      padding: 0 var(--space-4);
      border-bottom: 1px solid var(--color-divider);
    }
    .doc-name { display: flex; align-items: center; gap: var(--space-2); min-width: 0; }
    .doc-index { width: 16px; color: var(--color-text-secondary); }
    .doc-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
    .room-mark {
      width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center;
      border-radius: var(--radius-sm); background: var(--color-primary-500);
      color: var(--color-stone-0); font-size: var(--text-caption1-size); font-weight: 600;
    }
    .rule-badge {
      flex-shrink: 0; height: 16px; padding: 0 var(--space-1);
      border: none; border-radius: var(--radius-sm); cursor: pointer;
      background: var(--color-primary-50); color: var(--color-primary-500);
      font-family: inherit; font-size: var(--text-caption1-size); font-weight: 600; line-height: 16px;
      white-space: nowrap;
    }

    /* ── Permission bar (7 levels) ── */
    .perm-heads { display: grid; grid-template-columns: repeat(7, 1fr); width: 458px; padding-left: 24px; box-sizing: border-box; }
    .perm-head {
      display: flex; flex-direction: column; align-items: center; gap: var(--space-1);
      font-size: var(--text-caption1-size); font-weight: 400; color: var(--color-text-secondary);
      text-align: center;
    }
    .perm-head fvdr-icon { font-size: 16px; color: var(--color-text-primary); }
    /* Permission slider as in Figma: 24px action slot, then 7 segments in one 16px bar with 1px borders. */
    .bar-wrap { display: flex; align-items: center; }
    .bar-slot {
      width: 24px; height: 16px; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center;
      color: var(--color-error-600); font-size: 16px;
    }
    .bar {
      flex: 1; min-width: 0; height: 16px; display: flex;
      border: 1px solid var(--color-stone-500); border-radius: 4px; overflow: hidden;
    }
    .bar-cell {
      flex: 1; height: 100%;
      border-right: 1px solid var(--color-stone-500);
      background: var(--color-stone-300);
    }
    .bar-cell:last-child { border-right: none; }
    .bar-cell.on { background: var(--color-primary-200); }
    .bar-cell.top { background: var(--color-primary-500); }
    .bar-cell.editable { cursor: pointer; }
    .bar-cell.editable:hover { box-shadow: inset 0 0 0 1px var(--color-primary-500); }

    /* ── Rules page ── */
    .rules-top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); flex-wrap: wrap; }
    .rules-note {
      align-self: flex-start;
      display: inline-flex; align-items: flex-start; gap: var(--space-2);
      padding: 6px var(--space-2);
      background: var(--primitive-indigo-50);
      border-radius: var(--radius-sm);
      color: var(--color-text-secondary);
      font-size: var(--font-size-base); line-height: 20px;
    }
    .rules-note fvdr-icon { flex-shrink: 0; color: var(--color-text-secondary); }
    .rules-note p { margin: 0; }
    .rules-table { display: flex; flex-direction: column; }
    .rule-grid {
      display: grid;
      align-items: center; column-gap: var(--space-4);
      padding: 0 var(--space-4);
    }
    .rule-grid.grid--inline {
      grid-template-columns: 204px minmax(260px, 1.7fr) minmax(220px, 1fr) 48px;
      column-gap: 0;
    }
    .rule-grid.grid--inline > * { padding-left: var(--space-4); padding-right: var(--space-4); }
        .tbl-head {
      min-height: 48px;
      background: var(--color-stone-200);
      font-size: var(--font-size-base);
      font-weight: 600;
    }
    .tbl-row {
      min-height: 40px;
      border-bottom: 1px solid var(--color-divider);
      position: relative;
    }
    .tbl-row:hover { background: var(--color-hover-bg); }
    .tbl-row:not(.is-editing) { cursor: pointer; }
    .tbl-row.is-editing { background: var(--color-primary-50); }
    .tbl-row.is-editing:hover { background: var(--color-primary-50); }
    .tbl-row.is-muted { opacity: 0.6; }

    .cell-field { position: relative; min-width: 0; padding: var(--space-1) 0; }
    .static { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1); min-height: 32px; }
    .tags { display: flex; flex-wrap: wrap; gap: var(--space-1); }
    .tag {
      display: inline-flex; align-items: center; gap: var(--space-1);
      height: 24px; padding: 0 var(--space-2);
      background: var(--color-stone-300);
      border-radius: var(--radius-sm);
      font-size: var(--text-caption1-size); color: var(--color-text-primary);
      white-space: nowrap;
    }
    .tag--group { background: var(--color-stone-300); }
    .tag--group fvdr-icon { color: var(--color-info-500); }

    .edit-ic {
      background: none; border: none; padding: 0 var(--space-1); cursor: pointer;
      color: var(--color-primary-500); display: inline-flex; align-items: center;
      opacity: 0;
    }
    .tbl-row:hover .edit-ic,
    .edit-ic:focus-visible { opacity: 1; }

    /* Delete rule: trash in the last column, red on row hover */
    .cell-actions { display: flex; align-items: center; justify-content: center; }
    .row-del {
      background: none; border: none; padding: var(--space-1); cursor: pointer;
      display: inline-flex; color: var(--color-error-600);
      border-radius: var(--radius-sm); opacity: 0;
    }
    .row-del:hover { background: var(--color-hover-bg); }
    .tbl-row:hover .row-del,
    .row-del:focus-visible { opacity: 1; }

    /* Input-style field: chips with remove buttons, chevron on the right */
    .field {
      position: relative;
      min-height: 32px;
      display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1);
      padding: 4px var(--space-8) 4px var(--space-3);
      background: var(--color-stone-0);
      border: 1px solid var(--color-stone-500);
      border-radius: var(--radius-sm);
      cursor: text;
      font-size: var(--font-size-base);
    }
    .field:hover,
    .field.is-open { border-color: var(--color-primary-500); }
    .field.is-error { border-color: var(--color-error-600); }
    .field-placeholder { color: var(--color-text-placeholder); padding: 0 var(--space-1); }
    .field-chev {
      position: absolute; right: var(--space-2); top: 50%;
      transform: translateY(-50%);
      display: block;
      color: var(--color-stone-600);
    }
    .chip {
      display: inline-flex; align-items: center; gap: var(--space-1);
      height: 24px; padding: 0 var(--space-1) 0 var(--space-2);
      font-size: var(--text-caption1-size);
      background: var(--color-stone-300);
      border-radius: var(--radius-sm);
      white-space: nowrap;
    }
    .chip--group { background: var(--color-stone-300); }
    .chip--group fvdr-icon { color: var(--primitive-indigo-500); font-size: 16px; flex-shrink: 0; }
    .chip-x {
      background: none; border: none; padding: 0; cursor: pointer;
      display: inline-flex; color: var(--color-stone-600);
    }
    .chip-x:hover { color: var(--color-text-primary); }
    .field-error {
      margin-top: var(--space-1);
      font-size: var(--text-caption1-size); color: var(--color-error-600);
    }

    .picker {
      position: absolute; top: calc(100% + var(--space-1)); left: 0; z-index: 20;
      width: 380px; max-height: 360px; overflow-y: auto;
      background: var(--color-stone-0);
      border-radius: var(--radius-sm);
      box-shadow: var(--shadow-popup);
      display: flex; flex-direction: column;
    }
    .picker--groups { width: 380px; }
    .picker--groups > fvdr-search { background: var(--color-stone-0); }
    .picker-row--group.is-checked { background: var(--color-primary-50); }
    .grp-icon { color: var(--primitive-indigo-500); font-size: 16px; flex-shrink: 0; }

    /* Single permission shown in preview (version A) */
    .perm-value {
      min-height: 36px; width: fit-content; max-width: 100%;
      display: flex; align-items: center; gap: var(--space-3);
      font-size: var(--font-size-base); color: var(--color-text-primary);
    }
    .perm-value fvdr-icon { font-size: 16px; color: var(--color-text-primary); }
    .perm-trigger { cursor: pointer; border-radius: var(--radius-sm); padding: 0 var(--space-2); }
    .perm-trigger:hover,
    .perm-trigger.is-open { background: var(--color-hover-bg); }
    .perm-chev {
      color: var(--color-stone-600);
      opacity: 0; transition: opacity 0.15s ease;
    }
    .tbl-row:hover .perm-chev,
    .perm-trigger.is-open .perm-chev,
    .tbl-row.is-editing .perm-chev { opacity: 1; }
    .tbl-row.is-editing .perm-chev { color: var(--color-primary-500); }

    .picker--perm {
      width: 240px; max-height: none;
      padding: var(--space-1) 0; gap: 0;
    }
    .perm-option {
      height: 40px; width: 100%;
      display: flex; align-items: center; gap: var(--space-3);
      padding: 0 var(--space-3);
      background: none; border: none; cursor: pointer;
      font: inherit; font-size: var(--font-size-base); color: var(--color-text-primary);
      text-align: left;
    }
    .perm-option:hover { background: var(--color-hover-bg); }
    .perm-option.is-selected { background: var(--color-primary-50); }
    .perm-option fvdr-icon { font-size: 16px; color: var(--color-text-primary); }
    .picker > fvdr-search { display: block; padding: var(--space-4); background: var(--color-stone-100); border-bottom: 1px solid var(--color-divider); }
    .picker-list { display: flex; flex-direction: column; padding: var(--space-2) 0; }
    .picker-row { height: 40px; display: flex; align-items: center; gap: var(--space-2); padding: 0 var(--space-4); }
    .picker-row--cat { padding-left: var(--space-4); }
    .cat-chev { color: var(--color-stone-600); flex-shrink: 0; }
    .picker-sub { display: flex; flex-direction: column; }
    .picker-sub .picker-row { padding-left: 48px; }

    .confirm-text { margin: 0; font-size: var(--font-size-base); line-height: 24px; color: var(--color-text-primary); }

    /* ── Empty state ── */
    .empty {
      flex: 1;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: var(--space-2);
      padding: var(--space-10) 0;
    }
    .empty-art { position: relative; width: 120px; height: 96px; margin-bottom: var(--space-2); }
    .empty-folder {
      position: absolute; left: 24px; bottom: 8px;
      width: 88px; height: 56px;
      background: var(--color-primary-200);
      border-radius: var(--radius-sm);
    }
    .empty-folder::before {
      content: ''; position: absolute; left: 0; top: -8px;
      width: 36px; height: 12px;
      background: var(--color-primary-500);
      border-radius: var(--radius-sm) var(--radius-sm) 0 0;
    }
    .empty-title { margin: 0; font-weight: 600; font-size: var(--font-size-base); }
    .empty-text { margin: 0; color: var(--color-text-secondary); }
    .empty fvdr-btn { margin-top: var(--space-3); }

    /* ── Footer for pending changes ── */
    .edit-bar {
      height: 72px; box-sizing: border-box;
      flex-shrink: 0;
      display: flex; align-items: center; gap: var(--space-4);
      padding: 0 var(--space-6);
      background: var(--color-stone-0);
      border-top: 1px solid var(--color-divider);
    }
    .changes-count {
      display: flex; align-items: center; gap: var(--space-2);
      padding: var(--space-2) var(--space-3);
      background: var(--color-primary-50);
      border-radius: var(--radius-sm);
      font-size: var(--font-size-md); line-height: 24px;
      color: var(--color-text-primary);
      white-space: nowrap;
    }
    .changes-count fvdr-icon { color: var(--color-primary-500); font-size: 16px; flex-shrink: 0; }
    .warn {
      flex: 1; min-width: 0;
      display: flex; align-items: center; gap: var(--space-2);
      padding: var(--space-2) var(--space-3);
      background: var(--color-stone-200);
      border-radius: var(--radius-sm);
      font-size: var(--text-caption1-size);
    }
    .warn fvdr-icon { color: var(--color-warning-600); flex-shrink: 0; }
  `],
})
export class PermissionsFileTypeRulesComponent implements OnInit, OnDestroy {
  private readonly tracker = inject(TrackerService);
  private readonly toast = inject(ToastService);

  // ── Static data exposed to the template ───────────────────
  readonly permCols = PERM_COLS;
  readonly levelLabels = LEVEL_LABELS;
  readonly levelOptions = LEVEL_OPTIONS;
  readonly groupOptions = GROUP_OPTIONS;
  readonly allGroupsLabel = ALL_GROUPS;
  readonly documentGroups = DOCUMENT_GROUPS;

  /** Group icon colours from Figma (Permissions → Groups): Red Co. and Green Co. pink, Blue Co. yellow, others indigo. */
  groupIconColor(group: string): string {
    if (group === 'Red Co.' || group === 'Green Co.') return 'var(--primitive-pink-400)';
    if (group === 'Blue Co.') return 'var(--primitive-yellow-700)';
    return 'var(--primitive-indigo-400)';
  }
  documents: DocRow[] = DOCUMENTS.map(d => ({ ...d }));
  /** Precomputed bar states per level (0–7) — keeps template bindings stable. */
  private readonly levelCells: Cell[][] = Array.from({ length: PERM_COLS.length + 1 }, (_, level) =>
    Array.from({ length: PERM_COLS.length }, (_, i) => ({ on: i < level, top: i === level - 1 })),
  );

  // ── State ─────────────────────────────────────────────────
  view: View = 'documents';
  sidebarCollapsed = false;

  rules: FileTypeRule[] = SEED_RULES.map(r => ({ ...r, types: [...r.types], groups: [...r.groups] }));
  private nextRuleId = SEED_RULES.length + 1;

  /** Pending edits per row. Key 0 is a new rule. */
  drafts: Record<number, RuleState> = {};
  /** Keys for unsaved new rules, counting down from -1 (saved rules use their real id). */
  private nextNewKey = -1;
  errors: Record<number, FieldErrors> = {};
  /** Open type/group picker, if any. */
  picker: { id: number; kind: FieldKind } | null = null;
  pickerQuery = '';
  /** Rule waiting for delete confirmation. */
  pendingDeleteKey: number | null = null;

  navItems: SidebarNavItem[] = [];

  constructor() {
    this.buildNav();
  }

  // ── Derived ───────────────────────────────────────────────

  get ruleCount(): number { return this.rules.length; }

  get hasDrafts(): boolean { return Object.keys(this.drafts).length > 0; }

  /** True when there is something to save: a new rule, or a saved rule whose values differ from its draft. */
  get hasChanges(): boolean {
    return Object.entries(this.drafts).some(([k, d]) => this.isDraftChanged(Number(k), d));
  }

  /**
   * Number of files the pending changes touch: every document whose type is covered
   * by a changed rule, before or after the change. Folders are not counted.
   */
  get changedFileCount(): number {
    const covered = new Set<string>();
    for (const [k, d] of Object.entries(this.drafts)) {
      const key = Number(k);
      if (!this.isDraftChanged(key, d)) continue;
      d.types.forEach(t => covered.add(t));
      this.rules.find(r => r.id === key)?.types.forEach(t => covered.add(t));
    }
    return this.documents.filter(doc =>
      !!doc.type && doc.type !== 'folder'
      && (DOC_TYPE_EXTENSIONS[doc.type] ?? []).some(t => covered.has(t))
    ).length;
  }

  /** A new rule always counts as a change; a saved rule counts only when its draft differs from it. */
  private isDraftChanged(key: number, d: RuleState): boolean {
    const rule = key < 0 ? undefined : this.rules.find(r => r.id === key);
    if (!rule) return true;
    return rule.enabled !== d.enabled
      || rule.level !== d.level
      || !sameItems(rule.types, d.types)
      || !sameItems(rule.groups, d.groups);
  }

  /** Drops edit drafts of saved rules that have no changes, so their rows leave edit state. */
  private discardUnchangedDrafts(): void {
    const kept: Record<number, RuleState> = {};
    let removed = false;
    for (const [k, d] of Object.entries(this.drafts)) {
      const key = Number(k);
      if (key > 0 && !this.isDraftChanged(key, d)) {
        removed = true;
        continue;
      }
      kept[key] = d;
    }
    if (removed) this.drafts = kept;
  }

  get breadcrumbs(): { id: string; label: string }[] {
    return this.view === 'documents'
      ? [{ id: 'permission', label: 'Permission' }, { id: 'documents', label: 'Documents' }]
      : [{ id: 'permission', label: 'Permission' }, { id: 'rules', label: 'File type rules' }];
  }

  get filteredCategories(): { label: string; types: string[] }[] {
    const q = this.pickerQuery.trim().toLowerCase();
    if (!q) return FILE_TYPE_CATEGORIES;
    return FILE_TYPE_CATEGORIES
      .map(c => ({ label: c.label, types: c.types.filter(t => t.toLowerCase().includes(q)) }))
      .filter(c => c.types.length > 0);
  }

  get filteredGroupOptions(): string[] {
    const q = this.pickerQuery.trim().toLowerCase();
    return q ? this.groupOptions.filter(g => g.toLowerCase().includes(q)) : this.groupOptions;
  }

  /** Rows for the rules table: the new draft (if any) on top, then the saved rules. */
  get tableRows(): TableRow[] {
    const rows: TableRow[] = [];
    const newKeys = Object.keys(this.drafts).map(Number).filter(k => k < 0).sort((a, b) => b - a);
    for (const key of newKeys) rows.push({ key, rule: null, editing: true });
    for (const rule of this.rules) {
      rows.push({ key: rule.id, rule, editing: !!this.drafts[rule.id] });
    }
    return rows;
  }

  /** Warning shown in version C when a pending change lowers access for existing files. */
  get lowerAccessWarning(): string | null {
    for (const rule of this.rules) {
      const d = this.drafts[rule.id];
      if (d && d.level < rule.level) {
        return `Lowering access updates existing files of ${rule.types.join(', ')} when you save.`;
      }
    }
    return null;
  }

  cells(level: number): Cell[] { return this.levelCells[level] ?? this.levelCells[0]; }

  /** Current values for a row: its draft if one exists, otherwise the saved rule. */
  stateOf(row: TableRow): RuleState {
    return this.drafts[row.key] ?? (row.rule as RuleState);
  }

  levelOf(row: TableRow): number { return this.stateOf(row).level; }

  /** Fields render as inputs only while the row is being edited. */
  inputMode(row: TableRow): boolean {
    return row.editing;
  }

  /** Clicking a saved rule row anywhere switches it to edit state (the draft copies its saved values). */
  enterEdit(row: TableRow): void {
    if (!row.rule || row.editing) return;
    this.ensure(row.key, row.rule);
  }

  /** Edit icon next to chips — only in C, only on rows that are not being edited. */
  pencilVisible(row: TableRow): boolean {
    return !row.editing && !!row.rule;
  }

  /** Permission segments respond to clicks in every remaining version. */
  isLive(row: TableRow): boolean {
    return true;
  }

  /** Permission dropdown (D): choosing a level sets the draft and closes the list. */
  pickLevel(row: TableRow, level: number, event: MouseEvent): void {
    event.stopPropagation();
    this.ensure(row.key, row.rule);
    this.patch(row.key, { level });
    this.picker = null;
  }

  trackRow = (_: number, row: TableRow): number => row.key;

  /** Manual override of a rule-managed document's permission level. */
  setDocLevel(doc: DocRow, level: number): void {
    if (!doc.ruleManaged) return;
    doc.level = level;
  }

  // ── Navigation ────────────────────────────────────────────

  private buildNav(): void {
    this.navItems = [
      { id: 'documents',   label: 'Documents',   icon: 'documents',       iconActive: 'documents-active' },
      { id: 'users',       label: 'Participants', icon: 'nav-participants', iconActive: 'nav-participants-active' },
      {
        id: 'permissions', label: 'Permissions', icon: 'nav-permissions', iconActive: 'nav-permissions-active',
        active: true, open: true,
        children: [
          { id: 'perm-documents', label: 'Documents', active: this.view === 'documents' },
          { id: 'perm-qa',        label: 'Q&A attachments' },
        ],
      },
      { id: 'reports',  label: 'Reports',    icon: 'nav-reports',  iconActive: 'nav-reports-active' },
      { id: 'settings', label: 'Settings',   icon: 'nav-settings', iconActive: 'nav-settings-active' },
      { id: 'recycle',  label: 'Recycle bin', icon: 'trash',       iconActive: 'trash' },
    ];
  }

  onNavItem(item: SidebarNavItem): void {
    if (item.id === 'permissions') this.setView('documents');
  }

  onSubNav(id: string): void {
    if (id === 'perm-documents') this.setView('documents');
  }

  setView(view: View): void {
    if (this.view === view) return;
    this.cancelAll();
    this.view = view;
    this.buildNav();
  }

  // ── Editing model ─────────────────────────────────────────

  private blank(): RuleState {
    return { enabled: true, types: [], groups: [], level: DEFAULT_LEVEL };
  }

  /** Create a draft for a row (copying its saved values) if it does not have one yet. */
  private ensure(key: number, rule: FileTypeRule | null): void {
    if (this.drafts[key]) return;
    const base = rule ?? this.blank();
    this.drafts = {
      ...this.drafts,
      [key]: { enabled: base.enabled, types: [...base.types], groups: [...base.groups], level: base.level },
    };
  }

  private patch(key: number, change: Partial<RuleState>): void {
    const current = this.drafts[key];
    if (!current) return;
    this.drafts = { ...this.drafts, [key]: { ...current, ...change } };
  }

  private clearError(key: number, field: keyof FieldErrors): void {
    if (this.errors[key]?.[field]) {
      this.errors = { ...this.errors, [key]: { ...this.errors[key], [field]: undefined } };
    }
  }

  /** Add is enabled once every unsaved new rule has its required fields (file types and groups) filled. */
  get canAddRule(): boolean {
    return Object.entries(this.drafts).every(([k, d]) => Number(k) >= 0 || (d.types.length > 0 && d.groups.length > 0));
  }

  addRule(): void {
    if (!this.canAddRule) return;
    // New rules get negative keys so several can be drafted at once; saving assigns real ids.
    this.ensure(this.nextNewKey--, null);
  }

  askDelete(key: number, event: MouseEvent): void {
    event.stopPropagation();
    this.pendingDeleteKey = key;
  }

  cancelDelete(): void {
    this.pendingDeleteKey = null;
  }

  confirmDelete(): void {
    const key = this.pendingDeleteKey;
    this.pendingDeleteKey = null;
    if (key === null) return;
    this.rules = this.rules.filter(r => r.id !== key);
    const remaining = { ...this.drafts };
    delete remaining[key];
    this.drafts = remaining;
    this.toast.show({ variant: 'info', message: 'File type rule deleted' });
  }

  onLevelClick(row: TableRow, level: number, event: MouseEvent): void {
    event.stopPropagation();
    if (!this.isLive(row)) return;
    this.ensure(row.key, row.rule);
    this.patch(row.key, { level });
  }

  permIcon(level: number): FvdrIconName {
    return PERM_ICONS[level];
  }

  openPicker(row: TableRow, kind: FieldKind): void {
    if (!this.isLive(row) && !row.editing) return;
    this.ensure(row.key, row.rule);
    if (this.picker && this.picker.id === row.key && this.picker.kind === kind) {
      this.picker = null;
    } else {
      this.picker = { id: row.key, kind };
      this.pickerQuery = '';
    }
  }

  isPicker(row: TableRow, kind: FieldKind): boolean {
    return this.picker?.id === row.key && this.picker.kind === kind;
  }

  removeChip(row: TableRow, kind: FieldKind, value: string, event: MouseEvent): void {
    event.stopPropagation();
    this.ensure(row.key, row.rule);
    const current = this.drafts[row.key];
    if (kind === 'types') {
      this.patch(row.key, { types: current.types.filter(t => t !== value) });
    } else {
      this.patch(row.key, { groups: current.groups.filter(g => g !== value) });
    }
  }

  isTypeSelected(key: number, type: string): boolean {
    return !!this.drafts[key]?.types.includes(type);
  }

  allTypesOf(key: number, types: string[]): boolean {
    return types.length > 0 && types.every(t => this.isTypeSelected(key, t));
  }

  someTypesOf(key: number, types: string[]): boolean {
    return types.some(t => this.isTypeSelected(key, t)) && !this.allTypesOf(key, types);
  }

  toggleType(key: number, type: string): void {
    const current = this.drafts[key];
    if (!current) return;
    const list = current.types;
    this.patch(key, { types: list.includes(type) ? list.filter(t => t !== type) : [...list, type] });
    this.clearError(key, 'types');
  }

  toggleCategory(key: number, types: string[], checked: boolean): void {
    const current = this.drafts[key];
    if (!current) return;
    const rest = current.types.filter(t => !types.includes(t));
    this.patch(key, { types: checked ? [...rest, ...types] : rest });
    this.clearError(key, 'types');
  }

  isGroupSelected(key: number, group: string): boolean {
    return !!this.drafts[key]?.groups.includes(group);
  }

  toggleGroup(key: number, group: string): void {
    const current = this.drafts[key];
    if (!current) return;
    const list = current.groups;
    if (group === ALL_GROUPS) {
      this.patch(key, { groups: list.includes(ALL_GROUPS) ? [] : [ALL_GROUPS] });
    } else {
      const without = list.filter(g => g !== ALL_GROUPS);
      this.patch(key, { groups: without.includes(group) ? without.filter(g => g !== group) : [...without, group] });
    }
    this.clearError(key, 'groups');
  }

  cancelAll(): void {
    this.drafts = {};
    this.errors = {};
    this.picker = null;
  }

  saveAll(): void {
    const keys = Object.keys(this.drafts).map(Number);
    if (!keys.length) return;

    const nextErrors: Record<number, FieldErrors> = {};
    for (const key of keys) {
      const d = this.drafts[key];
      const e: FieldErrors = {};
      if (!d.types.length) e.types = 'Choose at least one file type';
      if (!d.groups.length) e.groups = 'Choose at least one group';
      if (e.types || e.groups) nextErrors[key] = e;
    }
    this.errors = nextErrors;
    if (Object.keys(nextErrors).length) return;

    let rules = this.rules;
    for (const key of keys) {
      const d = this.drafts[key];
      const values: RuleState = { enabled: d.enabled, types: [...d.types], groups: [...d.groups], level: d.level };
      if (key < 0) {
        rules = [{ id: this.nextRuleId++, ...values }, ...rules];
      } else {
        rules = rules.map(r => (r.id === key ? { ...r, ...values } : r));
      }
    }
    this.rules = rules;

    this.toast.show({
      variant: 'success',
      message: keys.length === 1
        ? 'File type rule saved. Existing files were updated.'
        : `${keys.length} file type rules saved. Existing files were updated.`,
    });
    this.cancelAll();
  }

  // ── Outside click / Escape close pickers and menus ────────

  @HostListener('document:mousedown', ['$event'])
  onDocMouseDown(e: MouseEvent): void {
    const target = e.target as Element | null;
    if (this.picker && !target?.closest?.('.picker, .field, .perm-trigger')) this.picker = null;
    if (!target?.closest?.('.tbl-row')) this.discardUnchangedDrafts();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.picker = null;
  }

  ngOnInit(): void { this.tracker.trackPageView(SLUG); }
  ngOnDestroy(): void { this.tracker.destroyListeners(); }
}
