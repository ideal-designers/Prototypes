import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FvdrIconComponent } from '../../../icons/icon.component';
import { TooltipDirective } from '../../tooltip/tooltip.directive';

export type AiRating = 'up' | 'down' | null;

/**
 * Action row under a finished assistant turn — regenerate, copy, rate.
 * Appears only once the answer is complete; it is the feedback loop that tells us
 * whether the assistant is trusted, so keep it on every answer surface.
 */
@Component({
  selector: 'fvdr-ai-actions',
  standalone: true,
  imports: [CommonModule, FvdrIconComponent, TooltipDirective],
  template: `
    <!-- Figma approved chat "additional actions + sources" (2261:88159):
         sources pill · copy · like · dislike · regenerate · time -->
    <div class="actions">
      <button *ngIf="sources" type="button" class="actions__sources" (click)="sourcesClicked.emit()">
        <fvdr-icon name="copy-link"></fvdr-icon>
        <span>{{ sources }} {{ sources === 1 ? 'source' : 'sources' }}</span>
      </button>

      <span class="actions__icons">
        <button *ngIf="showCopy" type="button" class="actions__btn" [class.actions__btn--done]="copied"
                [fvdrTooltip]="copied ? 'Copied' : 'Copy'" aria-label="Copy answer" (click)="onCopy()">
          <fvdr-icon [name]="copied ? 'check' : 'copy'"></fvdr-icon>
        </button>

        <ng-container *ngIf="showRating">
          <button type="button" class="actions__btn" [class.actions__btn--active]="rating === 'up'"
                  fvdrTooltip="Good answer" aria-label="Rate answer as good" [attr.aria-pressed]="rating === 'up'" (click)="rate('up')">
            <fvdr-icon [name]="rating === 'up' ? 'thumbs-up' : 'thumbs-up-outline'"></fvdr-icon>
          </button>
          <button type="button" class="actions__btn" [class.actions__btn--active]="rating === 'down'"
                  fvdrTooltip="Bad answer" aria-label="Rate answer as bad" [attr.aria-pressed]="rating === 'down'" (click)="rate('down')">
            <fvdr-icon [name]="rating === 'down' ? 'thumbs-down' : 'thumbs-down-outline'"></fvdr-icon>
          </button>
        </ng-container>

        <button *ngIf="showRegenerate" type="button" class="actions__btn"
                fvdrTooltip="Regenerate" aria-label="Regenerate answer" (click)="regenerated.emit()">
          <fvdr-icon name="refresh"></fvdr-icon>
        </button>

        <ng-content></ng-content>
      </span>

      <span class="actions__time" *ngIf="timestamp">{{ timestamp }}</span>
    </div>
  `,
  styles: [`
    :host { display: block; font-family: var(--font-family); }

    .actions { display: flex; align-items: center; gap: var(--space-4); }
    .actions__icons { display: inline-flex; align-items: center; gap: var(--space-2); margin: 0 calc(var(--space-1) * -1); }

    /* Sources pill — stone fill, 28 high, pill radius, link icon + Body 2 */
    .actions__sources {
      display: inline-flex; align-items: center; gap: var(--space-2);
      height: 28px; padding: var(--space-1) var(--space-3); box-sizing: border-box;
      border: none; border-radius: var(--radius-full);
      background: var(--color-stone-200);
      font-family: var(--font-family); font-size: var(--text-body2-size); line-height: var(--text-body2-lh);
      color: var(--color-text-primary); cursor: pointer;
    }
    .actions__sources fvdr-icon { font-size: var(--space-4); color: var(--color-text-secondary); }
    .actions__sources:hover { background: var(--color-hover-bg); }

    .actions__btn {
      display: inline-flex; align-items: center; justify-content: center;
      width: var(--space-6); height: var(--space-6); padding: 0;
      border: none; background: transparent; cursor: pointer;
      border-radius: var(--radius-sm);
      color: var(--color-text-secondary);
      font-size: var(--space-4);
      transition: background 0.12s ease, color 0.12s ease;
    }
    .actions__btn:hover { background: var(--color-hover-bg); color: var(--color-text-primary); }
    .actions__btn--active { color: var(--color-primary-500); }
    .actions__btn--active:hover { color: var(--color-primary-600); }
    .actions__btn--done { color: var(--color-primary-500); }

    .actions__time { font-size: var(--text-caption1-size); line-height: var(--text-caption1-lh); color: var(--color-text-placeholder); white-space: nowrap; }
  `],
})
export class AiActionsComponent {
  @Input() showRegenerate = true;
  @Input() showCopy = true;
  @Input() showRating = true;
  /** Current rating — persisted by the host so it survives a re-render. */
  @Input() rating: AiRating = null;
  /** Transient "copied ✓" confirmation window, in ms. */
  @Input() copiedTimeout = 1600;

  /** Number of sources behind the answer — shows the "N sources" pill first in the row. */
  @Input() sources = 0;
  /** Relative time of the answer, e.g. "1 minute ago". */
  @Input() timestamp = '';

  @Output() sourcesClicked = new EventEmitter<void>();
  @Output() regenerated = new EventEmitter<void>();
  @Output() copyRequested = new EventEmitter<void>();
  @Output() rated = new EventEmitter<AiRating>();

  copied = false;
  private copiedTimer?: ReturnType<typeof setTimeout>;

  onCopy(): void {
    this.copyRequested.emit();
    this.copied = true;
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => (this.copied = false), this.copiedTimeout);
  }

  /** Clicking the active thumb clears the rating, like every other toggle in the DS. */
  rate(value: Exclude<AiRating, null>): void {
    this.rating = this.rating === value ? null : value;
    this.rated.emit(this.rating);
  }
}
