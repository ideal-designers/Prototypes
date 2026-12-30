import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, EventEmitter, HostListener, OnDestroy, OnInit, Output, ViewChild, inject } from '@angular/core';
import { BrPdfService } from './br-pdf.service';
import { BrColsDirective, BrCol } from './br-cols.directive';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BreadcrumbItem, DS_COMPONENTS, DroplistItem, TabItem, ToastService } from '../../shared/ds';
import type { StatusChipPick } from '../../shared/ds';
import { AUTO_USER, BrStore, HistItem, MarkCat, MarkWord, Run } from './br-store.service';
import { BrRulesComponent } from './br-rules.component';
import { BrStatusComponent } from './br-status.component';
import { BrTrayComponent } from './br-tray.component';
import { Memo, StartRequest, ViewRequest } from './br-types';
import {
  CATEGORY_LABEL, DocNode, MarkKind, NODES, PII_CATEGORIES, PiiCategory, RuleSet, STATUS_LABEL, StView, childrenOf, emptyRules, fileIconOf, filesUnder, nodeById, pathOf, sameRules,
} from './bulk-redaction.data';

type View = 'empty' | 'files' | 'rules' | 'main';
type Tab = 'documents' | 'marks' | 'runs';
type DocFilter = 'draft' | 'ready' | 'reviewed' | 'applied' | 'none';
type ColKey = 'status' | 'marks' | 'templates' | 'last' | 'added' | 'pages' | 'exceptions';
type ActId = 'apply' | 'unredact' | 'review' | 'redact' | 'status' | 'history';
interface Row { node: DocNode; level: number; hasKids: boolean }
interface Act { id: ActId; label: string; icon: 'check' | 'undo' | 'eye' | 'redact' | 'edit' | 'clock' }
type Drawer =
  | { kind: 'marks'; title: string; markKind: MarkKind; text: string | null }
  | { kind: 'history'; title: string; nodeId: string }
  | { kind: 'run'; title: string; runId: string };

const DRAWER_W = 440;

const WORDS: [PiiCategory, RegExp][] = [
  ['personal-name', /\b(names?|person|people|individuals?|employees?)\b/], ['address', /\b(address(es)?|location|street)\b/],
  ['date-time', /\b(dates?|times?|birthdays?|birth)\b/], ['email', /\be-?mails?\b/], ['phone', /\b(phones?|telephones?|mobiles?)\b/],
  ['iban', /\b(iban|bank|accounts?|payments?|financial)\b/], ['ssn', /\b(ssn|social security|tax ids?)\b/],
  ['passport', /\b(passports?|id cards?|id documents?)\b/], ['signature', /\bsignatures?\b/],
];
/** Prototype stand-in for "describe what to redact": category words pick categories, quoted text becomes a term or (after except/not) an exception. */
function suggestRules(text: string): RuleSet {
  const low = text.toLowerCase();
  const out = emptyRules();
  const all = /\b(everything|all (the )?(personal|pii|sensitive)|pii|personal data|sensitive)\b/.test(low);
  out.categories = PII_CATEGORIES.map(c => c.id).filter(id => all || WORDS.find(w => w[0] === id)![1].test(low.replace(/["“'‘][^"”'’]+["”'’]/g, ' ')));
  for (const m of text.matchAll(/["“'‘]([^"”'’]+)["”'’]/g)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 28), m.index).toLowerCase();
    const list = /(except|exclud|but not|don['’]?t|do not|without|keep|leave)/.test(before) ? out.doNotRedact : out.keywords;
    if (!list.includes(m[1].trim())) list.push(m[1].trim());
  }
  return out;
}
const COLS: { id: ColKey; label: string; width: string; locked?: boolean }[] = [
  { id: 'status', label: 'Status', width: '200px', locked: true }, { id: 'marks', label: 'Marks', width: '90px' },
  { id: 'templates', label: 'Source', width: '280px' }, { id: 'last', label: 'Last run', width: '120px' },
  { id: 'pages', label: 'Pages with marks', width: '150px' },
];
/** Column widths (px) — the rules of the column-resize pattern: every column has a default, a minimum and a maximum. */
const COL_W: Record<string, { def: number; min: number; max: number }> = {
  name: { def: 320, min: 192, max: 752 }, status: { def: 212, min: 172, max: 352 }, marks: { def: 112, min: 102, max: 232 },
  templates: { def: 292, min: 192, max: 552 }, last: { def: 162, min: 132, max: 272 }, pages: { def: 172, min: 142, max: 292 },
};
/** With the side drawer open the table keeps only its core columns. */
const COMPACT_COLS = ['status', 'marks'];
const COLS_KEY = 'fvdr-bulk-redaction:col-widths-v2';
const MARK_COLS = [{ id: 'mark', label: 'Mark', locked: true }, { id: 'status', label: 'Status', locked: true }, { id: 'docs', label: 'Documents' }, { id: 'added', label: 'Added on' }];

/**
 * Redaction › Redactions — the only concept now (Figma "Bulk redaction — Final flow").
 * Empty state → New redaction wizard (Add files → Add redaction rules) → two tabs: Documents (status per document) and
 * Marks (every mark grouped by text). Side drawers show a mark's documents and a row's templates history.
 */
