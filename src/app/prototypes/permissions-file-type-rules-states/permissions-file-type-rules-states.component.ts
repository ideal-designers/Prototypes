import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DS_COMPONENTS } from '../../shared/ds';

/**
 * Permissions — File type rules, states. One screen with the three cases that can show up
 * together: a conflict error, a warning and the files-changed counter (per file type).
 * Variant A is the Figma layout as drawn; B and C are alternatives that keep the footer short.
 */
type Variant = 'a' | 'b' | 'c';

const VARIANTS: Array<{ id: Variant; label: string; hint: string }> = [
  { id: 'a', label: 'A · Figma', hint: 'Stacked banners in the footer, full sentences' },
  { id: 'b', label: 'B · Compact footer', hint: 'One status line, messages open on click' },
  { id: 'c', label: 'C · Inline', hint: 'Messages sit in the row, footer keeps only the counter' },
];

const ERROR_TEXT = 'XLSX is already set by another rule for All groups. Remove XLSX from this rule or edit the existing rule.';
const ERROR_SHORT = 'Another rule already sets XLSX for All groups';
const WARNING_TEXT = 'Some files are in folders with Manage permission. Saving skips them, as access can\u2019t be lowered there.';
const WARNING_SHORT = 'Skips files in Manage folders';

@Component({
  selector: 'app-permissions-file-type-rules-states',
  standalone: true,
  imports: [CommonModule, ...DS_COMPONENTS],
  template: `
    <div class="page">
      <header class="head">
        <h1 class="title">File type rules — error, warning and counter</h1>
        <p class="sub">{{ hint() }}</p>
        <div class="switch" role="tablist">
          <button
            type="button"
            *ngFor="let v of variants"
            class="seg"
            [class.is-active]="variant() === v.id"
            (click)="setVariant(v.id)"
          >{{ v.label }}</button>
        </div>
      </header>

      <div class="table">
        <div class="thead">
          <span>File type</span>
          <span>Groups</span>
          <span>Permissions</span>
        </div>

        <!-- Draft row with a conflict -->
        <div class="tr">
          <div class="cell cell--types">
            <div class="field field--error">
              <span class="chip">XLSX<fvdr-icon name="close" /></span>
              <fvdr-icon name="chevron-down" class="field-chev" />
            </div>
            <button
              *ngIf="variant() !== 'c'"
              type="button"
              class="msg-icon msg-icon--error"
              aria-label="Conflict"
              [fvdrTooltip]="errorShort"
              tooltipPosition="top"
            ><fvdr-icon name="error" /></button>
            <div class="inline-error" *ngIf="variant() === 'c'">{{ errorShort }}</div>
          </div>
          <div class="cell">
            <span class="chip chip--group"><fvdr-icon name="users-groups" />All groups<fvdr-icon name="close" /></span>
          </div>
          <div class="cell"><span class="perm">Original</span></div>
        </div>

        <!-- Saved rule the conflict refers to -->
        <div class="tr">
          <div class="cell">
            <span class="chip">XLSX</span><span class="chip">CSV</span><span class="chip">XLS</span>
          </div>
          <div class="cell">
            <span class="chip chip--group"><fvdr-icon name="users-groups" />All groups</span>
          </div>
          <div class="cell"><span class="perm">Original</span></div>
        </div>

        <!-- Saved rule -->
        <div class="tr">
          <div class="cell"><span class="chip">DOC</span></div>
          <div class="cell">
            <span class="chip chip--group"><fvdr-icon name="participants" />Bidder Seller</span>
            <span class="chip chip--group"><fvdr-icon name="participants" />Seller</span>
          </div>
          <div class="cell"><span class="perm">Encrypted</span></div>
        </div>

        <!-- Warning row -->
        <div class="tr tr--warning">
          <div class="cell cell--types">
            <span class="chip">RAW</span>
            <button
              *ngIf="variant() !== 'c'"
              type="button"
              class="msg-icon msg-icon--warning"
              aria-label="Warning"
              [fvdrTooltip]="warningShort"
              tooltipPosition="top"
            ><fvdr-icon name="warning" /></button>
          </div>
          <div class="cell">
            <span class="chip chip--group"><fvdr-icon name="users-groups" />All groups</span>
          </div>
          <div class="cell">
            <span class="perm">View</span>
            <span class="inline-warning" *ngIf="variant() === 'c'"><fvdr-icon name="warning" />{{ warningShort }}</span>
          </div>
        </div>
      </div>

      <footer class="footer">
        <div class="actions">
          <fvdr-btn variant="secondary" label="Cancel" />
          <fvdr-btn label="Save" [disabled]="true" />
        </div>

        <!-- A: stacked banners exactly as in Figma -->
        <div class="status" *ngIf="variant() === 'a'">
          <div class="banner banner--success">
            <fvdr-icon name="finished" />
            <span>54 files will be updated (42 XLS, 12 CSV)</span>
          </div>
          <div class="banner banner--error">
            <fvdr-icon name="error" />
            <span>{{ errorText }}</span>
          </div>
          <div class="banner banner--warning">
            <fvdr-icon name="warning" />
            <span>{{ warningText }}</span>
          </div>
        </div>

        <!-- B: one status line, messages open on click -->
        <div class="status status--line" *ngIf="variant() === 'b'">
          <span class="counter">
            <fvdr-icon name="finished" />
            <strong>54 files</strong>
            <span class="per-type">XLS 42 · CSV 12</span>
          </span>
          <button type="button" class="pill pill--error" (click)="togglePopover()">
            <fvdr-icon name="error" />1 error
          </button>
          <button type="button" class="pill pill--warning" (click)="togglePopover()">
            <fvdr-icon name="warning" />1 warning
          </button>
          <div class="popover" *ngIf="popoverOpen()">
            <div class="pop-row"><fvdr-icon name="error" class="ic-error" /><span>{{ errorText }}</span></div>
            <div class="pop-row"><fvdr-icon name="warning" class="ic-warning" /><span>{{ warningText }}</span></div>
          </div>
        </div>

        <!-- C: counter only; messages live in the rows -->
        <div class="status status--line" *ngIf="variant() === 'c'">
          <span class="counter">
            <fvdr-icon name="finished" />
            <span>54 files will be updated</span>
            <span class="per-type">XLS 42 · CSV 12</span>
          </span>
        </div>
      </footer>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .page { background: var(--color-stone-0); color: var(--color-text-primary); font-family: var(--font-family); font-size: var(--font-size-base); padding: var(--space-6); min-height: 100vh; box-sizing: border-box; }
    .head { display: flex; flex-direction: column; gap: var(--space-2); margin-bottom: var(--space-6); }
    .title { margin: 0; font-size: var(--font-size-md); font-weight: 600; }
    .sub { margin: 0; color: var(--color-text-secondary); font-size: var(--text-caption1-size); }
    .switch { display: inline-flex; gap: var(--space-1); padding: var(--space-1); background: var(--color-stone-200); border-radius: var(--radius-sm); align-self: flex-start; }
    .seg { border: none; background: transparent; padding: var(--space-2) var(--space-3); border-radius: var(--radius-sm); font-size: var(--font-size-base); color: var(--color-text-secondary); cursor: pointer; }
    .seg.is-active { background: var(--color-stone-0); color: var(--color-text-primary); font-weight: 600; }

    .table { border: 1px solid var(--color-divider); border-radius: var(--radius-md); overflow: hidden; }
    .thead, .tr { display: grid; grid-template-columns: 320px 320px minmax(0, 1fr); align-items: center; column-gap: var(--space-4); padding: 0 var(--space-4); box-sizing: border-box; }
    .thead { height: 40px; background: var(--color-stone-200); font-size: var(--font-size-base); font-weight: 600; color: var(--color-text-secondary); }
    .tr { min-height: 48px; padding-top: var(--space-2); padding-bottom: var(--space-2); border-top: 1px solid var(--color-divider); }
    .tr--warning { background: var(--color-warning-bg); }

    .cell { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-1); min-width: 0; }
    .cell--types { position: relative; }
    .chip { display: inline-flex; align-items: center; gap: var(--space-1); height: 24px; padding: 0 var(--space-2); background: var(--color-stone-300); border-radius: var(--radius-sm); font-size: var(--text-caption1-size); white-space: nowrap; }
    .chip fvdr-icon { font-size: 16px; flex-shrink: 0; }
    .chip--group fvdr-icon { color: var(--primitive-indigo-500); }
    .chip button, .chip .chip-x { color: var(--color-stone-600); }
    .perm { font-size: var(--font-size-base); }

    .field { position: relative; display: flex; align-items: center; gap: var(--space-1); flex: 1; min-width: 0; min-height: 32px; padding: 4px var(--space-8) 4px var(--space-3); box-sizing: border-box; background: var(--color-stone-0); border: 1px solid var(--color-stone-500); border-radius: var(--radius-sm); }
    .field--error { border-color: var(--color-error-600); }
    .field-chev { position: absolute; right: var(--space-2); top: 50%; transform: translateY(-50%); color: var(--color-stone-600); }

    .msg-icon { display: inline-flex; padding: 0; border: none; background: none; cursor: pointer; font-size: 16px; }
    .msg-icon--error { color: var(--color-error-600); }
    .msg-icon--warning { color: var(--primitive-yellow-700); }
    .cell--types .msg-icon { margin-left: var(--space-1); }
    .inline-error { width: 100%; font-size: var(--text-caption1-size); color: var(--color-error-600); }
    .inline-warning { display: inline-flex; align-items: center; gap: var(--space-1); margin-left: var(--space-2); font-size: var(--text-caption1-size); color: var(--color-text-primary); }
    .inline-warning fvdr-icon { color: var(--primitive-yellow-700); font-size: 16px; }

    .footer { position: relative; display: flex; align-items: flex-start; gap: var(--space-4); margin-top: var(--space-6); padding: var(--space-4) var(--space-6); background: var(--color-stone-0); border-top: 1px solid var(--color-divider); }
    .actions { display: flex; gap: var(--space-2); flex-shrink: 0; }
    .status { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--space-2); }
    .status--line { flex-direction: row; align-items: center; flex-wrap: wrap; position: relative; min-height: 40px; }

    .banner { display: flex; align-items: flex-start; gap: var(--space-2); padding: var(--space-2) var(--space-3); border-radius: var(--radius-sm); font-size: var(--font-size-md); line-height: 24px; }
    .banner fvdr-icon { font-size: 16px; margin-top: 4px; flex-shrink: 0; }
    .banner--success { background: var(--color-primary-50); }
    .banner--success fvdr-icon { color: var(--color-primary-500); }
    .banner--error { background: var(--color-error-bg); }
    .banner--error fvdr-icon { color: var(--color-error-600); }
    .banner--warning { background: var(--color-warning-bg); }
    .banner--warning fvdr-icon { color: var(--primitive-yellow-700); }

    .counter { display: inline-flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-3); background: var(--color-primary-50); border-radius: var(--radius-sm); font-size: var(--font-size-md); line-height: 24px; }
    .counter fvdr-icon { color: var(--color-primary-500); font-size: 16px; }
    .per-type { color: var(--color-text-secondary); font-size: var(--text-caption1-size); }

    .pill { display: inline-flex; align-items: center; gap: var(--space-1); height: 24px; padding: 0 var(--space-2); border: none; border-radius: var(--radius-sm); font-size: var(--text-caption1-size); cursor: pointer; }
    .pill fvdr-icon { font-size: 16px; }
    .pill--error { background: var(--color-error-bg); color: var(--color-error-600); }
    .pill--warning { background: var(--color-warning-bg); color: var(--color-text-primary); }
    .pill--warning fvdr-icon { color: var(--primitive-yellow-700); }

    .popover { position: absolute; left: 0; bottom: calc(100% + var(--space-2)); width: 480px; max-width: 100%; background: var(--color-stone-0); border: 1px solid var(--color-divider); border-radius: var(--radius-md); padding: var(--space-2) 0; box-sizing: border-box; z-index: 10; }
    .pop-row { display: flex; align-items: flex-start; gap: var(--space-2); padding: var(--space-2) var(--space-4); font-size: var(--text-caption1-size); line-height: 16px; }
    .pop-row fvdr-icon { font-size: 16px; flex-shrink: 0; }
    .ic-error { color: var(--color-error-600); }
    .ic-warning { color: var(--primitive-yellow-700); }
  `],
})
export class PermissionsFileTypeRulesStatesComponent {
  readonly variants = VARIANTS;
  readonly variant = signal<Variant>('a');
  readonly popoverOpen = signal(false);

  readonly errorText = ERROR_TEXT;
  readonly errorShort = ERROR_SHORT;
  readonly warningText = WARNING_TEXT;
  readonly warningShort = WARNING_SHORT;

  hint(): string {
    return VARIANTS.find(v => v.id === this.variant())?.hint ?? '';
  }

  setVariant(v: Variant): void {
    this.variant.set(v);
    this.popoverOpen.set(false);
  }

  togglePopover(): void {
    this.popoverOpen.update(open => !open);
  }
}
