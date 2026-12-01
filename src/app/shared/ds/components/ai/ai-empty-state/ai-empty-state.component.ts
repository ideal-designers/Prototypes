import { Component, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AiComposerComponent } from '../ai-composer/ai-composer.component';
import { AiSuggestionsComponent } from '../ai-suggestions/ai-suggestions.component';
import { FvdrIconComponent } from '../../../icons/icon.component';

/**
 * The zero-message screen — Figma approved chat (1253:165725, V1.1 2741:63496):
 * VDR mark (32) + greeting in one row (Sub 1), the prompt 32 below, optional scope tab and starters.
 * Composer and suggestions travel together so compact shells can dock the pair.
 */
@Component({
  selector: 'fvdr-ai-empty-state',
  standalone: true,
  imports: [CommonModule, AiComposerComponent, AiSuggestionsComponent, FvdrIconComponent],
  template: `
    <div class="empty" [class.empty--compact]="compact">
      <div class="empty__intro">
        <div class="empty__hello">
          <fvdr-icon class="empty__mark" name="vdr-mark"></fvdr-icon>
          <h1 class="empty__title">{{ greeting }}</h1>
        </div>
        <p class="empty__sub" *ngIf="subtitle">{{ subtitle }}</p>
      </div>

      <div class="empty__actions">
        <fvdr-ai-composer
          #composer
          class="empty__composer"
          [placeholder]="placeholder"
          [busy]="busy"
          [disabled]="disabled"
          [scopeLabel]="scopeLabel"
          [scopeResettable]="scopeResettable"
          (scopeClicked)="scopeClicked.emit()"
          (scopeReset)="scopeReset.emit()"
          (submitted)="promptSubmitted.emit($event)"
          (contextRequested)="contextRequested.emit()"
          (voiceRequested)="voiceRequested.emit()"
        ></fvdr-ai-composer>

        <fvdr-ai-suggestions
          *ngIf="suggestions.length"
          [items]="suggestions"
          [layout]="compact ? 'stack' : 'wrap'"
          (chosen)="promptSubmitted.emit($event)"
        ></fvdr-ai-suggestions>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; font-family: var(--font-family); }

    .empty {
      display: flex; flex-direction: column; justify-content: center; align-items: center;
      gap: var(--space-8);
      height: 100%;
      padding: var(--space-6);
    }

    .empty__intro { display: flex; flex-direction: column; align-items: center; gap: var(--space-3); text-align: center; }
    .empty__hello { display: flex; align-items: center; justify-content: center; gap: var(--space-4); }
    .empty__mark { flex: none; font-size: var(--space-8); color: var(--color-primary-500); }
    .empty__title {
      margin: 0;
      font-size: var(--text-sub1-size);
      font-weight: var(--text-sub1-weight);
      line-height: var(--text-sub1-lh);
      color: var(--color-text-primary);
    }
    .empty__sub {
      margin: 0;
      font-size: var(--font-size-base, 14px);
      color: var(--color-text-secondary);
      max-width: 420px;
    }

    .empty__actions {
      display: flex; flex-direction: column; gap: var(--space-3);
      width: 100%; max-width: 760px;
    }

    /* Sidebar / floating shells: smaller mark, chips stack, less air. */
    .empty--compact { gap: var(--space-5); padding: var(--space-4); }
    .empty--compact .empty__title { font-size: var(--text-label-l-size); line-height: var(--text-label-l-lh); }
    .empty--compact .empty__mark { font-size: var(--space-6); }
    .empty--compact .empty__hello { gap: var(--space-3); }
  `],
})
export class AiEmptyStateComponent {
  @Input() greeting = 'How can I help you today?';
  @Input() subtitle = '';
  @Input() placeholder = 'Ask AI assistant';
  /** Scope tab above the prompt (approved V1.1), e.g. "Entire project". */
  @Input() scopeLabel = '';
  @Input() scopeResettable = false;
  @Input() suggestions: string[] = [];
  @Input() compact = false;
  @Input() busy = false;
  @Input() disabled = false;

  @Output() promptSubmitted = new EventEmitter<string>();
  @Output() contextRequested = new EventEmitter<void>();
  @Output() voiceRequested = new EventEmitter<void>();
  @Output() scopeClicked = new EventEmitter<void>();
  @Output() scopeReset = new EventEmitter<void>();

  @ViewChild('composer') composer?: AiComposerComponent;

  focus(): void { this.composer?.focus(); }
}