@Component({
  selector: 'fvdr-br-redaction-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ...DS_COMPONENTS, BrRulesComponent, BrTrayComponent, BrStatusComponent, BrColsDirective],
  template: `
    <!-- ═══ Empty state ═══ -->
    <div class="empty" *ngIf="view === 'empty'">
      <h2 class="empty__title">You have no redacted documents yet</h2>
      <p class="empty__sub">Add files and folders to detect and redact sensitive information</p>
      <ol class="steps">
        <li class="steps__i"><img class="steps__img" src="assets/redaction/add-files.svg" alt="" />
          <b><span class="steps__n">1</span>Add files</b><small>Select files and folders you want to redact</small></li>
        <li class="steps__arrow" aria-hidden="true"><img src="assets/redaction/arrow-a.svg" alt="" /></li>
        <li class="steps__i"><img class="steps__img" src="assets/redaction/redaction-rules.svg" alt="" />
          <b><span class="steps__n">2</span>Add redaction rules</b><small>Select the type of information to redact</small></li>
        <li class="steps__arrow" aria-hidden="true"><img src="assets/redaction/arrow-b.svg" alt="" /></li>
        <li class="steps__i"><img class="steps__img" src="assets/redaction/preview-apply.svg" alt="" />
          <b><span class="steps__n">3</span>Preview and apply</b><small>Preview and apply your redaction marks</small></li>
      </ol>
      <fvdr-btn label="New redaction" variant="primary" iconName="plus" (clicked)="startWizard()"></fvdr-btn>
    </div>

    <!-- Batch tray -->
    <fvdr-br-tray *ngIf="trayOpen && store.batch && view === 'main'" (dismissed)="trayOpen = false" (review)="openViewer($event, 0, true)"></fvdr-br-tray>

    <!-- ═══ New redaction wizard ═══ -->
    <div class="wiz" *ngIf="view === 'files' || view === 'rules'">
      <div class="stepper" *ngIf="!fromDocs">
        <ng-container>
        <span class="stepper__s" [class.stepper__s--on]="view === 'files'" [class.stepper__s--done]="view === 'rules'">
          <span class="stepper__n"><fvdr-icon *ngIf="view === 'rules'" name="check"></fvdr-icon><ng-container *ngIf="view === 'files'">1</ng-container></span>Add files</span>
        <span class="stepper__line"></span>
        <span class="stepper__s" [class.stepper__s--on]="view === 'rules'"><span class="stepper__n">2</span>Add redaction rules</span>
        </ng-container>
        <span class="grow"></span>
        <a class="learn">Learn more <fvdr-icon name="link"></fvdr-icon></a>
      </div>

      <!-- Step 1 -->
      <div class="wiz__body" *ngIf="view === 'files'">
        <div class="trow trow--root" [class.trow--sel]="allSelected">
          <span class="tchev"></span>
          <fvdr-checkbox [checked]="allSelected" [indeterminate]="someSelected && !allSelected" (checkedChange)="toggleAll($event)" aria-label="Select everything"></fvdr-checkbox>
          <span class="badge">PA</span><span class="tname">Project Alpha</span>
        </div>
        <div class="trow" *ngFor="let r of pickRows; trackBy: trackRow" [class.trow--sel]="isChecked(r.node)" [style.padding-left.px]="r.level * 24">
          <button type="button" class="tchev tchev--btn" *ngIf="r.hasKids" [attr.aria-label]="open.has(r.node.id) ? 'Collapse' : 'Expand'"
                  (click)="toggleOpen(r.node.id)"><fvdr-icon [name]="open.has(r.node.id) ? 'chevron-down' : 'chevron-right'"></fvdr-icon></button>
          <span class="tchev" *ngIf="!r.hasKids"></span>
          <fvdr-checkbox [checked]="isChecked(r.node)" [indeterminate]="isPartial(r.node)" (checkedChange)="toggleNode(r.node, $event)"></fvdr-checkbox>
          <fvdr-file-icon [type]="icon(r.node)"></fvdr-file-icon>
          <span class="tidx">{{ r.node.index }}</span><span class="tname">{{ r.node.name }}</span>
          <!-- redaction applied: the file shows a "redacted" icon, a folder shows how many of its files are redacted -->
          <ng-container *ngIf="redactedOf(r.node) as rd">
            <span class="rdc" *ngIf="r.node.kind === 'folder' && rd.total" [class.rdc--zero]="!rd.done" [fvdrTooltip]="rd.done + '/' + rd.total + ' redacted'" tooltipPosition="top">
              <fvdr-icon name="redacted-area"></fvdr-icon>{{ rd.done }}/{{ rd.total }}</span>
            <span class="rdc rdc--file" *ngIf="r.node.kind === 'file' && rd.done" fvdrTooltip="Redacted" tooltipPosition="top"><fvdr-icon name="redacted-area"></fvdr-icon></span>
          </ng-container>
        </div>
      </div>

      <!-- Step 2 -->
      <!-- Step 2 starts with a fork: describe what to redact (rules are suggested), or choose everything by hand -->
      <div class="fork" *ngIf="view === 'rules' && rulesMode === 'fork'">
        <span class="fork__logo"><fvdr-icon name="vdr-mark"></fvdr-icon></span>
        <h2 class="fork__title">Describe what to redact</h2>
        <p class="fork__sub">Redaction rules are suggested for you to review before detection starts</p>
        <div class="fork__chips">
          <button type="button" class="fork__chip" *ngFor="let e of promptExamples" (click)="prompt = e">{{ e }}</button>
        </div>
        <div class="fork__box" [class.fork__box--busy]="thinking">
          <div class="fork__field">
            <input class="fork__in" type="text" [(ngModel)]="prompt" placeholder="Describe what to redact" aria-label="Describe what to redact"
                   [disabled]="thinking" (keydown.enter)="submitPrompt()" />
            <button type="button" class="fork__send" [class.fork__send--on]="prompt.trim() && !thinking" [disabled]="!prompt.trim() || thinking"
                    aria-label="Suggest rules" (click)="submitPrompt()"><fvdr-icon [name]="thinking ? 'spinner' : 'arrow-up'"></fvdr-icon></button>
          </div>
        </div>
        <div class="fork__or"><span>or</span></div>
        <fvdr-btn label="Choose manually" variant="secondary" iconName="edit" (clicked)="chooseManually()"></fvdr-btn>
      </div>

      <div class="wiz__body wiz__body--rules" [class.wiz__body--solo]="fromDocs" *ngIf="view === 'rules' && rulesMode === 'edit'">
        <fvdr-inline-message *ngIf="fromPrompt" class="fork__note" variant="info" size="m"
          text="These rules are suggested from your description. Review and adjust them before you start detection."></fvdr-inline-message>
        <fvdr-br-rules #rulesCmp picker="dropdown" chipSize="S" label="Templates" saveMode="modal" [(rules)]="rules" [(templateId)]="templateId" (manageTemplates)="manageTemplates.emit()"></fvdr-br-rules>
      </div>

      <footer class="foot">
        <ng-container *ngIf="view === 'files'">
          <fvdr-btn label="Cancel" variant="secondary" (clicked)="cancelWizard()"></fvdr-btn>
          <fvdr-btn label="Next" variant="primary" (clicked)="next()"></fvdr-btn>
          <fvdr-checkbox *ngIf="pickedFolders > 0" label="Automatically detect marks in new files added to selected folders" [(ngModel)]="autoDetect"></fvdr-checkbox>
        </ng-container>
        <ng-container *ngIf="view === 'rules'">
          <fvdr-btn *ngIf="!fromDocs" label="Back" variant="secondary" (clicked)="backFromRules()"></fvdr-btn>
          <fvdr-btn *ngIf="fromDocs" label="Cancel" variant="secondary" (clicked)="cancelWizard()"></fvdr-btn>
          <ng-container *ngIf="rulesMode === 'edit'">
          <fvdr-btn *ngIf="!templateId" label="Save as template" variant="secondary" (clicked)="saveAsTemplate()"></fvdr-btn>
          <!-- Template changed (3.7–3.9): Update the template, or save the rules as a new one -->
          <span class="savemenu" *ngIf="templateModified" (click)="$event.stopPropagation()">
            <fvdr-btn label="Save template" variant="secondary" (clicked)="saveMenu = !saveMenu"></fvdr-btn>
            <div class="savemenu__panel" *ngIf="saveMenu" role="menu">
              <button type="button" class="savemenu__opt" role="menuitem" (click)="saveMenu = false; confirmUpdate = true">Update template</button>
              <button type="button" class="savemenu__opt" role="menuitem" (click)="saveMenu = false; rulesCmp.openSave()">Save as new template</button>
            </div>
          </span>
          <fvdr-btn label="Start detection" variant="primary" (clicked)="start()"></fvdr-btn>
          <fvdr-checkbox *ngIf="fromDocs && pickedFolders > 0" label="Automatically detect marks in new files added to selected folders" [(ngModel)]="autoDetect"></fvdr-checkbox>
          </ng-container>
        </ng-container>
      </footer>
    </div>

    <!-- ═══ Redactions: Documents / Marks ═══ -->
    <div class="page" [class.page--drawer]="!!drawer" [class.page--sel]="selCount > 0" *ngIf="view === 'main'">
      <div class="col">
        <fvdr-tabs class="tabs" [tabs]="tabs" [activeId]="tab" (tabChange)="setTab($any($event))"></fvdr-tabs>

        <div class="body" [class.body--fit]="tab === 'documents'" *ngIf="vm as v">
          <div class="tools" #tools >
            <fvdr-btn label="New redaction" variant="primary" iconName="plus" (clicked)="startWizard()"></fvdr-btn>

            <!-- Documents: actions of the selected (or menu-opened) rows -->
            <ng-container *ngIf="tab === 'documents' && v.acts.length">
              <ng-container *ngIf="actMode === 'full'">
                <ng-container *ngFor="let a of v.acts; trackBy: trackAct">
                  <fvdr-btn *ngIf="a.id !== 'status'" [label]="a.label" variant="secondary" [iconName]="a.icon" (clicked)="runAct(a.id)"></fvdr-btn>
                  <span class="chg" *ngIf="a.id === 'status'" (click)="$event.stopPropagation()">
                    <fvdr-btn [label]="a.label" variant="secondary" (clicked)="statusOpen = !statusOpen"></fvdr-btn>
                    <div class="chg__menu" *ngIf="statusOpen" role="listbox">
                      <div class="chg__opt" *ngFor="let o of statusMenu" role="option" tabindex="0" (click)="bulkStatus(o.id)" (keydown.enter)="bulkStatus(o.id)">
                        <span class="chg__dot chg__dot--{{ o.id }}"></span>{{ o.label }}
                      </div>
                    </div>
                  </span>
                </ng-container>
              </ng-container>
              <!-- one action that does not fit → icon button with a tooltip; two or more → More -->
              <ng-container *ngIf="actMode === 'icon'">
                <span class="chg" (click)="$event.stopPropagation()">
                  <fvdr-btn variant="secondary" [iconName]="v.acts[0].icon" [iconOnly]="true" [ariaLabel]="v.acts[0].label" (clicked)="v.acts[0].id === 'status' ? statusOpen = !statusOpen : runAct(v.acts[0].id)"></fvdr-btn>
                  <div class="chg__menu" *ngIf="statusOpen && v.acts[0].id === 'status'" role="listbox">
                    <div class="chg__opt" *ngFor="let o of statusMenu" role="option" tabindex="0" (click)="bulkStatus(o.id)"><span class="chg__dot chg__dot--{{ o.id }}"></span>{{ o.label }}</div>
                  </div>
                </span>
              </ng-container>
              <span class="chg" *ngIf="actMode === 'more'" (click)="$event.stopPropagation()">
                <fvdr-btn variant="secondary" iconName="more" [iconOnly]="true" ariaLabel="More" [noTooltip]="true" (clicked)="actMenu = !actMenu"></fvdr-btn>
                <fvdr-droplist *ngIf="actMenu" class="chg__drop" [items]="moreItems(v.acts)" [minWidth]="200" (itemClick)="onActMenu($event)"></fvdr-droplist>
              </span>
            </ng-container>

            <!-- Marks: the same two actions for a selected mark or category -->
            <ng-container *ngIf="tab === 'marks' && markSel.size">
              <fvdr-btn label="Apply" variant="secondary" iconName="check" (clicked)="applySelectedMarks()"></fvdr-btn>
              <fvdr-btn label="Delete from all files" variant="secondary" iconName="delete" (clicked)="askDelete()"></fvdr-btn>
              <fvdr-btn label="Add to exceptions" variant="secondary" iconName="eye-slash" (clicked)="askExceptions()"></fvdr-btn>
            </ng-container>

            <span class="sel" *ngIf="selCount">Selected: {{ selCount }}</span>
            <span class="grow"></span>
            <fvdr-input class="search" placeholder="Search" iconLeft="search" size="m" [(ngModel)]="query"></fvdr-input>
          </div>

          <!-- Quick filters: by document status / by mark status -->
          <div class="chips" *ngIf="tab === 'documents'">
            <fvdr-filter-btn label="Draft" size="S" color="stone" [showIcon]="false" [showStatus]="true" [showCounter]="true" [counter]="'' + v.counts.draft" [selected]="docFilter === 'draft'" (clicked)="toggleFilter('draft')"></fvdr-filter-btn>
            <fvdr-filter-btn label="Ready for review" size="S" color="orange" [showIcon]="false" [showStatus]="true" [showCounter]="true" [counter]="'' + v.counts.ready" [selected]="docFilter === 'ready'" (clicked)="toggleFilter('ready')"></fvdr-filter-btn>
            <fvdr-filter-btn label="Reviewed" size="S" color="purple" [showIcon]="false" [showStatus]="true" [showCounter]="true" [counter]="'' + v.counts.reviewed" [selected]="docFilter === 'reviewed'" (clicked)="toggleFilter('reviewed')"></fvdr-filter-btn>
            <fvdr-filter-btn label="Applied" size="S" color="default" [showIcon]="false" [showStatus]="true" [showCounter]="true" [counter]="'' + v.counts.applied" [selected]="docFilter === 'applied'" (clicked)="toggleFilter('applied')"></fvdr-filter-btn>
            <fvdr-filter-btn label="No marks" size="S" [showIcon]="false" [showCounter]="true" [counter]="'' + v.counts.none" [selected]="docFilter === 'none'" (clicked)="toggleFilter('none')"></fvdr-filter-btn>
            <span class="grow"></span>
          </div>
          <div class="chips" *ngIf="tab === 'marks'">
            <fvdr-filter-btn label="Draft" size="S" color="stone" [showIcon]="false" [showStatus]="true" [showCounter]="true" [counter]="'' + v.mcounts.draft" [selected]="markFilter === 'draft'" (clicked)="markFilter = markFilter === 'draft' ? null : 'draft'"></fvdr-filter-btn>
            <fvdr-filter-btn label="Applied" size="S" color="default" [showIcon]="false" [showStatus]="true" [showCounter]="true" [counter]="'' + v.mcounts.applied" [selected]="markFilter === 'applied'" (clicked)="markFilter = markFilter === 'applied' ? null : 'applied'"></fvdr-filter-btn>
          </div>

          <!-- ───────── Documents tab ───────── -->
          <div class="tbl tbl--docs" *ngIf="tab === 'documents'" [class.is-col-resizing]="!!resizingCol">
           <div class="tbl__in">
            <div class="grid grid--head" [style.grid-template-columns]="gridCols">
              <span><fvdr-checkbox [checked]="v.allChecked" [indeterminate]="checked.size > 0 && !v.allChecked" (checkedChange)="checkAll($event, v)"></fvdr-checkbox></span>
              <span class="h h--rs" [class.th-hover]="hoverCol?.id === 'name'" [class.th-active]="resizingCol === 'name'"
                    (mouseenter)="colEnter($event, 'name')" (mouseleave)="colLeave()">Name
                <ng-container *ngTemplateOutlet="rsHandle; context: { id: 'name', label: 'Name' }"></ng-container></span>
              <span class="h h--rs" *ngFor="let c of shownCols" [class.th-hover]="hoverCol?.id === c.id" [class.th-active]="resizingCol === c.id"
                    (mouseenter)="colEnter($event, c.id)" (mouseleave)="colLeave()">{{ c.label }}
                <ng-container *ngTemplateOutlet="rsHandle; context: { id: c.id, label: c.label }"></ng-container></span>
              <span></span>
              <span class="h h--end" (click)="$event.stopPropagation()">
                <button type="button" class="ico" fvdrTooltip="Column settings" (click)="colsOpen = !colsOpen"><fvdr-icon name="column-settings"></fvdr-icon></button>
                <div class="cols" *ngIf="colsOpen">
                  <label class="cols__i" *ngFor="let c of allCols"><fvdr-checkbox [label]="c.label" [checked]="colsOn[c.id]" [disabled]="!!c.locked" (checkedChange)="colsOn[c.id] = $event"></fvdr-checkbox></label>
                </div>
              </span>
            </div>

            <ng-container *ngIf="v.fresh.length">
              <div class="newhead"><span>New</span><i></i></div>
              <div class="newsec">
                <ng-container *ngFor="let r of v.fresh; trackBy: trackRow"><ng-container *ngTemplateOutlet="docRow; context: { r: r }"></ng-container></ng-container>
              </div>
              <div class="newline"></div>
            </ng-container>
            <ng-container *ngFor="let r of v.rest; trackBy: trackRow"><ng-container *ngTemplateOutlet="docRow; context: { r: r }"></ng-container></ng-container>
            <p class="none" *ngIf="!v.fresh.length && !v.rest.length">Nothing matches this filter.</p>

            <ng-container *ngIf="hoverCol as hc">
              <div class="colline" [class.colline--on]="resizingCol === hc.id" [style.left.px]="hc.left" [style.height.px]="hc.height"></div>
              <div class="colline" [class.colline--on]="resizingCol === hc.id" [style.left.px]="hc.left + hc.width" [style.height.px]="hc.height"></div>
            </ng-container>
           </div>
          </div>

          <!-- ───────── Runs tab: every bulk redaction run ───────── -->
          <div class="tbl tbl--runs" *ngIf="tab === 'runs'" [brCols]="runCols" brColsKey="runs-v1" [brColsLead]="0" [brColsTailPx]="48" [brColsVisible]="drawer ? ['run', 'template', 'status', 'files', 'marks'] : null">
            <div class="grid grid--head grid--runs">
              <span class="h">Run</span><span class="h">Template</span><span class="h">Status</span><span class="h">Files</span><span class="h">Marks</span><span class="h">Started</span><span class="h">Started by</span><span></span><span class="h h--end"></span>
            </div>
            <div class="grid grid--row grid--runs" *ngFor="let ru of runRows(); trackBy: trackTl" [class.grid--on]="tplPop === 'run:' + ru.id || isDrawerRun(ru)" (click)="openRunDrawer(ru)">
              <span class="rname">Run {{ ru.seq }}</span>
              <!-- the template chip opens what the template contains -->
              <span class="tpls" (click)="$event.stopPropagation()">
                <button type="button" class="tpl" (click)="tplPop = tplPop === 'run:' + ru.id ? null : 'run:' + ru.id"><fvdr-chip [label]="ru.templateName" variant="indigo" size="m"></fvdr-chip></button>
                <div class="tplpop" *ngIf="tplPop === 'run:' + ru.id" role="dialog">
                  <div class="tplpop__blk">
                    <div class="run__chips">
                      <fvdr-chip *ngFor="let c of runCats(ru.rules)" [label]="c" variant="indigo" size="m"></fvdr-chip>
                      <fvdr-chip *ngIf="ru.rules.doNotRedact.length" [label]="ru.rules.doNotRedact.length + (ru.rules.doNotRedact.length === 1 ? ' exception' : ' exceptions')" variant="orange" size="m"></fvdr-chip>
                      <fvdr-chip *ngIf="ru.rules.keywords.length" [label]="ru.rules.keywords.length + (ru.rules.keywords.length === 1 ? ' term' : ' terms')" variant="indigo" size="m"></fvdr-chip>
                      <small class="tplpop__none" *ngIf="!ru.rules.categories.length && !ru.rules.keywords.length">No rules</small>
                    </div>
                    <button type="button" class="tplpop__link" *ngIf="store.template(ru.templateId)" (click)="tplPop = null; manageTemplates.emit()">Manage this template<fvdr-icon name="arrow-right"></fvdr-icon></button>
                  </div>
                </div>
              </span>
              <span><fvdr-chip *ngIf="runBusy(ru); else done" label="In progress" variant="grey" size="m"></fvdr-chip>
                <ng-template #done><fvdr-chip label="Completed" variant="green" size="m"></fvdr-chip></ng-template></span>
              <span class="marks"><button type="button" class="cnt" [fvdrTooltip]="'Show the ' + (ru.files.length === 1 ? 'file' : 'files')" tooltipPosition="top" (click)="$event.stopPropagation(); openRunDrawer(ru)"><span class="mk">{{ ru.files.length }}</span></button></span>
              <span class="marks"><span class="mk">{{ runMarks(ru) }}</span></span>
              <span class="upd">{{ store.runWhen(ru) }}</span>
              <span class="upd">{{ ru.user }}</span>
              <span></span><span></span>
            </div>
            <p class="none" *ngIf="!runRows().length">{{ query ? 'Nothing matches your search.' : 'No runs yet. Start a redaction to see it here.' }}</p>
          </div>

          <!-- ───────── Marks tab ───────── -->
          <div class="tbl" *ngIf="tab === 'marks'" [brCols]="markCols" brColsKey="marks-v1" [brColsLead]="1" [brColsLeadPx]="32" [brColsTailPx]="48" [brColsVisible]="drawer ? ['mark', 'status', 'docs'] : null">
            <div class="grid grid--head grid--marks">
              <span><fvdr-checkbox [checked]="v.cats.length > 0 && markSel.size === v.cats.length" [indeterminate]="markSel.size > 0 && markSel.size < v.cats.length" (checkedChange)="markCheckAll($event, v.cats)"></fvdr-checkbox></span>
              <span class="h"><button type="button" class="exp" [fvdrTooltip]="v.cats.length && openCats.size === v.cats.length ? 'Collapse all' : 'Expand all'" (click)="toggleCatsAll(v.cats)"><fvdr-icon name="expand"></fvdr-icon></button>Mark</span>
              <span class="h">Status</span><span class="h">Documents</span><span class="h">Added on</span>
              <span></span><span></span>
            </div>
            <ng-container *ngIf="v.freshCats as fc">
              <ng-container *ngIf="fc.length">
                <div class="newhead"><span>New</span><i></i></div>
                <div class="newsec">
                  <ng-container *ngFor="let c of fc; trackBy: trackCat"><ng-container *ngTemplateOutlet="catRow; context: { c: c, force: true }"></ng-container></ng-container>
                </div>
                <div class="newline"></div>
              </ng-container>
              <ng-container *ngFor="let c of v.cats; trackBy: trackCat"><ng-container *ngIf="!c.fresh"><ng-container *ngTemplateOutlet="catRow; context: { c: c, force: false }"></ng-container></ng-container></ng-container>
            </ng-container>
            <p class="none" *ngIf="!v.cats.length">No marks yet.</p>
          </div>

        </div>
      </div>

      <!-- Side drawer: pushes the page, never covers it -->
      <aside class="drawer" [style.width.px]="drawer ? drawerW : 0" [attr.aria-hidden]="!drawer">
        <div class="drawer__in" [style.width.px]="drawerW" *ngIf="drawerShown as d">
          <div class="drawer__head">
            <button type="button" class="ico" aria-label="Close" (click)="closeDrawer()"><fvdr-icon name="close"></fvdr-icon></button>
            <span class="drawer__title">{{ d.title }}</span>
          </div>
          <div class="drawer__body">
            <!-- 7.6 Documents of a mark -->
            <ng-container *ngIf="d.kind === 'run'">
              <p class="drawer__sub">{{ runFiles(d).length }} {{ runFiles(d).length === 1 ? 'document' : 'documents' }}</p>
              <button type="button" class="dr" *ngFor="let id of runFiles(d); trackBy: trackFile" (click)="openViewer([id], 0)">
                <fvdr-file-icon class="dr__ico" [type]="icon(node(id))"></fvdr-file-icon>
                <span class="dr__txt">
                  <b class="dr__name">{{ node(id).name }}</b>
                  <small class="dr__path">{{ path(id) }}</small>
                  <span class="dr__chips"><fvdr-br-status [v]="store.docView(id)" [readonly]="true"></fvdr-br-status>
                    <span class="mk">{{ store.marks(id).length }} {{ store.marks(id).length === 1 ? 'mark' : 'marks' }}</span></span>
                </span>
                <fvdr-icon name="chevron-right" class="dr__go"></fvdr-icon>
              </button>
            </ng-container>
            <ng-container *ngIf="d.kind === 'marks'">
              <p class="drawer__sub">{{ markDocs(d).length }} {{ markDocs(d).length === 1 ? 'document' : 'documents' }}</p>
              <button type="button" class="dr" *ngFor="let x of markDocs(d); trackBy: trackDoc" (click)="openViewer([x.docId], 0)">
                <fvdr-file-icon class="dr__ico" [type]="icon(node(x.docId))"></fvdr-file-icon>
                <span class="dr__txt">
                  <b class="dr__name">{{ node(x.docId).name }}</b>
                  <small class="dr__path">{{ path(x.docId) }}</small>
                  <span class="dr__chips"><fvdr-br-status [v]="store.docView(x.docId)" [readonly]="true"></fvdr-br-status>
                    <span class="mk">{{ x.n }} {{ x.n === 1 ? 'mark' : 'marks' }}</span></span>
                </span>
                <fvdr-icon name="chevron-right" class="dr__go"></fvdr-icon>
              </button>
            </ng-container>
            <!-- 5.6 History of a folder or file: template runs, editing sessions, apply / unredact, statuses, auto-detect -->
            <ng-container *ngIf="d.kind === 'history'">
              <fvdr-inline-message class="tl__note" variant="info" size="s"
                text="Here you see status changes and applied templates. Manual marks are shown only in the full report."></fvdr-inline-message>
              <div class="tl">
                <ng-container *ngFor="let row of timeline(d.nodeId); trackBy: trackTl">
                  <button type="button" class="tl__group" *ngIf="row.group" (click)="toggleGroup(row.id)">
                    <span class="tl__mark tl__mark--sm"><fvdr-icon [name]="openGroups.has(row.id) ? 'chevron-down' : 'chevron-right'"></fvdr-icon></span>
                    <b>{{ row.items.length }} editing sessions</b>
                  </button>
                  <ng-container *ngIf="row.group ? openGroups.has(row.id) : true">
                    <div class="tl__item" *ngFor="let it of row.items; trackBy: trackItem" [class.tl__item--nested]="row.group">
                      <span class="tl__mark" [class.tl__mark--soft]="it.kind === 'edit'"><fvdr-icon [name]="histIcon(it.kind)"></fvdr-icon></span>
                      <div class="tl__body">
                        <b class="tl__title">{{ histTitle(it) }}</b>
                        <small class="tl__doc" *ngIf="it.docId && node(d.nodeId).kind === 'folder'">{{ node(it.docId).name }}</small>
                        <ng-container *ngIf="it.run as r">
                          <div class="run__chips">
                            <fvdr-chip *ngFor="let c of runCats(r.rules)" [label]="c" variant="indigo" size="m"></fvdr-chip>
                            <fvdr-chip *ngIf="r.rules.doNotRedact.length" [label]="r.rules.doNotRedact.length + (r.rules.doNotRedact.length === 1 ? ' exception' : ' exceptions')" variant="orange" size="m"></fvdr-chip>
                            <fvdr-chip *ngIf="r.rules.keywords.length" [label]="r.rules.keywords.length + (r.rules.keywords.length === 1 ? ' term' : ' terms')" variant="indigo" size="m"></fvdr-chip>
                          </div>
                          <fvdr-inline-message *ngIf="store.templateChangedAfter(r) as on" class="run__info" variant="info" size="s"
                                               [text]="'The template was changed on ' + on + '. Rules are shown as they were at the time of this run.'"></fvdr-inline-message>
                        </ng-container>
                        <ng-container *ngIf="it.ev as e">
                          <small class="tl__text" *ngIf="histText(it) as t">{{ t }}</small>
                        </ng-container>
                        <span class="tl__who">
                          <span class="tl__bot" *ngIf="it.user === autoUser"><fvdr-icon name="clock"></fvdr-icon></span>
                          <fvdr-avatar *ngIf="it.user !== autoUser" [initials]="initials(it.user)" size="sm" [color]="avatarColor(it.user)"></fvdr-avatar>
                          <span>{{ it.user }}</span><span class="tl__dot">·</span><span>{{ it.at }}</span>
                        </span>
                      </div>
                    </div>
                  </ng-container>
                </ng-container>
              </div>
            </ng-container>
          </div>
          <div class="drawer__foot" *ngIf="d.kind === 'history'">
            <fvdr-btn label="View full history" variant="secondary" (clicked)="viewFullHistory()"></fvdr-btn>
          </div>
        </div>
      </aside>
    </div>

    <!-- one Documents-tab row (shared by the New section and the rest) -->
    <ng-template #docRow let-r="r">
      <div class="grid grid--row" [style.grid-template-columns]="gridCols" [class.grid--sel]="checked.has(r.node.id) || menuRow === r.node.id"
           [class.grid--on]="drawerNode === r.node.id" (click)="onRowClick(r.node, $event)">
        <span><fvdr-checkbox [checked]="checked.has(r.node.id)" (checkedChange)="toggleCheck(r.node.id, $event)"></fvdr-checkbox></span>
        <span class="name">
          <fvdr-file-icon [type]="icon(r.node)"></fvdr-file-icon>
          <span class="tidx">{{ r.node.index }}</span><span class="nm" [title]="r.node.parent ? path(r.node.id) + ' / ' + r.node.name : r.node.name">{{ r.node.name }}</span>
          <!-- detected automatically because the document was uploaded into a folder with an auto-detection rule -->
          <span class="auto" *ngIf="store.autoBy(r.node.id) as by" [fvdrTooltip]="'Detected automatically by an auto-detection rule · ' + by" tooltipPosition="top" (click)="openRules.emit()">
            <fvdr-chip label="Auto" variant="green" size="s"></fvdr-chip>
          </span>
        </span>
        <ng-container *ngFor="let c of shownCols" [ngSwitch]="c.id">
          <span *ngSwitchCase="'status'"><fvdr-br-status [v]="store.nodeView(r.node.id)" (picked)="rowStatus(r.node, $event)"></fvdr-br-status></span>
          <span *ngSwitchCase="'marks'" class="marks">
            <ng-container *ngIf="store.marksOf(r.node.id) as m">
              <span class="mk" *ngIf="m.total && !detecting(r.node); else dash">{{ m.total }}</span>
              <span class="fresh" *ngIf="m.fresh">+{{ m.fresh }}</span>
            </ng-container>
          </span>
          <span *ngSwitchCase="'templates'" class="tpls" (click)="$event.stopPropagation()">
            <ng-container *ngIf="store.runsFor(r.node.id) as rs">
              <button type="button" class="tpl" *ngIf="rs.length" (click)="menuRow = null; tplPop = tplPop === r.node.id ? null : r.node.id"><fvdr-chip [label]="'Run ' + rs[0].seq" variant="indigo" size="m"></fvdr-chip>
                <fvdr-chip *ngIf="rs.length > 1" [label]="'+' + (rs.length - 1)" variant="grey" size="m"></fvdr-chip></button>
              <span class="manual" *ngIf="store.hasManual(r.node.id)" fvdrTooltip="Marks were added manually" tooltipPosition="top"><fvdr-chip label="Manual" variant="grey" size="m"></fvdr-chip></span>
              <ng-container *ngIf="!rs.length && !store.hasManual(r.node.id)"><ng-container *ngTemplateOutlet="dash"></ng-container></ng-container>
              <!-- the runs that checked this file, with the template each one used -->
              <div class="tplpop" *ngIf="tplPop === r.node.id" role="dialog">
                <div class="tplpop__blk" *ngFor="let t of runBlocks(r.node.id); trackBy: trackTl">
                  <b class="tplpop__name">Run {{ t.run.seq }}<small class="tplpop__when"> · {{ t.run.at }}</small></b>
                  <span class="tplpop__tpl">Template: {{ t.run.templateName }}</span>
                  <div class="run__chips">
                    <fvdr-chip *ngFor="let c of runCats(t.run.rules)" [label]="c" variant="indigo" size="m"></fvdr-chip>
                    <fvdr-chip *ngIf="t.run.rules.doNotRedact.length" [label]="t.run.rules.doNotRedact.length + (t.run.rules.doNotRedact.length === 1 ? ' exception' : ' exceptions')" variant="orange" size="m"></fvdr-chip>
                    <fvdr-chip *ngIf="t.run.rules.keywords.length" [label]="t.run.rules.keywords.length + (t.run.rules.keywords.length === 1 ? ' term' : ' terms')" variant="indigo" size="m"></fvdr-chip>
                    <small class="tplpop__none" *ngIf="!t.run.rules.categories.length && !t.run.rules.keywords.length">No rules</small>
                  </div>
                  <button type="button" class="tplpop__link" *ngIf="t.real" (click)="tplPop = null; manageTemplates.emit()">Manage this template<fvdr-icon name="arrow-right"></fvdr-icon></button>
                </div>
                <button type="button" class="tplpop__link" (click)="tplPop = null; setTab('runs')">All runs<fvdr-icon name="arrow-right"></fvdr-icon></button>
              </div>
            </ng-container>
          </span>
          <span *ngSwitchCase="'last'" class="upd">{{ store.lastRun(r.node.id) }}</span>
          <span *ngSwitchCase="'added'" class="upd">{{ r.node.updated }}</span>
          <span *ngSwitchCase="'pages'" class="upd">{{ pagesWithMarks(r.node) }}</span>
          <span *ngSwitchCase="'exceptions'" class="upd">{{ exceptionsOf(r.node) }}</span>
        </ng-container>
        <span></span>
        <span class="lastc" [class.lastc--open]="menuRow === r.node.id">
        <span class="acts" [class.acts--open]="menuRow === r.node.id" (click)="$event.stopPropagation()">
          <ng-container *ngIf="rowMenu(r.node) as items">
            <button type="button" class="act" *ngIf="items.length" aria-label="More actions" (click)="tplPop = null; menuRow = menuRow === r.node.id ? null : r.node.id"><fvdr-icon name="more"></fvdr-icon></button>
            <fvdr-droplist *ngIf="menuRow === r.node.id && items.length" class="rowmenu" [items]="items" [minWidth]="220" (itemClick)="onRowMenu(r.node, $event)"></fvdr-droplist>
          </ng-container>
        </span>
        </span>
      </div>
    </ng-template>
    <ng-template #catRow let-c="c" let-force="force">
              <div class="grid grid--row grid--marks" [class.grid--sel]="markSel.has(catKey(c))" [class.grid--on]="isDrawerMark(c.kind, null)" (click)="toggleCat(c.kind)">
                <span (click)="$event.stopPropagation()"><fvdr-checkbox [checked]="markSel.has(catKey(c))" [indeterminate]="catPartial(c)" (checkedChange)="catToggle(c, $event)"></fvdr-checkbox></span>
                <span class="name">
                  <fvdr-icon [name]="force || openCats.has(c.kind) ? 'chevron-down' : 'chevron-right'" class="tchev"></fvdr-icon>
                  <fvdr-icon *ngIf="catIcon(c.kind) as ic" [name]="ic" class="mico"></fvdr-icon>
                  <span class="nm">{{ c.label }}</span>
                </span>
                <span class="mchips"><ng-container *ngTemplateOutlet="mchips; context: { d: c.draft, a: c.applied, f: c.fresh }"></ng-container></span>
                <span (click)="$event.stopPropagation()"><button type="button" class="cnt" (click)="openMarkDrawer(c.label, c.kind, null)"><span class="mk">{{ c.docs.length }}</span></button></span>
                <span class="upd">{{ c.added }}</span><span></span><span></span>
              </div>
              <ng-container *ngIf="force || openCats.has(c.kind)">
                <div class="grid grid--row grid--marks grid--word" *ngFor="let w of c.words; trackBy: trackWord" [class.grid--sel]="wordSel(c, w)" [class.grid--on]="isDrawerMark(c.kind, w.text)">
                  <span><fvdr-checkbox [checked]="wordSel(c, w)" (checkedChange)="wordToggle(c, w, $event)"></fvdr-checkbox></span>
                  <span class="name name--word"><span class="nm">{{ w.text }}</span></span>
                  <span class="mchips"><ng-container *ngTemplateOutlet="mchips; context: { d: w.draft, a: w.applied, f: w.fresh }"></ng-container></span>
                  <span><button type="button" class="cnt" (click)="openMarkDrawer(w.text, c.kind, w.text)"><span class="mk">{{ w.docs.length }}</span></button></span>
                  <span class="upd">{{ w.added }}</span><span></span><span></span>
                </div>
              </ng-container>
    </ng-template>
    <!-- drag handle on the right edge of a header cell: drag = resize, double-click = reset, arrows = nudge -->
    <ng-template #rsHandle let-id="id" let-label="label">
      <span class="rs" [class.rs--on]="resizingCol === id" role="separator" aria-orientation="vertical" tabindex="0"
            [attr.aria-label]="'Resize column ' + label" (mousedown)="startColResize($event, id)" (keydown)="onColKey($event, id)"
            (dblclick)="resetCol(id)" (click)="$event.stopPropagation()"></span>
    </ng-template>
    <ng-template #dash><span class="dash">—</span></ng-template>
    <ng-template #mchips let-d="d" let-a="a" let-f="f">
      <fvdr-status-chip *ngIf="d" status="draft" [label]="'Draft ' + d"></fvdr-status-chip><em class="mfresh" *ngIf="d && f">+{{ f }}</em>
      <fvdr-status-chip *ngIf="a" status="applied" [label]="'Applied ' + a"></fvdr-status-chip>
    </ng-template>

    <!-- Save template → Update: confirmation (3.9) -->
    <fvdr-modal [visible]="confirmUpdate" title="Update template" size="s" (closed)="confirmUpdate = false">
      <p class="mtxt">“{{ currentTemplateName }}” will be updated with the current rules. It applies to new redactions; marks that were already created stay as they are.</p>
      <div class="mfoot"><fvdr-btn label="Cancel" variant="secondary" (clicked)="confirmUpdate = false"></fvdr-btn><fvdr-btn label="Update" variant="primary" (clicked)="doUpdate()"></fvdr-btn></div>
    </fvdr-modal>

    <!-- Template cards shared by both marks modals: checkbox on the left, name, main categories below -->
    <ng-template #tplCards>
      <div class="tcards">
        <label class="tcard" *ngFor="let t of store.templates" [class.tcard--on]="excTpls.has(t.id)">
          <span class="tcard__txt"><b>{{ t.name }}</b><small>{{ runCats(t).join(', ') }}</small></span>
          <fvdr-checkbox [checked]="excTpls.has(t.id)" (checkedChange)="toggleExcTpl(t.id, $event)" [attr.aria-label]="t.name"></fvdr-checkbox>
        </label>
        <p class="mtxt mtxt--soft" *ngIf="!store.templates.length">There are no templates yet. Create one in Redaction › Templates.</p>
      </div>
    </ng-template>

    <!-- Marks: Delete from all files (7.4) -->
    <fvdr-modal [visible]="deleteOpen" title="Delete from all files" size="s" (closed)="deleteOpen = false">
      <div class="mbody">
        <p class="mtxt"><b>{{ deleteName }}</b>{{ deleteText }}</p>
        <fvdr-checkbox [label]="'Also add ' + deleteName + ' to exceptions'" [(ngModel)]="delExc"></fvdr-checkbox>
        <ng-container *ngIf="delExc">
          <p class="mtxt mtxt--soft">Select templates where it will be added as an exception. It won’t be marked in future detections with these templates.</p>
          <ng-container *ngTemplateOutlet="tplCards"></ng-container>
        </ng-container>
      </div>
      <div class="mfoot"><fvdr-btn label="Cancel" variant="secondary" (clicked)="deleteOpen = false"></fvdr-btn><fvdr-btn label="Delete" variant="danger" (clicked)="doDelete()"></fvdr-btn></div>
    </fvdr-modal>

    <!-- Marks: Add to exceptions (7.5) -->
    <fvdr-modal [visible]="excOpen" title="Add to exceptions" size="s" (closed)="excOpen = false">
      <div class="mbody">
        <p class="mtxt">Select templates where <b>{{ excLabel }}</b> will be added as an exception. It won’t be marked in future detections with these templates.</p>
        <ng-container *ngTemplateOutlet="tplCards"></ng-container>
        <fvdr-checkbox [label]="'Also delete existing ' + excLabel + ' marks from all files'" [(ngModel)]="excDelete"></fvdr-checkbox>
      </div>
      <div class="mfoot"><fvdr-btn label="Cancel" variant="secondary" (clicked)="excOpen = false"></fvdr-btn><fvdr-btn label="Add to exceptions" variant="primary" (clicked)="doExceptions()"></fvdr-btn></div>
    </fvdr-modal>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; flex: 1; min-height: 0; font-family: var(--font-family); color: var(--color-text-primary); }
    .grow { flex: 1; }
    /* empty */
    .empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-3); padding: var(--space-8); text-align: center; }
    .empty__title { margin: 0; font-size: var(--font-size-xl); font-weight: var(--font-weight-semi); }
    .empty__sub { margin: 0 0 var(--space-8); font-size: var(--font-size-base); color: var(--color-text-secondary); }
    .steps { display: flex; align-items: flex-start; gap: var(--space-4); list-style: none; margin: 0 0 var(--space-8); padding: 0; }
    .steps__i { display: flex; flex-direction: column; align-items: center; gap: var(--space-2); width: 220px; }
    .steps__img { width: 176px; height: 120px; }
    .steps__arrow { margin-top: var(--space-12); }
    .steps__i b { font-size: var(--font-size-base); font-weight: var(--font-weight-semi); display: inline-flex; align-items: center; gap: var(--space-2); }
    .steps__n { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; border-radius: var(--radius-full); background: var(--color-hover-bg); font-size: var(--text-caption1-size); }
    .steps__i small { font-size: var(--text-caption1-size); color: var(--color-text-secondary); }
    /* wizard */
    .wiz { display: flex; flex-direction: column; flex: 1; min-height: 0; }
    .stepper { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-4) var(--space-6); flex-shrink: 0; }
    .stepper__s { display: inline-flex; align-items: center; gap: var(--space-2); color: var(--color-text-secondary); font-size: var(--font-size-base); }
    .stepper__s--on { color: var(--color-text-primary); font-weight: var(--font-weight-semi); }
    .stepper__n { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: var(--radius-full); background: var(--color-hover-bg); font-size: var(--text-caption1-size); }
    .stepper__s--on .stepper__n, .stepper__s--done .stepper__n { background: var(--color-primary-500); color: var(--color-text-inverse); }
    .stepper__line { width: 16px; height: 1px; background: var(--color-divider); }
    .learn { display: inline-flex; align-items: center; gap: var(--space-1); color: var(--color-primary-600); font-size: var(--font-size-base); cursor: pointer; }
    .fork { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: var(--space-6); }
    .fork > * { width: 100%; max-width: 760px; }
    .fork__logo { display: inline-flex; justify-content: center; font-size: 64px; color: var(--color-primary-500); margin-bottom: var(--space-4); width: auto; }
    .fork__title { margin: 0 0 var(--space-2); font-size: var(--font-size-xl); font-weight: var(--font-weight-semi); }
    .fork__sub { margin: 0 0 var(--space-4); color: var(--color-text-secondary); }
    .fork__chips { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-2); margin-bottom: var(--space-4); }
    .fork__chip { height: 32px; padding: 0 var(--space-3); border: 0; border-radius: var(--radius-sm); background: var(--chip-bg-indigo, var(--color-stone-300)); color: var(--color-text-primary); font: inherit; cursor: pointer; }
    .fork__chip:hover { filter: brightness(0.96); }
    .fork__box { display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-2); background: var(--color-stone-200); border-radius: var(--radius-md); text-align: left; }
    .fork__field { display: flex; align-items: center; gap: var(--space-2); height: 48px; padding: 0 var(--space-2) 0 var(--space-4); background: var(--color-stone-0); border: 1px solid var(--color-stone-500); border-radius: var(--radius-sm); }
    .fork__field:focus-within { border-color: var(--color-primary-500); }
    .fork__in { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; font: inherit; color: var(--color-text-primary); }
    .fork__in::placeholder { color: var(--color-text-placeholder); }
    .fork__send { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border: 0; border-radius: var(--radius-sm); background: transparent; color: var(--color-stone-500); cursor: default; }
    .fork__send--on { background: var(--color-primary-500); color: var(--color-stone-0); cursor: pointer; }
    .fork__send--on:hover { background: var(--color-primary-600); }
    .fork__or { display: flex; align-items: center; gap: var(--space-4); margin: var(--space-6) 0; color: var(--color-text-secondary); }
    .fork__or::before, .fork__or::after { content: ''; flex: 1; height: 1px; background: var(--color-divider); }
    .fork > fvdr-btn { width: auto; }
    .fork__note { display: block; margin-bottom: var(--space-4); }
    .wiz__body { flex: 1; min-height: 0; overflow-y: auto; padding: 0 var(--space-6) var(--space-6); }
    .wiz__body--rules.wiz__body--solo { padding-top: var(--space-6); }
    .wiz__body--rules { padding-top: var(--space-2); max-width: calc(520px + var(--space-12)); }
    .trow { display: flex; align-items: center; gap: var(--space-2); height: 40px; border-radius: var(--radius-sm); font-size: var(--font-size-base); }
    .trow--sel { background: var(--color-selected-row); }
    .trow--root { font-weight: var(--font-weight-semi); }
    .tchev { display: inline-flex; width: 24px; height: 24px; align-items: center; justify-content: center; flex-shrink: 0; color: var(--color-text-secondary); }
    .tchev--btn { border: none; background: transparent; cursor: pointer; border-radius: var(--radius-sm); padding: 0; }
    .tchev--btn:hover { background: var(--color-hover-bg); }
    .badge { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: var(--radius-sm); background: var(--color-primary-600); color: var(--color-text-inverse); font-size: var(--font-size-3xs); font-weight: var(--font-weight-semi); }
    .tidx { color: var(--color-text-secondary); min-width: 28px; }
    .rdc { display: inline-flex; align-items: center; gap: var(--space-1); margin-left: var(--space-2); color: var(--color-text-secondary); font-size: var(--font-size-base); }
    .rdc fvdr-icon { color: var(--color-icon); }
    .rdc--zero { color: var(--color-text-placeholder); }
    .tname, .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .foot fvdr-checkbox { margin-left: var(--space-3); }
    .foot__hint { color: var(--color-text-secondary); font-size: var(--font-size-base); }
    .grid.grid--runs > span:first-child { visibility: visible; }
    .sname { display: inline-flex; align-items: center; gap: var(--space-2); min-width: 0; position: relative; }
    /* every folder of the rule, shown while the name is hovered */
    .sname__pop { display: none; position: absolute; top: calc(100% + var(--space-1)); left: 0; z-index: 40; min-width: 220px; flex-direction: column; gap: var(--space-1); padding: var(--space-2) var(--space-3); background: var(--color-stone-0); border-radius: var(--radius-sm); box-shadow: var(--shadow-popup); font-weight: var(--font-weight-regular); white-space: nowrap; }
    .sname__pop > span { display: flex; align-items: center; gap: var(--space-2); height: 32px; }
    .sname:hover .sname__pop { display: flex; }
    .sname fvdr-icon { color: var(--color-icon); flex-shrink: 0; }
    .sname__t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .since { color: var(--color-text-secondary); font-size: var(--text-caption1-size); }
    .since { font-size: var(--font-size-base); }
    .sst { display: inline-flex; align-items: center; gap: var(--space-2); }
    .sact { display: inline-flex; align-items: center; justify-content: flex-end; gap: var(--space-2); }
    .foot { display: flex; align-items: center; gap: var(--space-3); padding: 0 var(--space-6); height: 72px; flex-shrink: 0; border-top: 1px solid var(--color-divider); background: var(--color-stone-0); }
    .savemenu { position: relative; display: inline-flex; }
    .savemenu__panel { position: absolute; bottom: calc(100% + var(--space-1)); left: 0; z-index: 40; min-width: 220px; background: var(--color-stone-0); border-radius: var(--radius-sm); box-shadow: var(--shadow-popup); }
    .savemenu__opt { display: block; width: 100%; height: 40px; padding: 0 var(--space-4); border: 0; background: transparent; text-align: left; font: inherit; cursor: pointer; white-space: nowrap; }
    .savemenu__opt:hover { background: var(--color-stone-200); }

    /* page = column + side drawer */
    .page { display: flex; flex: 1; min-height: 0; }
    .col { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .tabs { display: block; padding: var(--space-4) var(--space-6) 0; flex-shrink: 0; }
    .body { flex: 1; min-height: 0; overflow-y: auto; padding: var(--space-4) var(--space-6) var(--space-12); }
    /* Documents: the table itself scrolls (both ways) under a sticky header; the toolbar and chips stay put */
    .body--fit { display: flex; flex-direction: column; overflow: hidden; padding-bottom: 0; }
    .body--fit > * { flex: 0 0 auto; }
    .body--fit > .tbl--docs { flex: 1 1 auto; min-height: 0; overflow: auto; padding-bottom: var(--space-12); }
    .tbl__in { position: relative; min-width: max-content; }
    .tbl--docs .grid--head { position: sticky; top: 0; z-index: 5; }
    /* the column-settings button stays reachable while the table is scrolled sideways */
    .tbl--docs .grid { column-gap: 0; padding: 0; }
    .tbl--docs .grid > :not(:first-child):not(:last-child) { padding-left: var(--space-4); padding-right: var(--space-4); }
    .tbl--docs .grid > :first-child { padding-left: var(--space-4); }
    .tbl--docs .grid--head > .h--end { position: sticky; right: 0; align-self: stretch; justify-content: center; width: 48px; padding: 0; background: var(--color-stone-200); border-radius: 0 var(--radius-sm) var(--radius-sm) 0; z-index: 6; }
    /* last column: 48px (16px icon + 16px each side), pinned to the right edge of the table */
    /* checkbox + Name stay pinned to the left edge while the table scrolls horizontally */
    .tbl--docs .grid > :nth-child(-n+2) { position: sticky; z-index: 1; align-self: stretch; }
    .tbl--docs .grid > :first-child { left: 0; display: flex; align-items: center; }
    .tbl--docs .grid > :nth-child(2) { left: 32px; }
    .tbl--docs .grid--head > :nth-child(-n+2) { background: var(--color-stone-200); z-index: 3; }
    .tbl--docs .grid--head > .th-hover:nth-child(2) { background: var(--color-hover-bg); }
    .tbl--docs .grid--head > .th-active:nth-child(2) { background: var(--chip-bg-green); }
    .tbl--docs .grid--head > :first-child { border-radius: var(--radius-sm) 0 0 var(--radius-sm); }
    .tbl--docs .grid--row > :nth-child(-n+2) { background: var(--color-stone-0); }
    .tbl--docs .grid--row > :first-child { border-radius: var(--radius-sm) 0 0 var(--radius-sm); }
    .tbl--docs .newsec .grid--row > :nth-child(-n+2) { background: var(--color-stone-100); }
    .tbl--docs .grid--row:hover > :nth-child(-n+2), .tbl--docs .newsec .grid--row:hover > :nth-child(-n+2) { background: var(--color-hover-bg); }
    .tbl--docs .grid--sel > :nth-child(-n+2), .tbl--docs .grid--on > :nth-child(-n+2), .tbl--docs .grid--sel:hover > :nth-child(-n+2), .tbl--docs .grid--on:hover > :nth-child(-n+2),
    .tbl--docs .newsec .grid--sel > :nth-child(-n+2), .tbl--docs .newsec .grid--on > :nth-child(-n+2) { background: var(--color-selected-row); }
    .lastc { position: sticky; right: 0; z-index: 1; display: flex; align-items: center; justify-content: center; align-self: stretch; width: 48px; background: var(--color-stone-0); border-radius: 0 var(--radius-sm) var(--radius-sm) 0; }
    .lastc--open { z-index: 20; }
    .newsec .lastc { background: var(--color-stone-100); }
    .grid--row:hover > .lastc { background: var(--color-hover-bg); }
    .grid--sel > .lastc, .grid--on > .lastc, .grid--sel:hover > .lastc, .grid--on:hover > .lastc { background: var(--color-selected-row); }
    .tools { display: flex; align-items: center; gap: var(--space-3); margin-bottom: var(--space-4); }
    .search { width: 320px; flex: 0 0 auto; }
    .sel { font-size: var(--font-size-base); color: var(--color-text-secondary); white-space: nowrap; }
    .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-bottom: var(--space-4); }
    .chg { position: relative; display: inline-flex; }
    .chg__menu { position: absolute; top: calc(100% + var(--space-1)); left: 0; z-index: 40; min-width: 160px; background: var(--color-stone-0); border-radius: var(--radius-sm); box-shadow: var(--shadow-popup); }
    .chg__drop { position: absolute; top: calc(100% + var(--space-1)); left: 0; z-index: 40; }
    .chg__opt { display: flex; align-items: center; gap: 4px; height: 32px; padding: 0 var(--space-4) 0 var(--space-3); cursor: pointer; font-size: var(--font-size-base); white-space: nowrap; }
    .chg__opt:hover { background: var(--color-stone-200); }
    .chg__dot { width: 8px; height: 8px; margin: 0 4px; border-radius: 2px; background: var(--color-stone-500); }
    .chg__dot--ready { background: var(--chip-dot-orange, #ffc694); }
    .chg__dot--reviewed { background: var(--chip-dot-purple, #ebd5ff); }
    .dash { color: var(--color-text-secondary); }

    .grid { display: grid; grid-template-columns: 40px minmax(240px, 1fr) 250px 110px 230px 130px 48px; align-items: center; column-gap: var(--space-2); padding: 0 var(--space-3); min-height: 40px; }
    /* with the drawer open the table keeps its core columns: Added on goes away */
    .page--drawer .grid--marks > :nth-child(5), .page--drawer .grid--marks > :nth-child(6) { display: none; }
    .page--drawer .grid--marks .mchips { flex-wrap: nowrap; }
    .page--drawer .grid--runs > :nth-child(6), .page--drawer .grid--runs > :nth-child(7) { display: none; }
    .grid--head { position: relative; min-height: 48px; background: var(--color-stone-200); border-radius: var(--radius-sm); font-weight: var(--font-weight-semi); }
    .h { display: inline-flex; align-items: center; gap: var(--space-2); min-width: 0; }
    .h--end { justify-content: flex-end; position: relative; }
    .h--rs { position: relative; align-self: stretch; padding: 0 var(--space-4); border-radius: var(--radius-sm); white-space: nowrap; }
    .th-hover { background: var(--color-hover-bg); }
    .th-active { background: var(--chip-bg-green); }
    .rs { position: absolute; top: 0; bottom: 0; right: -3px; width: 6px; cursor: col-resize; z-index: 2; outline: none; }
    .rs::after { content: ''; position: absolute; top: 0; bottom: 0; left: 50%; width: 2px; transform: translateX(-50%); background: transparent; transition: background .12s ease, width .12s ease; }
    .rs:hover::after, .rs:focus-visible::after { background: var(--color-primary-500); }
    .rs--on::after { width: 3px; background: var(--color-primary-500); }
    .colline { position: absolute; top: 0; width: 1px; background: var(--color-divider); pointer-events: none; z-index: 4; }
    .colline--on { background: var(--color-primary-500); }
    .is-col-resizing { cursor: col-resize; user-select: none; }
    @media (max-width: 767px) { .rs { display: none; } }
    .exp { display: inline-flex; border: none; background: transparent; cursor: pointer; padding: var(--space-1); border-radius: var(--radius-sm); color: var(--color-text-secondary); }
    .exp:hover { background: var(--color-hover-bg); }
    .grid--row { cursor: pointer; border-radius: var(--radius-sm); min-height: 48px; }
    .grid--row:hover { background: var(--color-hover-bg); }
    .grid--sel, .grid--sel:hover { background: var(--color-selected-row); }
    .grid--on, .grid--on:hover, .grid--word.grid--on { background: var(--color-selected-row); }
    /* Figma: row checkboxes appear on hover or once something is selected */
    .grid--row > span:first-child, .grid--head > span:first-child { visibility: hidden; }
    .grid--row:hover > span:first-child, .grid--head:hover > span:first-child, .grid--sel > span:first-child, .page--sel .grid > span:first-child { visibility: visible; }
    /* the name cell hugs its content so the toggle sits next to the name; the right padding separates it from Status */
    .name { display: flex; align-items: center; justify-content: flex-start; gap: var(--space-2); min-width: 0; padding-right: var(--space-6); }
    .name--word { margin-left: 38px; }
    .nm { min-width: 0; }
    .mico { color: var(--color-text-secondary); flex: 0 0 auto; }
    .auto { display: inline-flex; flex: 0 0 auto; padding-left: var(--space-1); cursor: pointer; }
    .marks { display: inline-flex; align-items: center; gap: var(--space-2); }
    .fresh { color: var(--color-primary-600); font-weight: var(--font-weight-semi); }
    .upd { color: var(--color-text-secondary); white-space: nowrap; }
    .rules__tbl { min-height: 320px; }
    .tbl--runs { min-height: 360px; }
    .grid--runs.grid--row { cursor: pointer; }
    .tplpop__when { color: var(--color-text-secondary); font-weight: var(--font-weight-regular); }
    .tplpop__tpl { color: var(--color-text-secondary); }
    .tpls { min-width: 0; position: relative; display: flex; align-items: center; gap: var(--space-1); flex-wrap: nowrap; }
    .manual { display: inline-flex; }
    .tplpop { position: absolute; top: calc(100% + var(--space-1)); left: 0; z-index: 40; width: 300px; display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-3); background: var(--color-stone-0); border-radius: var(--radius-sm); box-shadow: var(--shadow-popup); }
    .tplpop__blk { display: flex; flex-direction: column; gap: var(--space-3); align-items: flex-start; }
    .tplpop__link { display: inline-flex; align-items: center; gap: var(--space-1); padding: 0; border: 0; background: transparent; cursor: pointer; font: inherit; font-weight: var(--font-weight-semi); color: var(--color-primary-600); }
    .tplpop__link:hover { color: var(--color-primary-700); text-decoration: underline; }
    .tplpop__name { font-weight: var(--font-weight-semi); }
    .tplpop__none { color: var(--color-text-secondary); }
    .tpl { display: inline-flex; align-items: center; gap: var(--space-1); padding: 0; border: 0; background: transparent; cursor: pointer; border-radius: var(--radius-sm); }
    .tpl:hover { filter: brightness(0.96); }
    .cnt { display: inline-flex; padding: 0; border: 0; background: transparent; cursor: pointer; border-radius: var(--radius-sm); font: inherit; color: inherit; }
    .mchips { display: inline-flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
    /* status chips and mark counts share one size: 28px high, base font */
    .mk { display: inline-flex; align-items: center; height: 28px; padding: 0 var(--space-2); border-radius: var(--radius-sm); font-size: var(--font-size-base); line-height: 20px; white-space: nowrap; }
    .mk { background: var(--chip-bg-indigo, #f0f0ff); color: var(--color-text-primary); }
    .mfresh { font-style: normal; color: var(--color-primary-600); font-weight: var(--font-weight-semi); }
    .acts { position: relative; display: inline-flex; justify-content: flex-end; opacity: 0; }
    .grid--row:hover .acts, .acts--open { opacity: 1; }
    .rowmenu { position: absolute; top: 100%; right: 0; z-index: 40; }
    .rowmenu ::ng-deep .droplist__item { height: 32px; }
    .rowmenu ::ng-deep .droplist__icon { color: var(--color-text-secondary); margin-top: 0; }
    .rowmenu ::ng-deep .droplist__submenu { left: auto; right: calc(100% + 2px); }
    .act, .ico { display: inline-flex; width: 28px; height: 28px; align-items: center; justify-content: center; border: none; background: transparent; cursor: pointer; border-radius: var(--radius-sm); color: var(--color-text-secondary); }
    .act:hover, .ico:hover { background: var(--color-stone-300); color: var(--color-text-primary); }
    .none { color: var(--color-text-secondary); text-align: center; padding: var(--space-8); }
    .cols { position: absolute; top: calc(100% + var(--space-1)); right: 0; z-index: 50; display: flex; flex-direction: column; gap: var(--space-1); min-width: 220px; padding: var(--space-3) var(--space-4); background: var(--color-stone-0); border-radius: var(--radius-sm); box-shadow: var(--shadow-popup); font-weight: var(--font-weight-regular); }
    /* "New" section (6.1) */
    .newhead { display: flex; align-items: center; gap: var(--space-3); margin: var(--space-3) 0 var(--space-1); color: var(--color-primary-600); font-weight: var(--font-weight-semi); }
    .newhead i { flex: 1; height: 1px; background: var(--color-primary-500); }
    .newsec { background: var(--color-stone-100); border-radius: var(--radius-sm); padding: var(--space-1) 0; }
    .newline { height: 1px; margin: var(--space-2) 0 var(--space-3); background: var(--color-primary-500); }

    /* drawer */
    .drawer { flex: 0 0 auto; overflow: hidden; background: var(--color-stone-0); border-left: 1px solid var(--color-divider); transition: width 300ms cubic-bezier(.4, 0, .2, 1); }
    .drawer[aria-hidden="true"] { border-left-color: transparent; }
    .drawer__in { display: flex; flex-direction: column; height: 100%; }
    .drawer__head { display: flex; align-items: center; gap: var(--space-3); height: 64px; flex: 0 0 auto; padding: 0 var(--space-4); }
    .drawer__title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--font-size-md); font-weight: var(--font-weight-semi); }
    .drawer__body { flex: 1; min-height: 0; overflow-y: auto; padding: 0 var(--space-4) var(--space-6); }
    .drawer__sub { margin: 0 0 var(--space-3); font-weight: var(--font-weight-semi); }
    .dr__chips { display: flex; align-items: center; gap: var(--space-2); margin-top: var(--space-1); }
    .dr { display: flex; align-items: flex-start; gap: var(--space-3); width: 100%; padding: var(--space-3) var(--space-2); border: 0; background: transparent; text-align: left; font: inherit; cursor: pointer; }
    .dr__ico { margin-top: 0; }
    .dr:hover { background: var(--color-hover-bg); }
    .dr__txt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .dr__name, .dr__path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .dr__name { font-weight: var(--font-weight-regular); font-size: var(--font-size-base); }
    .dr__path { color: var(--color-text-secondary); font-size: var(--text-caption1-size); }
    .dr__n { color: var(--color-text-secondary); white-space: nowrap; }
    .dr__go { color: var(--color-text-secondary); }
    /* history timeline */
    .tl { position: relative; display: flex; flex-direction: column; gap: var(--space-5); padding-top: var(--space-2); }
    .tl__item, .tl__group { position: relative; display: flex; gap: var(--space-3); align-items: flex-start; }
    /* connector to the next entry; the last entry has none */
    .tl__item::after, .tl__group::after { content: ''; position: absolute; left: var(--space-3); top: var(--space-6); bottom: calc(-1 * var(--space-5)); width: 1px; background: var(--color-divider); }
    .tl > :last-child::after { display: none; }
    .tl__note { display: block; margin-bottom: var(--space-4); }
    .drawer__foot { flex: 0 0 auto; padding: var(--space-4); border-top: 1px solid var(--color-divider); }
    .tl__item--nested { padding-left: var(--space-1); }
    .tl__group { align-items: center; padding: 0; border: 0; background: none; cursor: pointer; font: inherit; color: var(--color-text-primary); text-align: left; }
    .tl__mark { flex: 0 0 auto; display: grid; place-items: center; width: var(--space-6); height: var(--space-6); border-radius: 50%; background: var(--color-stone-300); color: var(--color-text-primary); font-size: var(--font-size-md); position: relative; z-index: 1; }
    .tl__mark--soft { background: var(--color-stone-200); color: var(--color-text-secondary); }
    .tl__mark--sm { color: var(--color-text-secondary); }
    .tl__body { display: flex; flex-direction: column; gap: var(--space-1); min-width: 0; flex: 1; }
    .tl__title { font-weight: var(--font-weight-semi); line-height: var(--space-6); }
    .tl__doc, .tl__text { color: var(--color-text-secondary); }
    .tl__who { display: flex; align-items: center; gap: var(--space-2); margin-top: var(--space-1); color: var(--color-text-secondary); font-size: var(--text-caption1-size); }
    .tl__bot { display: grid; place-items: center; width: var(--avatar-sm); height: var(--avatar-sm); border-radius: 50%; background: var(--color-stone-300); color: var(--color-text-secondary); }
    .run { display: flex; flex-direction: column; gap: var(--space-2); margin-bottom: var(--space-5); }
    .run__name { font-weight: var(--font-weight-semi); }
    .run__chips { display: flex; flex-wrap: wrap; gap: var(--space-1); }
    .run__meta { color: var(--color-text-secondary); }
    .run__info { display: block; }
    .run__info ::ng-deep .im { display: flex; width: 100%; }

    .mtxt { margin: 0 0 var(--space-4); }
    .mtxt--soft { color: var(--color-text-secondary); }
    .mbody { display: flex; flex-direction: column; gap: var(--space-4); }
    .mbody .mtxt { margin: 0; }
    .mbody + .mfoot { margin-top: var(--space-6); }
    .tcards { display: flex; flex-direction: column; gap: var(--space-2); }
    .tcard { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-3); border: 1px solid var(--color-divider); border-radius: var(--radius-md); cursor: pointer; }
    .tcard--on { border-color: var(--color-primary-500); background: var(--color-primary-50); }
    .tcard__txt { flex: 1; display: flex; flex-direction: column; gap: var(--space-1); min-width: 0; }
    .tcard__txt small { color: var(--color-text-secondary); }
    .mfoot { display: flex; justify-content: flex-end; gap: var(--space-2); margin-top: var(--space-2); }
  `],
})
export class BrRedactionPageComponent implements OnInit, AfterViewInit, OnDestroy {
  store = inject(BrStore);
  private toast = inject(ToastService);
  private pdf = inject(BrPdfService);
  /** Page count of the mock document every file shows (loaded once). */
  private pdfPages = 0;
  private cdr = inject(ChangeDetectorRef);

