import { Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FvdrIconComponent } from '../../../icons/icon.component';
import { TooltipDirective } from '../../tooltip/tooltip.directive';

/** `stacked` — textarea over an action bar (chat shells).
 *  `inline` — one row, mic + send at the right edge (embedded prompts, AI Overview). */
/** field — the approved chat prompt (Figma "Field for prompt - AI Chat", 2735:57884): one line, arrow-up send, Stop while busy, optional scope tab above. */
export type AiComposerLayout = 'field' | 'stacked' | 'inline';

/**
 * Composer — auto-growing prompt input with add-context / mic / send affordances.
 * Fluid: fills whatever container it is dropped into (full-screen, sidebar, floating).
 */
@Component({
  selector: 'fvdr-ai-composer',
  standalone: true,
  imports: [CommonModule, FormsModule, FvdrIconComponent, TooltipDirective],
  template: `
    <!-- Field (approved chat): optional scope tab + one-line prompt -->
    <div class="pf" *ngIf="layout === 'field'; else legacy" [class.pf--scoped]="!!scopeLabel">
      <div class="pf__scope" *ngIf="scopeLabel">
        <button type="button" class="pf__scope-btn" [disabled]="disabled" (click)="scopeClicked.emit()">
          <fvdr-icon name="folders-all"></fvdr-icon>
          <span>{{ scopeLabel }}</span>
          <fvdr-icon name="chevron-down"></fvdr-icon>
        </button>
        <button type="button" class="pf__reset" *ngIf="scopeResettable" (click)="scopeReset.emit()">{{ resetLabel }}</button>
      </div>
      <div class="pf__field" [class.pf__field--disabled]="disabled">
        <textarea #input class="pf__input" rows="1"
          [placeholder]="placeholder" [disabled]="disabled"
          [(ngModel)]="value" (ngModelChange)="onValueChange($event)" (keydown)="onKeydown($event)"></textarea>
        <button *ngIf="showAddContext" type="button" class="pf__btn" fvdrTooltip="Add context" aria-label="Add context"
                [disabled]="disabled" (click)="contextRequested.emit()"><fvdr-icon name="plus"></fvdr-icon></button>
        <button *ngIf="showVoice" type="button" class="pf__btn" fvdrTooltip="Voice input" aria-label="Voice input"
                [disabled]="disabled" (click)="voiceRequested.emit()"><fvdr-icon name="mic"></fvdr-icon></button>
        <button *ngIf="busy" type="button" class="pf__btn pf__btn--stop" fvdrTooltip="Stop" aria-label="Stop generating"
                (click)="stopped.emit()"><fvdr-icon name="stop"></fvdr-icon></button>
        <button type="button" class="pf__btn" [class.pf__btn--ready]="canSend" fvdrTooltip="Send" aria-label="Send"
                [disabled]="!canSend" (click)="submit()"><fvdr-icon name="arrow-up"></fvdr-icon></button>
      </div>
    </div>

    <ng-template #legacy>
    <div class="composer" [class.composer--busy]="busy" [class.composer--disabled]="disabled"
         [class.composer--inline]="layout === 'inline'">
      <textarea
        #input
        class="composer__input"
        rows="1"
        [placeholder]="placeholder"
        [disabled]="disabled"
        [(ngModel)]="value"
        (ngModelChange)="onValueChange($event)"
        (keydown)="onKeydown($event)"
      ></textarea>

      <div class="composer__bar">
        <button
          *ngIf="showAddContext"
          type="button"
          class="composer__btn"
          title="Add context"
          [disabled]="disabled"
          (click)="contextRequested.emit()"
        >
          <fvdr-icon name="plus"></fvdr-icon>
        </button>

        <span class="composer__spacer"></span>

        <button
          *ngIf="showVoice"
          type="button"
          class="composer__btn"
          title="Voice input"
          [disabled]="disabled"
          (click)="voiceRequested.emit()"
        >
          <fvdr-icon name="mic"></fvdr-icon>
        </button>

        <button
          type="button"
          class="composer__btn composer__btn--send"
          title="Send"
          [disabled]="!canSend"
          (click)="submit()"
        >
          <fvdr-icon name="send"></fvdr-icon>
        </button>
      </div>
    </div>
    </ng-template>
  `,
  styles: [`
    /* ── Field — Figma "Prompt section - Ask AI assistant" (2741:149739) ── */
    .pf--scoped {
      display: flex; flex-direction: column; gap: var(--space-1);
      padding: var(--space-1);
      border-radius: var(--radius-md);
      background: var(--color-stone-200);
    }
    .pf__scope { display: flex; align-items: center; justify-content: space-between; padding-right: var(--space-3); }
    .pf__scope-btn {
      display: inline-flex; align-items: center; gap: var(--space-2);
      height: var(--space-8); padding: 0 var(--space-3);
      border: none; background: transparent; border-radius: var(--radius-sm); cursor: pointer;
      font-family: var(--font-family); font-size: var(--text-btn-s-size); line-height: var(--text-btn-s-lh);
      color: var(--color-stone-900);
    }
    .pf__scope-btn fvdr-icon { font-size: var(--space-4); color: var(--color-text-secondary); }
    .pf__scope-btn:hover { background: var(--color-hover-bg); }
    .pf__reset {
      border: none; background: transparent; padding: 0; cursor: pointer;
      font-family: var(--font-family); font-size: var(--text-body3-size); line-height: var(--text-body3-lh);
      color: var(--color-text-secondary);
    }
    .pf__reset:hover { color: var(--color-text-primary); text-decoration: underline; }

    .pf__field {
      display: flex; align-items: center; gap: var(--space-1);
      min-height: var(--space-12); box-sizing: border-box;              /* Figma: 48 (8 + 32 + 8) */
      padding: 0 var(--space-2) 0 var(--space-4);
      background: var(--color-stone-0);
      border: 1px solid var(--color-stone-500);
      border-radius: var(--radius-sm);
      transition: border-color .15s ease;
    }
    .pf--scoped .pf__field { box-shadow: var(--shadow-card); }
    .pf__field:focus-within { border-color: var(--color-primary-500); }
    .pf__field--disabled { background: var(--color-stone-200); }
    .pf__input {
      flex: 1; min-width: 0; align-self: center;
      border: none; outline: none; resize: none; background: transparent; padding: var(--space-3) 0;
      font-family: var(--font-family); font-size: var(--text-body2-size); line-height: var(--text-body2-lh);
      color: var(--color-text-primary);
      max-height: 160px; overflow-y: auto;
    }
    .pf__input::placeholder { color: var(--color-text-placeholder); }
    .pf__btn {
      flex: none; align-self: flex-end; margin-bottom: var(--space-2);
      display: inline-flex; align-items: center; justify-content: center;
      width: var(--space-8); height: var(--space-8); padding: 0;
      border: none; background: transparent; border-radius: var(--radius-sm); cursor: pointer;
      font-size: var(--space-4); color: var(--color-text-secondary);
    }
    .pf__btn:hover { background: var(--color-hover-bg); color: var(--color-text-primary); }
    .pf__btn:disabled { cursor: not-allowed; opacity: .4; }
    .pf__btn:disabled:hover { background: transparent; color: var(--color-text-secondary); }
    .pf__btn--ready { color: var(--color-primary-500); }
    .pf__btn--stop fvdr-icon { font-size: var(--text-caption1-size); }

    :host { display: block; font-family: var(--font-family); }

    .composer {
      display: flex; flex-direction: column; gap: var(--space-2);
      background: var(--color-stone-0);
      border: 1px solid var(--color-divider);
      border-radius: var(--radius-lg);
      padding: var(--space-3);
      transition: border-color 0.15s ease;
    }
    .composer:focus-within { border-color: var(--color-primary-500); }
    .composer--disabled { background: var(--color-stone-200); }

    .composer__input {
      width: 100%; border: none; outline: none; resize: none;
      background: transparent;
      font-family: var(--font-family);
      font-size: var(--font-size-md, 15px);
      line-height: var(--line-height-normal, 22px);
      color: var(--color-text-primary);
      max-height: 160px; overflow-y: auto;
    }
    .composer__input::placeholder { color: var(--color-text-placeholder); }
    .composer__input:disabled { cursor: not-allowed; }

    .composer__bar { display: flex; align-items: center; gap: var(--space-1); }
    .composer__spacer { flex: 1; }

    .composer__btn {
      display: inline-flex; align-items: center; justify-content: center;
      width: 32px; height: 32px; padding: 0;
      border: none; background: transparent; cursor: pointer;
      border-radius: var(--radius-sm);
      color: var(--color-text-secondary);
      font-size: var(--font-size-lg, 16px);
      transition: background 0.12s ease, color 0.12s ease;
    }
    .composer__btn:hover { background: var(--color-hover-bg); color: var(--color-text-primary); }
    .composer__btn:disabled { cursor: not-allowed; color: var(--color-text-disabled); }
    .composer__btn:disabled:hover { background: transparent; color: var(--color-text-disabled); }

    /* Inline — one row, 4px radius, square 32px send (Figma AI-Assistant 422:16769). */
    .composer--inline {
      flex-direction: row; align-items: center; gap: var(--space-2);
      border-radius: var(--radius-sm);
      padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
    }
    .composer--inline .composer__input { flex: 1; min-width: 0; }
    .composer--inline .composer__bar { gap: var(--space-2); }
    .composer--inline .composer__spacer { display: none; }
    .composer--inline .composer__btn--send { border-radius: var(--radius-sm); }

    .composer__btn--send {
      background: var(--color-primary-500); color: var(--color-stone-0);
      border-radius: var(--radius-md);
    }
    .composer__btn--send:hover { background: var(--color-primary-600); color: var(--color-stone-0); }
    /* Empty / streaming — the send stays green, just muted (per design). */
    .composer__btn--send:disabled {
      background: var(--color-primary-200); color: var(--color-stone-0);
      cursor: not-allowed;
    }
    .composer__btn--send:disabled:hover { background: var(--color-primary-200); color: var(--color-stone-0); }
  `],
})
export class AiComposerComponent {
  @Input() placeholder = 'Ask AI assistant';
  /** True while a response is streaming — send is disabled. */
  @Input() busy = false;
  /** AI unavailable (no permission, quota spent) — the whole composer is inert. */
  @Input() disabled = false;
  /** Extra buttons — not in the approved chat, so off by default. */
  @Input() showAddContext = false;
  @Input() showVoice = false;
  @Input() layout: AiComposerLayout = 'field';
  /** Field layout: the scope tab above the prompt, e.g. "Entire project". Empty hides the tab. */
  @Input() scopeLabel = '';
  /** Field layout: show "Reset" on the right of the scope tab (scope is narrowed). */
  @Input() scopeResettable = false;
  @Input() resetLabel = 'Reset';

