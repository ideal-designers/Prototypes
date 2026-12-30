import { Component, EventEmitter, HostListener, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DS_COMPONENTS, ToastService } from '../../shared/ds';
import { BrStore, SyncRule } from './br-store.service';
import { BrColsDirective, BrCol } from './br-cols.directive';
import { CATEGORY_LABEL, PII_CATEGORIES, RuleSet, nodeById } from './bulk-redaction.data';

/** Redaction › Templates › Auto-detection rules: every rule that keeps checking new files in its folders with a template. */
@Component({
  selector: 'fvdr-br-sync-rules',
  standalone: true,
  imports: [CommonModule, ...DS_COMPONENTS, BrColsDirective],
  template: `
    <div class="tbl">
           <div class="rules__tbl" [brCols]="ruleCols" brColsKey="rules-v1" [brColsLead]="0" [brColsTailPx]="104">
            <fvdr-inline-message class="sync__lead" variant="info" size="m"
              text="A rule checks new files in its folders with the template it was created with. To add one, tick “Automatically detect marks in new files” when you start a redaction."></fvdr-inline-message>
            <div class="grid grid--head grid--sync">
              <span class="h">Folders</span><span class="h">Template</span><span class="h">Status</span><span class="h">Since</span><span></span><span class="h h--end"></span>
            </div>
            <div class="grid grid--row grid--sync" *ngFor="let ru of store.syncRules; trackBy: trackRule">
              <span class="sname"><fvdr-icon name="folder"></fvdr-icon><span class="sname__t">{{ scopeLabel(ru) }}</span>
                <span class="sname__pop" *ngIf="!ru.project && ru.scope.length > 2"><span *ngFor="let f of scopeNames(ru)"><fvdr-icon name="folder"></fvdr-icon>{{ f }}</span></span>
              </span>
              <span class="tpls" (click)="$event.stopPropagation()">
                <button type="button" class="tpl" (click)="tplPop = tplPop === ru.id ? null : ru.id"><fvdr-chip [label]="ru.templateName" variant="indigo" size="m"></fvdr-chip></button>
                <div class="tplpop" *ngIf="tplPop === ru.id" role="dialog">
                  <div class="tplpop__blk">
                    <div class="run__chips">
                      <fvdr-chip *ngFor="let c of runCats(ru.rules)" [label]="c" variant="indigo" size="m"></fvdr-chip>
                      <fvdr-chip *ngIf="ru.rules.doNotRedact.length" [label]="ru.rules.doNotRedact.length + (ru.rules.doNotRedact.length === 1 ? ' exception' : ' exceptions')" variant="orange" size="m"></fvdr-chip>
                      <fvdr-chip *ngIf="ru.rules.keywords.length" [label]="ru.rules.keywords.length + (ru.rules.keywords.length === 1 ? ' term' : ' terms')" variant="indigo" size="m"></fvdr-chip>
                      <small class="tplpop__none" *ngIf="!ru.rules.categories.length && !ru.rules.keywords.length">No rules</small>
                    </div>
                    <button type="button" class="tplpop__link" *ngIf="ru.templateId" (click)="tplPop = null; manageTemplates.emit()">Manage this template<fvdr-icon name="arrow-right"></fvdr-icon></button>
                  </div>
                </div>
              </span>
              <span class="sst">
                <fvdr-chip *ngIf="ru.enabled" label="Active" variant="green" size="m"></fvdr-chip>
                <fvdr-chip *ngIf="!ru.enabled" label="Paused" variant="grey" size="m"></fvdr-chip>
              </span>
              <span class="since">{{ ru.enabled ? ru.since : 'Paused ' + ru.pausedAt }}</span>
              <span></span>
              <span class="sact">
                <!-- re-created after a cancelled confirmation so it falls back to the real state of the rule -->
                <fvdr-toggle *ngFor="let k of [toggleRev]" size="s" [checked]="ru.enabled" (checkedChange)="onRuleToggle(ru, $event)" [fvdrTooltip]="ru.enabled ? 'Pause auto-detect' : 'Turn auto-detect on'" tooltipPosition="top"></fvdr-toggle>
                <button type="button" class="ico" fvdrTooltip="Remove rule" tooltipPosition="top" (click)="askRemove(ru)"><fvdr-icon name="trash"></fvdr-icon></button>
              </span>
            </div>
            <div class="none" *ngIf="!store.syncRules.length">
              No auto-detect rules yet. Start a redaction and tick “Detect marks in new files added to selected folders”.
            </div>
           </div>
    </div>

    <!-- Auto-detect: turning a rule on. Tells how many files in its folders were not checked with the template yet -->
    <fvdr-modal [visible]="!!gapRule" title="Turn auto-detect on" size="s" (closed)="cancelGap()">
      <p class="mtxt" *ngIf="gapRule as ru">
        <b>{{ ru.missed }} {{ ru.missed === 1 ? 'file' : 'files' }}</b> in <b>{{ scopeLabel(ru) }}</b> {{ ru.missed === 1 ? 'was' : 'were' }} added while auto-detect was off and {{ ru.missed === 1 ? 'hasn’t' : 'haven’t' }} been checked with <b>{{ ru.templateName }}</b>.
        The redaction will be applied to {{ ru.missed === 1 ? 'it' : 'them' }} now, and new files will be checked automatically.
      </p>
      <div class="mfoot"><fvdr-btn label="Cancel" variant="secondary" (clicked)="cancelGap()"></fvdr-btn><fvdr-btn label="Turn on" variant="primary" (clicked)="confirmGap()"></fvdr-btn></div>
    </fvdr-modal>

    <!-- Auto-detect: turning a rule off (error prevention) -->
    <fvdr-modal [visible]="!!pauseRuleFor" title="Turn auto-detect off?" size="s" (closed)="cancelPause()">
      <p class="mtxt" *ngIf="pauseRuleFor as ru">New files added to <b>{{ scopeLabel(ru) }}</b> will no longer get marks from <b>{{ ru.templateName }}</b> automatically. Files that were already checked keep their marks. You can turn it back on any time.</p>
      <div class="mfoot"><fvdr-btn label="Cancel" variant="secondary" (clicked)="cancelPause()"></fvdr-btn><fvdr-btn label="Turn off" variant="danger" (clicked)="confirmPause()"></fvdr-btn></div>
    </fvdr-modal>

    <fvdr-modal [visible]="!!removeRuleFor" title="Remove auto-detect rule" size="s" (closed)="removeRuleFor = null">
      <p class="mtxt" *ngIf="removeRuleFor as ru">New files in <b>{{ scopeLabel(ru) }}</b> will no longer be checked with {{ ru.templateName }}. Marks that were already created stay as they are.</p>
      <div class="mfoot"><fvdr-btn label="Cancel" variant="secondary" (clicked)="removeRuleFor = null"></fvdr-btn><fvdr-btn label="Remove" variant="danger" (clicked)="doRemoveRule()"></fvdr-btn></div>
    </fvdr-modal>


  `,
  styles: [`
    :host { display: block; flex: 1; min-height: 0; overflow-y: auto; font-family: var(--font-family); color: var(--color-text-primary); }
    .tbl { padding: var(--space-4) var(--space-6) var(--space-12); }
    .rules__tbl { min-height: 320px; }
    .grid { display: grid; align-items: center; min-height: 48px; }
    .grid--head { position: relative; background: var(--color-stone-200); border-radius: var(--radius-sm); font-weight: var(--font-weight-semi); }
    .grid--row { border-radius: var(--radius-sm); cursor: default; }
    .grid--row:hover { background: var(--color-hover-bg); }
    .h { display: inline-flex; align-items: center; gap: var(--space-2); min-width: 0; }
    .h--end { justify-content: flex-end; }
    /* the remove icon shows only while the row is hovered or focused */
    .grid--sync .sact .ico { visibility: hidden; }
    .grid--sync:hover .sact .ico, .grid--sync .sact .ico:focus-visible { visibility: visible; }
    .sync__lead { display: block; margin: 0 0 var(--space-4); }
    .sname { display: inline-flex; align-items: center; gap: var(--space-2); min-width: 0; position: relative; }
    .sname__pop { display: none; position: absolute; top: calc(100% + var(--space-1)); left: 0; z-index: 40; min-width: 220px; flex-direction: column; gap: 0; padding: var(--space-2) var(--space-3); background: var(--color-stone-0); border-radius: var(--radius-sm); box-shadow: var(--shadow-popup); }
    .sname__pop > span { display: flex; align-items: center; gap: var(--space-2); height: 32px; }
    .sname:hover .sname__pop { display: flex; }
    .sname fvdr-icon { color: var(--color-icon); flex-shrink: 0; }
    .sname__t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .since { color: var(--color-text-secondary); font-size: var(--font-size-base); }
    .sst { display: inline-flex; align-items: center; gap: var(--space-2); }
    .sact { display: inline-flex; align-items: center; justify-content: flex-end; gap: var(--space-2); }
    .tpls { min-width: 0; position: relative; display: flex; align-items: center; gap: var(--space-1); flex-wrap: nowrap; }
    .tplpop { position: absolute; top: calc(100% + var(--space-1)); left: 0; z-index: 40; width: 300px; display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-3); background: var(--color-stone-0); border-radius: var(--radius-sm); box-shadow: var(--shadow-popup); }
    .tplpop__blk { display: flex; flex-direction: column; gap: var(--space-3); align-items: flex-start; }
    .tplpop__link { display: inline-flex; align-items: center; gap: var(--space-1); padding: 0; border: 0; background: transparent; cursor: pointer; font: inherit; font-weight: var(--font-weight-semi); color: var(--color-primary-600); }
    .tplpop__link:hover { color: var(--color-primary-700); text-decoration: underline; }
    .tplpop__none { color: var(--color-text-secondary); }
    .tpl { display: inline-flex; align-items: center; gap: var(--space-1); padding: 0; border: 0; background: transparent; cursor: pointer; border-radius: var(--radius-sm); }
    .tpl:hover { filter: brightness(0.96); }
    .run__chips { display: flex; flex-wrap: wrap; gap: var(--space-1); }
    .ico { display: inline-flex; width: 28px; height: 28px; align-items: center; justify-content: center; border: none; background: transparent; cursor: pointer;
      border-radius: var(--radius-sm); color: var(--color-text-secondary); }
    .ico:hover { background: var(--color-stone-300); color: var(--color-text-primary); }
    .none { color: var(--color-text-secondary); text-align: center; padding: var(--space-8); }
    .mtxt { margin: 0 0 var(--space-4); }
    .mfoot { display: flex; justify-content: flex-end; gap: var(--space-2); margin-top: var(--space-2); }
  `],
})
export class BrSyncRulesComponent {
  store = inject(BrStore);
  private toast = inject(ToastService);
  @Output() manageTemplates = new EventEmitter<void>();
  tplPop: string | null = null;