  @Output() crumbsChange = new EventEmitter<BreadcrumbItem[]>();
  @Output() startRequest = new EventEmitter<StartRequest>();
  @Output() viewRequest = new EventEmitter<ViewRequest>();
  @Output() manageTemplates = new EventEmitter<void>();
  /** Cancel in a wizard that was opened from Documents › All goes back there. */
  @Output() backToDocuments = new EventEmitter<void>();
  /** "Auto" chip: the rules now live in Redaction › Templates › Auto-detection rules. */
  @Output() openRules = new EventEmitter<void>();
  @ViewChild('rulesCmp') rulesCmp!: BrRulesComponent;
  @ViewChild('tools') set toolsEl(e: ElementRef<HTMLElement> | undefined) { this.observe(e?.nativeElement); }

  view: View = 'empty';
  tab: Tab = 'documents';
  readonly tabs: TabItem[] = [{ id: 'documents', label: 'Documents' }, { id: 'marks', label: 'Marks' }, { id: 'runs', label: 'Runs' }];
  rules: RuleSet = emptyRules();
  templateId: string | null = null;
  autoDetect = false;
  fromDocs = false;
  /** Step 2: the describe-or-choose fork first, then the rules editor. */
  rulesMode: 'fork' | 'edit' = 'fork';
  prompt = '';
  thinking = false;
  /** The rules in the editor were suggested from a description. */
  fromPrompt = false;
  readonly promptExamples = ['Names, emails and phone numbers', 'Bank details and addresses', 'All personal data except “Acme Inc.”'];
  saveMenu = false;
  confirmUpdate = false;
  /** Add files — selected file ids. */
  selectedFiles = new Set<string>();
  open = new Set<string>();
  /** Documents tab */
  checked = new Set<string>();
  docFilter: DocFilter | null = null;
  query = '';
  statusOpen = false;
  actMenu = false;
  menuRow: string | null = null;
  trayOpen = false;
  colsOpen = false;
  colsOn: Record<string, boolean> = { status: true, marks: true, templates: true, last: true, added: false, pages: false, exceptions: false };
  /** Marks tab */
  markFilter: 'draft' | 'applied' | null = null;
  markSel = new Set<string>();
  openCats = new Set<string>();
  deleteOpen = false;
  excOpen = false;
  excTpls = new Set<string>();
  excDelete = true;
  /** Side drawer */
  drawer: Drawer | null = null;
  private lastDrawer: Drawer | null = null;
  readonly drawerW = DRAWER_W;
  /** How the selection actions are shown: labelled buttons, one icon button, or a More menu (depends on the free width). */
  actMode: 'full' | 'icon' | 'more' = 'full';
  private toolsW = 1200;
  private ro?: ResizeObserver;
  private observed?: HTMLElement;

