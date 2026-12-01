import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FvdrIconComponent } from '../../../icons/icon.component';
import { TooltipDirective } from '../../tooltip/tooltip.directive';

/**
 * Chat header — Figma AI-Assistant approved chat, "Actions top" (2741:189812, V0 1269:171054).
 *
 *   [sidepanel]  chat title ⌄  ……………………………  [sources]  [drawer-actions slot]
 *
 * 56 high, 8/16 padding. The sidepanel button shows only while the history rail is closed
 * (the rail has its own close button). The title opens the chat menu (rename, pin, delete).
 */
@Component({
  selector: 'fvdr-ai-chat-header',
  standalone: true,
  imports: [CommonModule, FvdrIconComponent, TooltipDirective],
  template: `
    <header class="ch">
      <button *ngIf="showHistoryToggle" type="button" class="ch__icon" fvdrTooltip="Open sidebar" aria-label="Open sidebar"
              (click)="historyToggled.emit()"><fvdr-icon name="sidepanel-left"></fvdr-icon></button>

      <button *ngIf="title" type="button" class="ch__title" [attr.title]="title" (click)="titleClicked.emit()">
        <span class="ch__title-text">{{ title }}</span>
        <fvdr-icon name="chevron-down"></fvdr-icon>
      </button>

      <span class="ch__end">
        <ng-content></ng-content>
        <button *ngIf="showSources" type="button" class="ch__icon" fvdrTooltip="Sources" aria-label="Sources"
                (click)="sourcesClicked.emit()"><fvdr-icon name="note"></fvdr-icon></button>
      </span>
    </header>
  `,
  styles: [`
    :host { display: block; font-family: var(--font-family); }

    .ch { display: flex; align-items: center; gap: var(--space-1); height: 56px; box-sizing: border-box; padding: var(--space-2) var(--space-4) var(--space-2) var(--space-2); }

    .ch__icon {
      flex: none; display: inline-flex; align-items: center; justify-content: center;
      width: var(--space-10); height: var(--space-10); padding: 0;
      border: none; background: transparent; border-radius: var(--radius-sm); cursor: pointer;
      font-size: var(--space-4); color: var(--color-text-secondary);
    }
    .ch__icon:hover { background: var(--color-hover-bg); color: var(--color-text-primary); }

    /* Chat title — Body 2 + chevron, 40 high, 16 sides */
    .ch__title {
      display: inline-flex; align-items: center; gap: var(--space-2); min-width: 0;
      height: var(--space-10); padding: 0 var(--space-4);
      border: none; background: transparent; border-radius: var(--radius-sm); cursor: pointer;
      font-family: var(--font-family); font-size: var(--text-body2-size); line-height: var(--text-body2-lh);
      color: var(--color-text-primary);
    }
    .ch__title fvdr-icon { flex: none; font-size: var(--space-4); color: var(--color-text-secondary); }
    .ch__title:hover { background: var(--color-hover-bg); }
    .ch__title-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    .ch__end { margin-left: auto; display: inline-flex; align-items: center; gap: var(--space-1); }
  `],
})
export class AiChatHeaderComponent {
  /** The chat title, usually the first question. Empty on a new chat. */
  @Input() title = '';
  /** Show the sidepanel button — when the history rail is closed. */
  @Input() showHistoryToggle = true;
  /** Show the Sources icon on the right (V1.1). */
  @Input() showSources = false;

  @Output() historyToggled = new EventEmitter<void>();
  @Output() titleClicked = new EventEmitter<void>();
  @Output() sourcesClicked = new EventEmitter<void>();
}