  /** Two-way bindable, so suggestion chips can pre-fill the prompt. */
  @Input() value = '';
  @Output() valueChange = new EventEmitter<string>();

  @Output() submitted = new EventEmitter<string>();
  /** Host decides what "add context" opens — folder picker, doc picker, … */
  @Output() contextRequested = new EventEmitter<void>();
  @Output() voiceRequested = new EventEmitter<void>();
  /** Field layout: Stop while busy. */
  @Output() stopped = new EventEmitter<void>();
  /** Field layout: the scope tab was clicked — open fvdr-ai-scope-picker. */
  @Output() scopeClicked = new EventEmitter<void>();
  @Output() scopeReset = new EventEmitter<void>();

  @ViewChild('input') inputRef?: ElementRef<HTMLTextAreaElement>;

  get canSend(): boolean {
    return !this.busy && !this.disabled && this.value.trim().length > 0;
  }

  onValueChange(value: string): void {
    this.valueChange.emit(value);
    this.autoGrow();
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.submit();
    }
  }

  submit(): void {
    if (!this.canSend) return;
    this.submitted.emit(this.value.trim());
    this.value = '';
    this.valueChange.emit('');
    queueMicrotask(() => this.autoGrow());
  }

  /** Put the caret in the prompt — after opening the panel or picking a suggestion. */
  focus(): void {
    this.inputRef?.nativeElement.focus();
  }

  autoGrow(): void {
    const el = this.inputRef?.nativeElement;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }
}