  readonly icon = fileIconOf;
  readonly allCols = [{ id: 'name', label: 'Name', locked: true }, ...COLS];
  readonly trackAct = (_: number, a: Act) => a.id;
  readonly trackRow = (_: number, r: Row) => r.node.id;
  readonly trackCat = (_: number, c: MarkCat) => c.kind;
  readonly trackDoc = (_: number, x: { docId: string }) => x.docId;
  readonly trackWord = (_: number, w: MarkWord) => w.key;
  private readonly allFiles = NODES.filter(n => n.kind === 'file').map(n => n.id);

  ngOnInit(): void {
    this.store.visit();
    const seed = this.store.wizardSeed;
    this.store.wizardSeed = null;
    if (seed?.length) {       // opened from Documents › All → straight to step 2, step 1 is already done
      this.fromDocs = true;
      this.beginWizard(this.store.files(seed), 'rules');
      return;
    }
    this.view = this.store.roots.length ? 'main' : 'empty';
    this.crumbs();
  }
  ngAfterViewInit(): void { this.ro = new ResizeObserver(() => this.measure()); if (this.observed) this.ro.observe(this.observed); }
  ngOnDestroy(): void { this.ro?.disconnect(); document.removeEventListener('mousemove', this.onColMove); document.removeEventListener('mouseup', this.onColUp); }

