import { Component, EventEmitter, HostBinding, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipDirective } from '../../shared/ds';

export type HolidayGiftVariant = 'green' | 'gold';

/**
 * 3D gift box (pre-rendered in Blender, three layered PNGs per colour).
 *
 * Closed:  every 4.8s the box does a short excited wiggle ("open me"); the lid hops on its own a bit.
 *          Hover / keyboard focus → the wiggle repeats every 1.6s.
 * Opened:  the lid flies off up-left and fades, a gold burst + 8 sparks fly out, the closed body cross-fades
 *          to the open render (box lit from inside) and a warm glow keeps pulsing above the opening.
 *
 * Native size 186×150. For smaller placements wrap it and scale it (see the compact banner).
 * Colours come from the parent: --xm-gold (glow, sparks).
 */
@Component({
  selector: 'fvdr-holiday-gift',
  standalone: true,
  imports: [CommonModule, TooltipDirective],
  template: `
    <button type="button" class="gift" [disabled]="opened"
            [attr.aria-label]="opened ? 'Gift unwrapped' : 'Unwrap the gift'"
            [fvdrTooltip]="opened ? '' : 'Unwrap the gift'" tooltipPosition="right"
            (click)="unwrap.emit()">
      <span class="gift__burst" aria-hidden="true"><i *ngFor="let k of sparks" [style.--k]="k"></i></span>
      <span class="gift__shake">
        <img class="gift__body" [src]="src('body')" alt="" />
        <img class="gift__open" [src]="src('open')" alt="" />
        <span class="gift__glow" aria-hidden="true"></span>
        <img class="gift__lid" [src]="src('lid')" alt="" />
      </span>
    </button>
  `,
  styles: [`
    :host { position: relative; display: block; width: 186px; height: 150px; }
    .gift { position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; }
    .gift:disabled { cursor: default; }
    .gift:focus-visible { outline: 2px solid var(--color-stone-0); outline-offset: 2px; border-radius: var(--radius-md); }
    .gift img { position: absolute; left: 0; top: 0; width: 186px; height: auto; pointer-events: none; user-select: none; }

    /* ── closed: periodic wiggle ── */
    .gift__shake { position: absolute; inset: 0; transform-origin: 44% 80%; animation: xm-shake 4.8s ease-in-out infinite 1.2s; }
    .gift__lid { transform-origin: 44% 30%; animation: xm-lid 4.8s ease-in-out infinite 1.2s; }
    .gift:hover .gift__shake, .gift:focus-visible .gift__shake,
    .gift:hover .gift__lid, .gift:focus-visible .gift__lid { animation-duration: 1.6s; animation-delay: 0s; }
    /* rests for ~2/3 of the cycle, then a short decaying wiggle */
    @keyframes xm-shake {
      0%, 66%, 100% { transform: none; }
      69% { transform: translateY(-3px) rotate(-5deg); }
      72% { transform: translateY(0) rotate(4.5deg); }
      75% { transform: translateY(-2px) rotate(-4deg); }
      78% { transform: rotate(3deg); }
      81% { transform: translateY(-1px) rotate(-2deg); }
      84% { transform: rotate(1deg); }
      87% { transform: none; }
    }
    @keyframes xm-lid {
      0%, 66%, 100% { transform: none; }
      69% { transform: translateY(-3px) rotate(-2deg); }
      72% { transform: translateY(-1px); }
      75% { transform: translateY(-4px) rotate(2deg); }
      78% { transform: translateY(0); }
      81% { transform: translateY(-2px) rotate(-1deg); }
      84%, 87% { transform: none; }
    }

    /* ── opened ── */
    :host(.is-open) .gift__shake { animation: none; }
    :host(.is-open) .gift__lid { animation: xm-lid-off 700ms cubic-bezier(.2, .8, .3, 1) forwards; }
    @keyframes xm-lid-off { to { transform: translate(-18px, -70px) rotate(-24deg); opacity: 0; } }

    .gift__open { opacity: 0; transition: opacity 260ms ease-out 80ms; }
    :host(.is-open) .gift__open { opacity: 1; }
    :host(.is-open) .gift__body { opacity: 0; transition: opacity 260ms ease-out 80ms; }

    /* warm light from the opening: soft halo (::before) + faint rays (::after), breathing */
    .gift__glow { position: absolute; left: 89px; top: 44px; width: 0; height: 0; opacity: 0; pointer-events: none; mix-blend-mode: screen; }
    .gift__glow::before, .gift__glow::after { content: ''; position: absolute; border-radius: 50%; }
    .gift__glow::before { left: -80px; top: -62px; width: 160px; height: 110px;
      background: radial-gradient(closest-side, color-mix(in srgb, var(--xm-gold) 90%, white) 0%, color-mix(in srgb, var(--xm-gold) 55%, transparent) 38%, transparent 100%); }
    .gift__glow::after { left: -70px; top: -120px; width: 140px; height: 150px;
      background: repeating-conic-gradient(from -50deg at 50% 100%, color-mix(in srgb, var(--xm-gold) 45%, transparent) 0deg 5deg, transparent 5deg 16deg);
      -webkit-mask: radial-gradient(70% 100% at 50% 100%, black 15%, transparent 75%); mask: radial-gradient(70% 100% at 50% 100%, black 15%, transparent 75%);
      clip-path: polygon(0 0, 100% 0, 62% 100%, 38% 100%); }
    :host(.is-open) .gift__glow { animation: xm-glow-in 600ms ease-out 200ms forwards, xm-pulse 2.4s ease-in-out 800ms infinite; }
    @keyframes xm-glow-in { from { opacity: 0; transform: scale(.4); } to { opacity: .9; transform: scale(1); } }
    @keyframes xm-pulse { 0%, 100% { opacity: .9; transform: scale(1); } 50% { opacity: .55; transform: scale(.9); } }

    /* one-off burst at the moment of opening */
    .gift__burst { position: absolute; left: 82px; top: 52px; width: 0; height: 0; }
    .gift__burst::before { content: ''; position: absolute; left: -90px; top: -90px; width: 180px; height: 180px; border-radius: 50%; opacity: 0; transform: scale(.2);
      background: radial-gradient(circle, color-mix(in srgb, var(--xm-gold) 85%, white) 0%, color-mix(in srgb, var(--xm-gold) 40%, transparent) 30%, transparent 68%); }
    .gift__burst i { position: absolute; left: -3px; top: -3px; width: 6px; height: 6px; border-radius: 50%; opacity: 0;
      background: var(--xm-gold); box-shadow: 0 0 8px var(--xm-gold); transform: rotate(calc(var(--k) * 45deg)); }
    :host(.is-open) .gift__burst::before { animation: xm-burst 1.4s ease-out forwards; }
    :host(.is-open) .gift__burst i { animation: xm-spark 1s cubic-bezier(.2, .8, .3, 1) forwards 120ms; }
    @keyframes xm-burst { 30% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.2); } }
    @keyframes xm-spark { 0% { opacity: 1; transform: rotate(calc(var(--k) * 45deg)) translateX(0); } 100% { opacity: 0; transform: rotate(calc(var(--k) * 45deg)) translateX(64px) scale(.4); } }

    @media (prefers-reduced-motion: reduce) {
      .gift__shake, .gift__lid { animation: none !important; }
      :host(.is-open) .gift__lid { opacity: 0; }
      :host(.is-open) .gift__glow { animation: none; opacity: .8; }
      :host(.is-open) .gift__burst::before, :host(.is-open) .gift__burst i { animation: none; }
    }
  `],
})
export class HolidayGiftComponent {
  /** Box colour: green for the large banner, gold for the compact one (green gets lost on the dark green at 46px). */
  @Input() variant: HolidayGiftVariant = 'green';
  /** Opened state (lid off, lit from inside). One-way: there is no closing animation. */
  @Input() @HostBinding('class.is-open') opened = false;
  /** Folder with the six gift PNGs. */
  @Input() assetsPath = 'assets/advisory/holiday/';
  /** User clicked the closed box. */
  @Output() unwrap = new EventEmitter<void>();

  readonly sparks = [0, 1, 2, 3, 4, 5, 6, 7];

  src(layer: 'body' | 'lid' | 'open'): string {
    return `${this.assetsPath}gift-${this.variant === 'gold' ? 'gold-' : ''}${layer}.png`;
  }
}
