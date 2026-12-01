import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

export type AiBubbleRole = 'user' | 'assistant';

/**
 * One conversation turn's container.
 *   · user      → right-aligned grey bubble, max 70% of the column
 *   · assistant → full-width, no bubble (the answer blocks carry their own structure)
 *
 * Content is projected, so the same shell holds plain text, an answer block or a
 * whole report. Pass `text` for the common single-string case.
 */
@Component({
  selector: 'fvdr-ai-bubble',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="turn" [class.turn--user]="role === 'user'" [class.turn--assistant]="role === 'assistant'">
      <div class="bubble" [class.bubble--plain]="role === 'assistant'">
        <span class="bubble__text" *ngIf="text">{{ text }}</span>
        <ng-content></ng-content>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; font-family: var(--font-family); }

    .turn { display: flex; flex-direction: column; gap: var(--space-3); }
    .turn--user { align-items: flex-end; }

    /* Figma AI-Assistant approved chat (1769:38963): stone fill, radius 16, padding 16, Body 2 */
    .bubble {
      max-width: 70%;
      background: var(--color-stone-200);
      color: var(--color-text-primary);
      border-radius: var(--radius-xl);
      padding: var(--space-4);
      font-size: var(--text-body2-size);
      line-height: var(--text-body2-lh);
    }
    .bubble__text { white-space: pre-wrap; }

    /* Assistant turns are the reading column — no tint, no inset, full width. */
    .bubble--plain {
      max-width: 100%;
      background: transparent;
      border-radius: 0;
      padding: 0;
      display: flex; flex-direction: column; gap: var(--space-2);   /* steps · answer · actions, 8 apart */
    }

    @media (max-width: 768px) {
      .bubble { max-width: 85%; }
      .bubble--plain { max-width: 100%; }
    }
  `],
})
export class AiBubbleComponent {
  @Input() role: AiBubbleRole = 'user';
  /** Convenience for plain-text turns; richer content goes through ng-content. */
  @Input() text = '';
}