  private observe(el?: HTMLElement): void {
    if (el === this.observed) return;
    if (this.observed) this.ro?.unobserve(this.observed);
    this.observed = el;
    if (el) { this.ro?.observe(el); queueMicrotask(() => this.measure()); }
  }
  private measure(): void {
    const w = this.observed?.clientWidth ?? 1200;
    if (w === this.toolsW) return;
    this.toolsW = w;
    this.cdr.detectChanges();
  }

  @HostListener('document:click') closeMenu(): void {
    this.statusOpen = false; this.tplPop = null; this.menuRow = null; this.actMenu = false; this.colsOpen = false; this.saveMenu = false;
  }
  @HostListener('document:keydown.escape') onEsc(): void { if (this.drawer) this.closeDrawer(); }

  // ── Breadcrumbs + wizard ─────────────────────────────────────────────────
  crumbs(): void {
    const wiz = this.view === 'files' || this.view === 'rules';
    this.crumbsChange.emit(wiz && this.fromDocs
      ? [{ id: 'documents', label: 'Documents' }, { id: 'new', label: 'Redaction' }]
      : wiz
      ? [{ id: 'redaction', label: 'Redaction' }, { id: 'redactions', label: 'Redactions' }, { id: 'new', label: 'New redaction' }]
      : [{ id: 'redaction', label: 'Redaction' }]);
  }
  startWizard(): void {
    // New redaction on files picked in the table: straight to step 2; Back shows them already selected
    const picked = this.tab === 'documents' && this.checked.size ? this.store.files([...this.checked]) : [];
    this.fromDocs = false;
    this.beginWizard(picked, picked.length ? 'rules' : 'files');
    this.checked.clear();
  }
  private beginWizard(files: string[], step: 'files' | 'rules'): void {
    this.selectedFiles = new Set(files);
    this.rules = emptyRules();
    this.templateId = null;
    this.rulesMode = 'fork'; this.prompt = ''; this.thinking = false; this.fromPrompt = false;
    this.autoDetect = false;
    this.open = new Set();
    this.closeDrawer();
    this.view = step;
    this.crumbs();
  }
  cancelWizard(): void {
    if (this.fromDocs) { this.fromDocs = false; this.backToDocuments.emit(); return; }
    this.view = this.store.roots.length ? 'main' : 'empty';
    this.crumbs();
  }
  /** Breadcrumb "Redaction" / "Redactions" while in the wizard. */
  backToList(): void { if (this.view === 'files' || this.view === 'rules') this.cancelWizard(); }

