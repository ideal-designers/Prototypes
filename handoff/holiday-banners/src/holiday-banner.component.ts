import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FvdrIconComponent, TooltipDirective } from '../../shared/ds';
import { HolidayGarlandComponent } from './holiday-garland.component';
import { HolidaySnowComponent } from './holiday-snow.component';
import { HolidayGiftComponent } from './holiday-gift.component';

/**
 * Large holiday banner — All projects page, above the tabs. Full content width × 200px.
 *
 * Layers (bottom → top): gradient background · garland along the inside edge · falling snow + drift ·
 * gift (left) · copy + CTA · close.
 * Clicking the gift or the CTA emits (unwrap); the parent decides when `opened` becomes true
 * (e.g. after the claim request succeeds).
 */
@Component({
  selector: 'fvdr-holiday-banner',
  standalone: true,
  imports: [FvdrIconComponent, TooltipDirective, HolidayGarlandComponent, HolidaySnowComponent, HolidayGiftComponent],
  template: `
    <section class="xmas" aria-label="Holiday gift">
      <fvdr-holiday-garland></fvdr-holiday-garland>
      <fvdr-holiday-snow></fvdr-holiday-snow>

      <fvdr-holiday-gift class="xmas__gift" variant="green" [opened]="opened" [assetsPath]="assetsPath" (unwrap)="unwrap.emit()"></fvdr-holiday-gift>

      <div class="xmas__body">
        <h2 class="xmas__title">{{ title }}</h2>
        <p class="xmas__text">{{ text }}</p>
        <button type="button" class="cta" (click)="unwrap.emit()">
          <span class="cta__label"><fvdr-icon name="gift"></fvdr-icon>{{ opened ? ctaOpenedLabel : ctaLabel }}</span>
        </button>
      </div>

      <button type="button" class="x" aria-label="Close" fvdrTooltip="Close" tooltipPosition="left" (click)="closed.emit()">
        <fvdr-icon name="close-banner"></fvdr-icon>
      </button>
    </section>
  `,
  styles: [`
    :host {
      display: block; font-family: var(--font-family); font-size: var(--font-size-base);
      /* Banner gradient ≈ Figma #022E34 → #106156 (no semantic tokens yet → derived from green-800) */
      --ap-from: color-mix(in srgb, var(--primitive-green-800) 36%, black);
      --ap-to:   color-mix(in srgb, var(--primitive-green-800) 76%, black);
      /* Festive colours (no semantic tokens) mixed from DS primitives */
      --xm-red:   var(--primitive-red-500);
      --xm-gold:  var(--primitive-yellow-500);
      --xm-green: color-mix(in srgb, var(--color-primary-500) 70%, white);
    }
    .xmas { position: relative; height: 200px; border-radius: var(--radius-md); overflow: hidden; color: var(--color-stone-0);
      background: radial-gradient(120% 140% at 8% 100%, color-mix(in srgb, var(--primitive-green-800) 85%, black) 0%, transparent 60%),
                  linear-gradient(187.6deg, var(--ap-from) -20.3%, var(--ap-to) 93.2%); }

    .xmas__gift { position: absolute; left: var(--space-5); top: 28px; z-index: 1; }

    .xmas__body { position: absolute; left: 228px; top: 50px; right: 88px; z-index: 1; display: flex; flex-direction: column; align-items: flex-start; }
    .xmas__title { margin: 0; font-size: var(--font-size-2xl); line-height: 28px; font-weight: var(--font-weight-semi); }
    .xmas__text { margin: var(--space-2) 0 var(--space-4); line-height: 20px; color: color-mix(in srgb, var(--color-stone-0) 88%, transparent); }

    /* CTA = DS Primary, size L (40px, 15px label) */
    .cta { position: relative; display: inline-flex; height: 40px; padding: 0 var(--space-4); border: 0; border-radius: var(--radius-sm);
      background: var(--color-primary-500); color: var(--color-stone-0); font: inherit; font-size: 15px; cursor: pointer; transition: background .15s; }
    .cta:hover { background: var(--color-primary-600); }
    .cta:active { background: var(--color-primary-700); }
    .cta__label { display: inline-flex; align-items: center; gap: var(--space-2); }

    .x { position: absolute; top: 34px; right: 34px; z-index: 1; display: grid; place-items: center; width: var(--space-5); height: var(--space-5);
      padding: 0; border: 0; background: transparent; color: var(--color-stone-0); font-size: var(--font-size-2xl); cursor: pointer; }
  `],
})
export class HolidayBannerComponent {
  @Input() title = 'Santa finished due diligence. Your team made the nice list.';
  @Input() text = 'A mystery gift just landed in your data room. Terms undisclosed. First to unwrap it gets the bragging rights. Exclusivity ends 10 January.';
  @Input() ctaLabel = 'Unwrap it';
  @Input() ctaOpenedLabel = 'Unwrapped!';
  @Input() opened = false;
  @Input() assetsPath = 'assets/advisory/holiday/';
  @Output() unwrap = new EventEmitter<void>();
  @Output() closed = new EventEmitter<void>();
}