  @HostListener('document:click') closePop(): void { this.tplPop = null; }

  readonly ruleCols: BrCol[] = [
    { id: 'folders', def: 360, min: 208, max: 720 }, { id: 'template', def: 272, min: 176, max: 480 },
    { id: 'status', def: 168, min: 128, max: 300 }, { id: 'since', def: 208, min: 144, max: 320 },
  ];

  readonly trackRule = (_: number, r: SyncRule) => r.id;
  scopeNames(r: SyncRule): string[] { return r.scope.map(i => nodeById(i).name); }
  scopeLabel(r: SyncRule): string {
    if (r.project) return 'Whole project';
    const n = r.scope.map(i => nodeById(i).name);
    return n.length > 2 ? `${n[0]}, ${n[1]} +${n.length - 2}` : n.join(', ');
  }

  gapRule: SyncRule | null = null;
  pauseRuleFor: SyncRule | null = null;
  removeRuleFor: SyncRule | null = null;
  /** Switching a rule off asks first; switching it on asks only when files piled up while it was off. */
  onRuleToggle(r: SyncRule, on: boolean): void {
    if (!on) { this.pauseRuleFor = r; return; }
    if (!r.missed) { this.store.enableRule(r.id, 'new'); this.toast.show({ variant: 'success', message: 'Auto-detect is on', duration: 4000 }); return; }
    this.gapRule = r;
  }
  confirmGap(): void {
    const r = this.gapRule; if (!r) return;
    const n = r.missed;
    this.store.enableRule(r.id, 'catch');
    this.gapRule = null; this.toggleRev++;
    this.toast.show({ variant: 'success', message: `Auto-detect is on. Checking ${n} ${n === 1 ? 'file' : 'files'} now`, duration: 5000 });
  }
  toggleRev = 0;
  cancelGap(): void { this.gapRule = null; this.toggleRev++; }
  confirmPause(): void {
    const r = this.pauseRuleFor; if (!r) return;
    this.store.pauseRule(r.id);
    this.pauseRuleFor = null; this.toggleRev++;
    this.toast.show({ variant: 'success', message: 'Auto-detect is off', duration: 4000 });
  }
  cancelPause(): void { this.pauseRuleFor = null; this.toggleRev++; }
  askRemove(r: SyncRule): void { this.removeRuleFor = r; }
  doRemoveRule(): void { if (this.removeRuleFor) this.store.removeRule(this.removeRuleFor.id); this.removeRuleFor = null; this.toast.show({ variant: 'success', message: 'Auto-detect rule removed', duration: 4000 }); }


  runCats(r: RuleSet): string[] {
    if (r.categories.length === PII_CATEGORIES.length) return ['All categories'];
    const l = r.categories.map(c => CATEGORY_LABEL[c]);
    return l.length > 3 ? [...l.slice(0, 3), `+${l.length - 3}`] : l;
  }
}