  chooseManually(): void { this.rulesMode = 'edit'; this.fromPrompt = false; }
  backFromRules(): void {
    if (this.rulesMode === 'edit' && this.fromPrompt) { this.rulesMode = 'fork'; return; }
    this.view = 'files'; this.crumbs();
  }
  /** Turns the description into rules (a prototype stand-in for the AI: it looks for category words and quoted terms). */
  submitPrompt(): void {
    const text = this.prompt.trim();
    if (!text || this.thinking) return;
    const rules = suggestRules(text);
    if (!rules.categories.length && !rules.keywords.length) {
      this.toast.show({ variant: 'error', message: 'Couldn’t find what to redact in the description. Name categories like names, emails or phone numbers, or choose manually', duration: 6000 });
      return;
    }
    this.thinking = true;
    setTimeout(() => { this.rules = rules; this.templateId = null; this.fromPrompt = true; this.rulesMode = 'edit'; this.thinking = false; this.cdr.detectChanges(); }, 1100);
  }

  next(): void {
    if (!this.selectedFiles.size) { this.toast.show({ variant: 'error', message: 'Select at least one file or folder to continue', duration: 4000 }); return; }
    this.view = 'rules'; this.crumbs();
  }

  get templateModified(): boolean { const t = this.store.template(this.templateId); return !!t && !sameRules(this.rules, t); }
  get currentTemplateName(): string { return this.store.template(this.templateId)?.name ?? ''; }
  get hasRules(): boolean { return this.rules.categories.length > 0 || this.rules.keywords.length > 0; }

  saveAsTemplate(): void {
    if (!this.hasRules) { this.toast.show({ variant: 'error', message: 'Add redaction rules before saving a template', duration: 4000 }); return; }
    this.rulesCmp.openSave();
  }
  doUpdate(): void {
    this.confirmUpdate = false;
    if (!this.templateId) return;
    this.store.updateTemplate(this.templateId, this.rules);
    this.toast.show({ variant: 'success', message: 'Template updated', duration: 5000 });
  }

  start(): void {
    if (!this.hasRules) { this.toast.show({ variant: 'error', message: 'Add at least one PII category or custom term to start detection', duration: 4000 }); return; }
    this.startRequest.emit({
      nodes: this.minimalRoots(), rules: this.rules, templateId: this.templateId, autoDetect: this.autoDetect && this.pickedFolders > 0,
      // after Start detection the person is on Redactions › Documents with the progress tray
      done: () => { this.view = 'main'; this.tab = 'documents'; this.docFilter = null; this.checked.clear(); this.fromDocs = false; this.trayOpen = true; this.crumbs(); },
    });
  }

  // ── Add files tree ───────────────────────────────────────────────────────
  get pickRows(): Row[] { return this.flatten(null, 0); }
  private flatten(parent: string | null, level: number): Row[] {
    return childrenOf(parent).flatMap(n => {
      const kids = childrenOf(n.id);
      return [{ node: n, level, hasKids: kids.length > 0 }, ...(this.open.has(n.id) ? this.flatten(n.id, level + 1) : [])];
    });
  }
  /** Applied files under a node (a file counts as 1 of 1). */
  redactedOf(n: DocNode): { done: number; total: number } {
    const f = this.filesOf(n);
    return { done: f.filter(i => this.store.status(i) === 'applied').length, total: f.length };
  }
  toggleOpen(id: string): void { this.open.has(id) ? this.open.delete(id) : this.open.add(id); }
  private filesOf(n: DocNode): string[] { return filesUnder(n.id).map(f => f.id); }
  isChecked(n: DocNode): boolean { const f = this.filesOf(n); return f.length > 0 && f.every(i => this.selectedFiles.has(i)); }
  isPartial(n: DocNode): boolean { const f = this.filesOf(n); return !this.isChecked(n) && f.some(i => this.selectedFiles.has(i)); }
  toggleNode(n: DocNode, on: boolean): void { this.filesOf(n).forEach(i => (on ? this.selectedFiles.add(i) : this.selectedFiles.delete(i))); }
  get allSelected(): boolean { return this.allFiles.every(i => this.selectedFiles.has(i)); }
  get someSelected(): boolean { return this.selectedFiles.size > 0; }
  toggleAll(on: boolean): void { this.selectedFiles = new Set(on ? this.allFiles : []); }
  /** Top-most fully-selected nodes (a folder when all of it is selected, otherwise its files). */
  private minimalRoots(): string[] {
    const walk = (parent: string | null): string[] => childrenOf(parent).flatMap(n => this.isChecked(n) ? [n.id] : n.kind === 'folder' ? walk(n.id) : []);
    return walk(null);
  }

  // ── Tabs / drawer ────────────────────────────────────────────────────────
  setTab(t: Tab): void { this.tab = t; this.query = ''; this.checked.clear(); this.markSel.clear(); this.closeDrawer(); }
  get drawerShown(): Drawer | null { if (this.drawer) this.lastDrawer = this.drawer; return this.drawer ?? this.lastDrawer; }
  closeDrawer(): void { this.drawer = null; }
  get drawerNode(): string | null { return this.drawer?.kind === 'history' ? this.drawer.nodeId : null; }
  openHistory(n: DocNode): void { this.tplPop = null; this.drawer = { kind: 'history', title: 'History · ' + n.name, nodeId: n.id }; }
  openMarkDrawer(title: string, markKind: MarkKind, text: string | null): void { this.drawer = { kind: 'marks', title, markKind, text }; }
  isDrawerMark(kind: MarkKind, text: string | null): boolean { const d = this.drawer; return !!d && d.kind === 'marks' && d.markKind === kind && d.text === text; }
  markDocs(d: Drawer): { docId: string; n: number }[] { return d.kind === 'marks' ? this.store.docsOfMark(d.markKind, d.text) : []; }
  readonly autoUser = AUTO_USER;
  viewFullHistory(): void { this.toast.show({ variant: 'info', message: 'The full history opens in Reports', duration: 3000 }); }
  openGroups = new Set<string>();
  tplPop: string | null = null;
  readonly trackTpl = (_: number, t: { name: string }) => t.name;
  /** Distinct templates a row was checked with, newest first, with the rules of the latest run of each. */
  tplBlocks(id: string): { name: string; rules: RuleSet; real: boolean }[] {
    const seen = new Set<string>();
    const out: { name: string; rules: RuleSet; real: boolean }[] = [];
    for (const r of this.store.runsFor(id)) {
      if (seen.has(r.templateName)) continue;
      seen.add(r.templateName);
      out.push({ name: r.templateName, rules: r.rules, real: !!this.store.template(r.templateId) });
    }
    return out;
  }
  trackTl = (_: number, r: { id: string }) => r.id;
  // ── Runs tab ─────────────────────────────────────────────────────────────
  readonly runCols: BrCol[] = [
    { id: 'run', def: 96, min: 88, max: 320 }, { id: 'template', def: 192, min: 160, max: 480 }, { id: 'status', def: 128, min: 120, max: 300 },
    { id: 'files', def: 96, min: 88, max: 240 }, { id: 'marks', def: 96, min: 88, max: 240 }, { id: 'started', def: 152, min: 128, max: 320 }, { id: 'by', def: 168, min: 144, max: 360 },
  ];
  runRows(): Run[] {
    const q = this.query.trim().toLowerCase();
    return [...this.store.runs].sort((a, b) => b.seq - a.seq).filter(r => !q || r.templateName.toLowerCase().includes(q) || ('run ' + r.seq).includes(q) || r.user.toLowerCase().includes(q));
  }
  readonly trackFile = (_: number, id: string) => id;
  openRunDrawer(r: Run): void { this.tplPop = null; this.drawer = { kind: 'run', title: 'Run ' + r.seq, runId: r.id }; }
  isDrawerRun(r: Run): boolean { const d = this.drawer; return !!d && d.kind === 'run' && d.runId === r.id; }
  runFiles(d: Drawer): string[] { return d.kind === 'run' ? this.store.runs.find(r => r.id === d.runId)?.files ?? [] : []; }
  runBusy(r: Run): boolean { return r.files.some(i => this.store.status(i) === 'detecting'); }
  runMarks(r: Run): number { return r.files.reduce((n, i) => n + this.store.marks(i).length, 0); }

