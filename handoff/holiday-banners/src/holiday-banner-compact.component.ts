import { Component, EventEmitter, HostBinding, Input, Output } from '@angular/core';
import { FvdrIconComponent, TooltipDirective } from '../../shared/ds';
import { HolidaySnowComponent } from './holiday-snow.component';
import { HolidayGiftComponent } from './holiday-gift.component';

/**
 * Compact holiday banner — sits in the page header of a project (Documents), absolutely positioned by the parent.
 *
 * Collapsed 341×40: tiny gold gift + title + close. Light snow, no drift, no garland.
 * Hover / focus-within → grows to 341×164 with a damped spring (bottom edge overshoots ~8px and settles, 450ms);
 * the text + CTA ride the same curve. Collapsing is a plain 260ms ease.
 * Clicking the gift or the CTA emits (unwrap).
 */
@Component({
  selector: 'fvdr-holiday-banner-compact',
  standalone: true,
  imports: [FvdrIconComponent, TooltipDirective, HolidaySnowComponent, HolidayGiftComponent],
  template: `
    <aside class="mini" aria-label="Holiday gift">
      <fvdr-holiday-snow [count]="26" [pile]="false"></fvdr-holiday-snow>

      <div class="mini__head">
        <span class="mini__gift">
          <fvdr-holiday-gift variant="gold" [opened]="opened" [assetsPath]="assetsPath" (unwrap)="unwrap.emit()"></fvdr-holiday-gift>
        </span>
        <span class="mini__title">{{ title }}</span>
        <button type="button" class="x" aria-label="Close" fvdrTooltip="Close" tooltipPosition="bottom" (click)="closed.emit()">
          <fvdr-icon name="close-banner"></fvdr-icon>
        </button>
      </div>

      <div class="mini__more">
        <div class="mini__more-in">
          <p>{{ text }}</p>
          <button type="button" class="cta" (click)="unwrap.emit()">
            <span class="cta__label"><fvdr-icon name="gift"></fvdr-icon>{{ opened ? ctaOpenedLabel : ctaLabel }}</span>
          </button>
        </div>
      </div>
    </aside>
  `,
  styles: [`
    :host {
      display: block; flex-shrink: 0; width: 341px; height: 40px; position: relative; z-index: 150;
      font-family: var(--font-family); font-size: var(--font-size-base);
      --ap-from: color-mix(in srgb, var(--primitive-green-800) 36%, black);
      --ap-to:   color-mix(in srgb, var(--primitive-green-800) 76%, black);
      --xm-gold: var(--primitive-yellow-500);
      --ap-open: 450ms;
      /* damped spring (ζ ≈ .62): overshoots ~6% and settles */
      --ap-bounce: linear(0, 0.0195, 0.0712, 0.1459, 0.2357, 0.3338, 0.4346, 0.5338, 0.6281, 0.715, 0.7929, 0.861, 0.9189, 0.9668, 1.0052, 1.0347, 1.0562, 1.0708, 1.0795, 1.0832, 1.083, 1.0797, 1.0742, 1.0672, 1.0592, 1.0508, 1.0425, 1.0344, 1.0268, 1.02, 1.0139, 1.0087, 1.0044, 1.0008, 0.9981, 0.996, 1);
    }
    /* the box overlays content below it when open — the host keeps 40px in the layout */
    .mini { position: absolute; left: 0; top: 0; width: 341px; height: 40px; overflow: hidden; border-radius: var(--radius-sm);
      color: var(--color-stone-0); background: var(--ap-to);
      transition: height 260ms cubic-bezier(0.4, 0, 0.2, 1), box-shadow 260ms ease-out; }
    .mini:hover, .mini:focus-within, :host(.is-expanded) .mini { height: 164px; box-shadow: var(--shadow-popup);
      transition: height var(--ap-open) var(--ap-bounce), box-shadow var(--ap-open) ease-out; }
    /* gradient is painted at the full open size so it doesn't stretch while the box grows */
    .mini::before { content: ''; position: absolute; left: 0; top: 0; width: 341px; height: 180px; pointer-events: none;
      background: linear-gradient(207.8deg, var(--ap-from) -29.6%, var(--ap-to) 92.8%); }

    .mini__head { position: relative; display: flex; align-items: center; gap: var(--space-2); height: 40px; padding: 0 var(--space-4) 0 var(--space-2); }
    .mini__title { flex: 1; white-space: nowrap; font-weight: var(--font-weight-semi); line-height: 20px; }
    /* the 186×150 gift scaled to ~46px */
    .mini__gift { position: relative; flex: 0 0 46px; height: 40px; }
    .mini__gift fvdr-holiday-gift { position: absolute; left: 0; top: 2px; transform: scale(.25); transform-origin: 0 0; }

    .x { flex-shrink: 0; display: grid; place-items: center; width: var(--space-5); height: var(--space-5); padding: 0; border: 0;
      background: transparent; color: var(--color-stone-0); font-size: var(--font-size-2xl); cursor: pointer; }

    /* lower part: clipped under the title row; content starts one box-growth (124px) above its place and rides the same spring */
    .mini__more { position: absolute; left: 0; right: 0; top: 40px; bottom: 0; overflow: hidden; z-index: 1; }
    .mini__more-in { padding: var(--space-1) var(--space-4) 0; transform: translateY(-124px); transition: transform 260ms cubic-bezier(0.4, 0, 0.2, 1); }
    .mini:hover .mini__more-in, .mini:focus-within .mini__more-in, :host(.is-expanded) .mini__more-in { transform: none; transition: transform var(--ap-open) var(--ap-bounce); }
    .mini__more p { margin: 0 var(--space-2) var(--space-3) 0; line-height: 20px; }

    /* CTA = DS Primary, size M (32px) */
    .cta { display: inline-flex; height: 32px; padding: 0 var(--space-3); border: 0; border-radius: var(--radius-sm);
      background: var(--color-primary-500); color: var(--color-stone-0); font: inherit; font-size: var(--font-size-base); cursor: pointer; transition: background .15s; }
    .cta:hover { background: var(--color-primary-600); }
    .cta:active { background: var(--color-primary-700); }
    .cta__label { display: inline-flex; align-items: center; gap: var(--space-2); }

    @media (prefers-reduced-motion: reduce) { .mini, .mini__more-in { transition: none !important; } }
  `],
})
export class HolidayBannerCompactComponent {
  @Input() title = 'Santa finished due diligence';
  @Input() text = 'Your team made the nice list. A mystery gift just landed in your data room — first to unwrap it wins.';
  @Input() ctaLabel = 'Unwrap it';
  @Input() ctaOpenedLabel = 'Unwrapped!';
  @Input() opened = false;
  @Input() assetsPath = 'assets/advisory/holiday/';
  /** Forces the expanded state (demo / screenshots / touch devices with a tap-to-expand). */
  @Input() @HostBinding('class.is-expanded') expanded = false;
  @Output() unwrap = new EventEmitter<void>();
  @Output() closed = new EventEmitter<void>();
}