  runBlocks(id: string): { id: string; run: Run; real: boolean }[] { return this.store.runsFor(id).map(r => ({ id: r.id, run: r, real: !!this.store.template(r.templateId) })); }
  trackItem = (_: number, i: HistItem) => i.id;
  toggleGroup(id: string): void { this.openGroups.has(id) ? this.openGroups.delete(id) : this.openGroups.add(id); }
  /** Newest first; two or more editing sessions in a row fold into one expandable line (like autosave versions). */
  timeline(nodeId: string): { id: string; group: boolean; items: HistItem[] }[] {
    const rows: { id: string; group: boolean; items: HistItem[] }[] = [];
    let run: HistItem[] = [];
    const flush = () => { if (run.length > 1) rows.push({ id: 'g-' + run[0].id, group: true, items: run }); else run.forEach(i => rows.push({ id: i.id, group: false, items: [i] })); run = []; };
    for (const it of this.store.historyFor(nodeId)) { if (it.kind === 'edit') run.push(it); else { flush(); rows.push({ id: it.id, group: false, items: [it] }); } }
    flush();
    return rows;
  }
  histIcon(k: HistItem['kind']): 'redact' | 'edit' | 'check' | 'undo' | 'eye' | 'clock' {
    return ({ template: 'redact', edit: 'edit', applied: 'check', unredacted: 'undo', status: 'eye', auto: 'clock' } as const)[k];
  }
  histTitle(it: HistItem): string {
    switch (it.kind) {
      case 'template': return 'Template applied · ' + it.run!.templateName;
      case 'edit': return 'Edited marks';
      case 'applied': return 'Redaction applied';
      case 'unredacted': return 'Unredacted';
      case 'status': return 'Status changed';
      default: return 'Auto-detection found new marks';
    }
  }
  histText(it: HistItem): string {
    const e = it.ev!;
    const n = (v: number) => `${v} ${v === 1 ? 'mark' : 'marks'}`;
    switch (it.kind) {
      case 'edit': return [e.removed ? `Removed ${n(e.removed)}` : '', e.added ? `added ${n(e.added)}` : ''].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) + (e.from ? ` · ${e.from}–${e.to}` : '');
      case 'applied': return `${n(e.count ?? 0)} applied to the document`;
      case 'unredacted': return `${n(e.count ?? 0)} back to Draft`;
      case 'status': return `${e.fromStatus} → ${e.toStatus}`;
      default: return `${n(e.added)} added with ${e.templateName}`;
    }
  }
  initials(name: string): string { return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase(); }
  avatarColor(name: string): string | undefined { return name.startsWith('Nikita') ? undefined : 'var(--color-stone-700)'; }
  runCats(r: RuleSet): string[] {
    if (r.categories.length === PII_CATEGORIES.length) return ['All categories'];
    const l = r.categories.map(c => CATEGORY_LABEL[c]);
    return l.length > 3 ? [...l.slice(0, 3), `+${l.length - 3}`] : l;
  }
  node = nodeById;
  path(id: string): string { const n = nodeById(id); return n.parent ? pathOf(n.parent) : 'Project Alpha'; }

  // ── View model (computed once per change-detection pass) ─────────────────
  get vm(): any {
    const cats = this.store.markCategories();
    const q = this.query.trim().toLowerCase();
    const mcounts = { draft: cats.reduce((n, c) => n + c.draft, 0), applied: cats.reduce((n, c) => n + c.applied, 0) };
    const fil = (c: MarkCat): MarkCat | null => {
      if (this.tab !== 'marks') return c;
      const words = c.words.filter(w => (!q || w.text.toLowerCase().includes(q) || c.label.toLowerCase().includes(q)) && (!this.markFilter || w[this.markFilter] > 0));
      if (!words.length) return null;
      return { ...c, words };
    };
    const shownCats = cats.map(fil).filter((c): c is MarkCat => !!c);
    const docs = this.docRows();
    const flat = [...docs.fresh, ...docs.rest];
    return {
      cats: shownCats, freshCats: shownCats.filter((c: MarkCat) => c.fresh > 0), mcounts, counts: this.docCounts(), ...docs,
      allChecked: flat.length > 0 && flat.every(r => this.checked.has(r.node.id)),
      acts: this.actions(),
    };
  }
  get selCount(): number { return this.tab === 'documents' ? this.checked.size : this.markSel.size; }

  // ── Documents tab ────────────────────────────────────────────────────────
  private tracked(n: DocNode): string[] { return this.store.tracked(n.id); }
  detecting(n: DocNode): boolean { return this.tracked(n).some(i => this.store.status(i) === 'detecting'); }
  private flags(id: string): DocFilter[] {
    const v = this.store.docView(id);
    switch (v.kind) {
      case 'none': return ['none'];
      case 'draft': case 'ready': case 'reviewed': case 'applied': return [v.kind];
      case 'combo': return ['applied', v.rest!];
      default: return [];       // Drafting… / Applying… are not counted in any filter
    }
  }
  private docCounts(): Record<DocFilter, number> {
    const out: Record<DocFilter, number> = { draft: 0, ready: 0, reviewed: 0, applied: 0, none: 0 };
    this.allFiles.filter(i => this.store.inRedaction(i)).forEach(i => this.flags(i).forEach(f => out[f]++));
    return out;
  }
  private matches(n: DocNode): boolean {
    const files = this.tracked(n);
    if (!files.length) return false;
    const q = this.query.trim().toLowerCase();
    if (this.tab === 'documents' && q && !n.name.toLowerCase().includes(q) && !files.some(i => nodeById(i).name.toLowerCase().includes(q))) return false;
    return !this.docFilter || files.some(i => this.flags(i).includes(this.docFilter!));
  }
  /** Rows with marks that auto-detect found since the last visit go on top under "New"; the rest follows. */
  private docRows(): { fresh: Row[]; rest: Row[] } {
    const fresh: Row[] = [], rest: Row[] = [];
    NODES.filter(n => n.kind === 'file' && this.store.inRedaction(n.id) && this.matches(n))
      .forEach(n => (this.store.marksOf(n.id).fresh > 0 ? fresh : rest).push({ node: n, level: 0, hasKids: false }));
    return { fresh, rest };
  }
  toggleFilter(f: DocFilter): void { this.docFilter = this.docFilter === f ? null : f; }
  // ── Auto-detect rules ────────────────────────────────────────────────────
  /** Folders ticked in step 1 (a rule watches folders; loose files in the project root cannot receive uploads). */
  get pickedFolders(): number { return this.minimalRoots().filter(i => nodeById(i).kind === 'folder').length; }
  // columns
  get shownCols() { return COLS.filter(c => this.colsOn[c.id] && (!this.drawer || COMPACT_COLS.includes(c.id))); }
  get gridCols(): string { return `32px ${this.colWidths['name']}px ${this.shownCols.map(c => this.colWidths[c.id] + 'px').join(' ')} minmax(0, 1fr) 48px`; }

  // ── Column resize ────────────────────────────────────────────────────────
  colWidths: Record<string, number> = this.loadColWidths();
  resizingCol: string | null = null;
  readonly markCols: BrCol[] = [
    { id: 'mark', def: 320, min: 176, max: 640, compact: 200 }, { id: 'status', def: 340, min: 232, max: 560, compact: 272 },
    { id: 'docs', def: 144, min: 120, max: 240, compact: 112 }, { id: 'added', def: 168, min: 128, max: 280 },
  ];
  hoverCol: { id: string; left: number; width: number; height: number } | null = null;
  private colX = 0;
  private colW0 = 0;
  private loadColWidths(): Record<string, number> {
    const out: Record<string, number> = {};
    let saved: Record<string, number> = {};
    try { saved = JSON.parse(localStorage.getItem(COLS_KEY) || '{}'); } catch { /* ignore */ }
    for (const [id, r] of Object.entries(COL_W)) out[id] = typeof saved[id] === 'number' ? Math.min(1000, Math.max(64, saved[id])) : r.def;
    return out;
  }
  private saveColWidths(): void { try { localStorage.setItem(COLS_KEY, JSON.stringify(this.colWidths)); } catch { /* ignore */ } }
  private clampCol(id: string, v: number): number { const r = COL_W[id]; return Math.min(r.max, Math.max(r.min, Math.round(v))); }
  colEnter(e: MouseEvent, id: string): void {
    if (this.resizingCol) return;
    const cell = e.currentTarget as HTMLElement;
    const tbl = cell.closest('.tbl--docs') as HTMLElement | null;
    if (!tbl) return;
    // the header cell spans its track plus half of each 8px gap, so its edges, the hover lines and the drag handle coincide
    this.hoverCol = { id, left: cell.offsetLeft, width: cell.offsetWidth, height: tbl.scrollHeight };
  }
  colLeave(): void { if (!this.resizingCol) this.hoverCol = null; }
  startColResize(e: MouseEvent, id: string): void {
    e.preventDefault(); e.stopPropagation();
    this.resizingCol = id; this.colX = e.clientX; this.colW0 = this.colWidths[id];
    document.body.style.cursor = 'col-resize';
    document.addEventListener('mousemove', this.onColMove);
    document.addEventListener('mouseup', this.onColUp);
  }
  private onColMove = (e: MouseEvent): void => {
    const id = this.resizingCol; if (!id) return;
    this.colWidths = { ...this.colWidths, [id]: this.clampCol(id, this.colW0 + e.clientX - this.colX) };
    if (this.hoverCol && this.hoverCol.id === id) this.hoverCol = { ...this.hoverCol, width: this.colWidths[id] };
  };
  private onColUp = (): void => {
    this.saveColWidths();
    this.resizingCol = null; this.hoverCol = null;
    document.body.style.cursor = '';
    document.removeEventListener('mousemove', this.onColMove);
    document.removeEventListener('mouseup', this.onColUp);
  };
  onColKey(e: KeyboardEvent, id: string): void {
    const step = e.shiftKey ? 32 : 8;
    const d = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
    if (!d) return;
    e.preventDefault();
    this.colWidths = { ...this.colWidths, [id]: this.clampCol(id, this.colWidths[id] + d) };
    this.saveColWidths();
  }
  /** Double click: hug the content of the column (widest cell, header label included). */
  resetCol(id: string): void {
    const tbl = document.querySelector('.tbl--docs') as HTMLElement | null;
    const idx = id === 'name' ? 1 : this.shownCols.findIndex(c => c.id === id) + 2;
    if (!tbl || idx < 1) return;
    let w = 0;
    const rows = Array.from(tbl.querySelectorAll<HTMLElement>('.grid'));
    // widen the track temporarily so truncated cells show their natural width, then measure and restore
    const saved = rows.map(r => r.style.gridTemplateColumns);
    rows.forEach(r => {
      const tracks = getComputedStyle(r).gridTemplateColumns.split(' ');
      if (tracks[idx] !== undefined) { tracks[idx] = '2000px'; r.style.gridTemplateColumns = tracks.join(' '); }
    });
    rows.forEach(row => {
      const cell = row.children[idx] as HTMLElement | undefined; if (!cell) return;
      const isHead = row.classList.contains('grid--head');
      const range = document.createRange();
      if (isHead) { const txt = Array.from(cell.childNodes).find(n => n.nodeType === Node.TEXT_NODE && !!n.textContent?.trim()); if (!txt) return; range.selectNodeContents(txt); } else range.selectNodeContents(cell);
      const rr = range.getBoundingClientRect(); if (!rr.width) return;
      w = Math.max(w, rr.right - cell.getBoundingClientRect().left + parseFloat(getComputedStyle(cell).paddingRight || '0'));
    });
    rows.forEach((r, i) => { r.style.gridTemplateColumns = saved[i]; });
    if (!w) return;
    this.colWidths = { ...this.colWidths, [id]: Math.min(1000, Math.max(64, Math.ceil(w))) };
    this.saveColWidths(); this.hoverCol = null;
  }
  /** "17 of 120": pages that carry marks out of all pages of the tracked files that have marks. */
  pagesWithMarks(n: DocNode): string {
    const p = new Set<string>(); let files = 0;
    this.tracked(n).forEach(i => { const ms = this.store.marks(i); if (ms.length) files++; ms.forEach(m => p.add(i + m.page)); });
    if (!p.size) return '—';
    if (!this.pdfPages) { this.pdf.pageSizes().then(s => { this.pdfPages = s.length; this.cdr.detectChanges(); }); return String(p.size); }
    return `${p.size} of ${files * this.pdfPages}`;
  }
  exceptionsOf(n: DocNode): string {
    const r = this.store.runsFor(n.id)[0];
    return r && r.rules.doNotRedact.length ? String(r.rules.doNotRedact.length) : '—';
  }

  // selection
  checkAll(on: boolean, v: { fresh: Row[]; rest: Row[] }): void { this.checked = new Set(on ? [...v.fresh, ...v.rest].map(r => r.node.id) : []); }
  toggleCheck(id: string, on: boolean): void { on ? this.checked.add(id) : this.checked.delete(id); }
  /** The object being worked on: the checked rows, or — while a row menu is open — that row (its actions are mirrored in the toolbar). */
  private activeIds(): string[] { return this.checked.size ? [...this.checked] : this.menuRow ? [this.menuRow] : []; }
  private activeFiles(): string[] { return [...new Set(this.activeIds().flatMap(id => this.tracked(nodeById(id))))]; }

  // actions
  readonly statusMenu: DroplistItem[] = [{ id: 'draft', label: 'Draft' }, { id: 'ready', label: 'Ready for review' }, { id: 'reviewed', label: 'Reviewed' }];
  private get allReady(): boolean { return this.allFiles.filter(i => this.store.inRedaction(i)).every(i => this.store.status(i) !== 'detecting'); }
  private actions(): Act[] {
    if (this.tab !== 'documents') return [];
    const files = this.activeFiles();
    if (!files.length) return [];
    const drafting = files.some(i => this.store.status(i) === 'detecting');
    const reviewable = files.filter(i => this.store.canSetStatus(i));
    const withMarks = files.filter(i => this.store.hasMarks(i) && this.store.status(i) !== 'detecting');
    const out: Act[] = [];
    if (this.allReady && withMarks.length) out.push({ id: 'review', label: 'Review', icon: 'eye' });
    if (!drafting && reviewable.length) out.push({ id: 'apply', label: 'Apply', icon: 'check' });
    if (files.some(i => this.store.count(i, 'applied') > 0)) out.push({ id: 'unredact', label: 'Unredact', icon: 'undo' });
    if (!drafting && !withMarks.length && files.length) out.push({ id: 'redact', label: 'Redact', icon: 'redact' });
    // history belongs to one object: shown only while a single row is selected
    if (this.activeIds().length === 1) out.push({ id: 'history', label: 'View version history', icon: 'clock' });
    this.actMode = this.fitMode(out.length);
    return out;
  }
  private fitMode(n: number): 'full' | 'icon' | 'more' {
    const free = this.toolsW - 170 - 330 - 120 - 48;       // New redaction + search + "Selected: N" + gaps
    if (n * 138 + (this.activeIds().length === 1 ? 60 : 0) <= free) return 'full';
    return n === 1 ? 'icon' : 'more';
  }
  moreItems(acts: Act[]): DroplistItem[] {
    return this.menus.get('act|' + acts.map(a => a.id).join(','),
      () => acts.map(a => a.id === 'status' ? { id: 'status', label: a.label, icon: a.icon, children: this.statusMenu } : { id: a.id, label: a.label, icon: a.icon }));
  }
  onActMenu(item: DroplistItem): void {
    this.actMenu = false;
    if (['draft', 'ready', 'reviewed'].includes(item.id)) this.bulkStatus(item.id);
    else this.runAct(item.id as ActId);
  }
  runAct(id: ActId): void {
    const files = this.activeFiles();
    switch (id) {
      case 'apply': { const n = this.store.apply(files.filter(i => this.store.canSetStatus(i)));
        this.toast.show({ variant: 'success', message: 'Redaction marks are being applied. It can take a few moments.', duration: 4000 }); void n; break; }
      case 'unredact': { const n = this.store.unredact(files);
        this.toast.show({ variant: 'success', message: `Redaction removed from ${n} file${n === 1 ? '' : 's'}`, duration: 3000 }); break; }
      case 'review': this.openViewer(files.filter(i => this.store.hasMarks(i) && this.store.status(i) !== 'detecting'), 0, files.length > 1); break;
      case 'redact': this.checked = new Set(this.activeIds()); this.menuRow = null; this.startWizard(); return;
      case 'history': { const id = this.activeIds()[0]; this.menuRow = null; if (id) this.openHistory(nodeById(id)); return; }
      default: return;
    }
    this.checked.clear(); this.menuRow = null;
  }
  bulkStatus(s: string): void {
    this.statusOpen = false;
    const n = this.store.setStatus(this.activeFiles(), s as 'draft' | 'ready' | 'reviewed');
    this.toast.show({ variant: n ? 'success' : 'info', duration: 3000,
      message: n ? `${n} file${n === 1 ? '' : 's'} changed to ${STATUS_LABEL[s as 'draft'].toLowerCase()}` : 'Nothing to update' });
    this.checked.clear(); this.menuRow = null;
  }
  rowStatus(n: DocNode, s: StatusChipPick): void {
    const c = this.store.setStatus(this.tracked(n), s);
    this.toast.show({ variant: 'success', duration: 3000, message: c > 1 ? `${c} files changed to ${STATUS_LABEL[s].toLowerCase()}` : `Status changed to ${STATUS_LABEL[s].toLowerCase()}` });
  }

  private menus = new Memo<DroplistItem[]>();
  /** The ⋯ menu of a row: the same actions as the toolbar, for that row's files only. */
  rowMenu(n: DocNode): DroplistItem[] {
    const files = this.tracked(n);
    const drafting = files.some(i => this.store.status(i) === 'detecting');
    const reviewable = files.some(i => this.store.canSetStatus(i));
    const applied = files.some(i => this.store.count(i, 'applied') > 0);
    const review = this.allReady && files.some(i => this.store.hasMarks(i));
    const redact = !drafting && files.length > 0 && !files.some(i => this.store.hasMarks(i));
    return this.menus.get(`row|${drafting}|${reviewable}|${applied}|${review}|${redact}|${files.length > 0}`, () => [
      ...(review ? [{ id: 'review', label: 'Review', icon: 'eye' as const }] : []),
      ...(!drafting && reviewable ? [{ id: 'apply', label: 'Apply', icon: 'check' as const }] : []),
      ...(applied ? [{ id: 'unredact', label: 'Unredact', icon: 'undo' as const }] : []),
      ...(redact ? [{ id: 'redact', label: 'Redact', icon: 'redact' as const }] : []),
      ...(files.length ? [{ id: 'history', label: 'View version history', icon: 'clock' as const }] : []),
    ]);
  }
  onRowMenu(n: DocNode, item: DroplistItem): void {
    const files = this.tracked(n);
    switch (item.id) {
      case 'apply': this.store.apply(files.filter(i => this.store.canSetStatus(i)));
        this.toast.show({ variant: 'success', message: 'Redaction marks are being applied. It can take a few moments.', duration: 4000 }); break;
      case 'unredact': { const c = this.store.unredact(files);
        this.toast.show({ variant: 'success', message: `Redaction removed from ${c} file${c === 1 ? '' : 's'}`, duration: 3000 }); break; }
      case 'review': this.openRow(n); break;
      case 'history': this.openHistory(n); break;
      case 'redact': this.checked = new Set([n.id]); this.menuRow = null; this.startWizard(); return;
      default: if (['draft', 'ready', 'reviewed'].includes(item.id)) this.rowStatus(n, item.id as StatusChipPick);
    }
    this.menuRow = null;
  }

  // Viewer
  private rowFiles(n: DocNode): string[] { return this.tracked(n).filter(i => this.store.hasMarks(i)); }
  openRow(n: DocNode): void {
    const f = this.rowFiles(n);
    if (!f.length) { this.toast.show({ variant: 'info', message: 'No marks to review yet', duration: 3000 }); return; }
    this.openViewer(f, 0);
  }
  /** Click anywhere on a file row opens the viewer; folders expand. Controls inside the row keep their own click. */
  onRowClick(n: DocNode, e: MouseEvent): void {
    if ((e.target as HTMLElement).closest('fvdr-checkbox, button, fvdr-br-status, fvdr-status-chip, .acts, .auto, fvdr-droplist, .tplpop')) return;
    if (n.kind === 'folder') { this.toggleOpen(n.id); return; }
    if (this.allReady && this.store.hasMarks(n.id)) this.openRow(n);
  }
  /** Expands the table down to a folder (used when the viewer's folder breadcrumb is clicked). */
  reveal(id: string): void {
    this.view = 'main'; this.tab = 'documents';
    for (let n = id ? nodeById(id) : null; n; n = n.parent ? nodeById(n.parent) : null) this.open.add(n.id);
    this.crumbs();
  }
  openViewer(ids: string[], index: number, review = false): void { if (ids.length) this.viewRequest.emit({ ids, index, review }); }

  // ── Marks tab ────────────────────────────────────────────────────────────
  catKey(c: MarkCat): string { return 'c:' + c.kind; }
  wordKey(w: MarkWord): string { return `w:${w.kind}|${w.key}`; }
  catIcon(kind: MarkKind) { return PII_CATEGORIES.find(c => c.id === kind)?.icon ?? (kind === 'keyword' ? 'edit' as const : null); }
  toggleCat(kind: string): void { this.openCats.has(kind) ? this.openCats.delete(kind) : this.openCats.add(kind); }
  toggleCatsAll(cats: MarkCat[]): void { this.openCats = this.openCats.size === cats.length ? new Set() : new Set(cats.map(c => c.kind)); }
  catPartial(c: MarkCat): boolean { return !this.markSel.has(this.catKey(c)) && c.words.some(w => this.markSel.has(this.wordKey(w))); }
  wordSel(c: MarkCat, w: MarkWord): boolean { return this.markSel.has(this.catKey(c)) || this.markSel.has(this.wordKey(w)); }
  /** Ticking a word under a selected category keeps the others selected; ticking the last missing one selects the whole category. */
  wordToggle(c: MarkCat, w: MarkWord, on: boolean): void {
    if (this.markSel.has(this.catKey(c))) {
      if (on) return;
      this.markSel.delete(this.catKey(c));
      c.words.filter(x => x.key !== w.key).forEach(x => this.markSel.add(this.wordKey(x)));
      return;
    }
    on ? this.markSel.add(this.wordKey(w)) : this.markSel.delete(this.wordKey(w));
    if (c.words.every(x => this.markSel.has(this.wordKey(x)))) { c.words.forEach(x => this.markSel.delete(this.wordKey(x))); this.markSel.add(this.catKey(c)); }
  }
  catToggle(c: MarkCat, on: boolean): void { c.words.forEach(x => this.markSel.delete(this.wordKey(x))); on ? this.markSel.add(this.catKey(c)) : this.markSel.delete(this.catKey(c)); }
  markToggle(key: string, on: boolean): void { on ? this.markSel.add(key) : this.markSel.delete(key); }
  markCheckAll(on: boolean, cats: MarkCat[]): void { this.markSel = new Set(on ? cats.map(c => this.catKey(c)) : []); }

  /** The selected marks as (kind, text | null) targets — a category means all of its marks. */
  private targets(): { kind: MarkKind; text: string | null; label: string; words: string[] }[] {
    const cats = this.store.markCategories();
    const out: { kind: MarkKind; text: string | null; label: string; words: string[] }[] = [];
    for (const c of cats) {
      if (this.markSel.has(this.catKey(c))) { out.push({ kind: c.kind, text: null, label: c.label, words: c.words.map(w => w.text) }); continue; }
      c.words.filter(w => this.markSel.has(this.wordKey(w))).forEach(w => out.push({ kind: c.kind, text: w.text, label: w.text, words: [w.text] }));
    }
    return out;
  }
  private uniqDocs(t: { kind: MarkKind; text: string | null }[]): { marks: number; docs: number } {
    const docs = new Set<string>(); let marks = 0;
    t.forEach(x => this.store.docsOfMark(x.kind, x.text).forEach(d => { docs.add(d.docId); marks += d.n; }));
    return { marks, docs: docs.size };
  }
  /** Marks tab › Apply: applies the draft marks of the selected marks / categories in all files. */
  applySelectedMarks(): void {
    let marks = 0, docs = 0;
    this.targets().forEach(x => { const r = this.store.applyMarks(x.kind, x.text); marks += r.marks; docs += r.docs; });
    if (!marks) { this.toast.show({ variant: 'info', message: 'No draft marks to apply', duration: 3000 }); return; }
    this.toast.show({ variant: 'success', duration: 4000, message: `${marks} marks applied in ${docs} document${docs === 1 ? '' : 's'}. It can take a few moments.` });
  }
  delExc = false;
  deleteText = '';
  deleteName = '';
  askDelete(): void {
    const t = this.targets();
    const c = this.uniqDocs(t);
    this.deleteName = t.length === 1 ? `“${t[0].label}”` : `${t.length} selected marks`;
    this.deleteText = ` will be deleted from all files where ${t.length === 1 ? 'it’s' : 'they’re'} marked: ${c.marks} marks in ${c.docs} documents. You can’t undo this action.`;
    this.delExc = false; this.excTpls = new Set(this.store.templates.slice(0, 2).map(t => t.id));
    this.deleteOpen = true;
  }
  doDelete(): void {
    if (this.delExc && !this.excTpls.size) { this.toast.show({ variant: 'error', message: 'Select at least one template', duration: 4000 }); return; }
    this.deleteOpen = false;
    const t = this.targets();
    let marks = 0;
    if (this.delExc) this.store.addExceptions([...this.excTpls], [...new Set(t.flatMap(x => x.words))]);
    t.forEach(x => (marks += this.store.deleteMarks(x.kind, x.text).marks));
    this.markSel.clear(); this.closeDrawer();
    this.toast.show({ variant: 'success', message: `${marks} marks deleted${this.delExc ? ` · added to exceptions in ${this.excTpls.size} template${this.excTpls.size === 1 ? '' : 's'}` : ''}`, duration: 4000 });
  }
  get excLabel(): string { const t = this.targets(); return t.length === 1 ? `“${t[0].label}”` : 'selected marks'; }
  askExceptions(): void { this.excTpls = new Set(this.store.templates.slice(0, 2).map(t => t.id)); this.excDelete = true; this.excOpen = true; }
  toggleExcTpl(id: string, on: boolean): void { on ? this.excTpls.add(id) : this.excTpls.delete(id); }
  doExceptions(): void {
    if (!this.excTpls.size) { this.toast.show({ variant: 'error', message: 'Select at least one template', duration: 4000 }); return; }
    const t = this.targets();
    this.store.addExceptions([...this.excTpls], [...new Set(t.flatMap(x => x.words))]);
    let removed = 0;
    if (this.excDelete) t.forEach(x => (removed += this.store.deleteMarks(x.kind, x.text).marks));
    this.excOpen = false; this.markSel.clear(); this.closeDrawer();
    this.toast.show({ variant: 'success', duration: 4000,
      message: `Added to exceptions in ${this.excTpls.size} template${this.excTpls.size === 1 ? '' : 's'}${this.excDelete ? ` · ${removed} marks deleted` : ''}` });
  }
}
