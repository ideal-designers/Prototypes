import { ChangeDetectorRef, Component, ElementRef, Input, NgZone, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';

interface Bulb { x: number; y: number; a: number; c: 'r' | 'y' | 'g'; i: number }
let uid = 0;

/**
 * Classic three-colour garland strung along the inside edge of its parent.
 *
 * The wire runs `inset` px from the edge, draped in swags between hooks ~`step` px apart; a bulb hangs from
 * the lowest point of each swag, pointing into the banner. Colours repeat red → gold → green, and the light
 * travels around the loop: each bulb breathes up and down a little after the previous one.
 * Geometry follows the parent's size (also while it animates, e.g. the compact banner opening).
 *
 * Bulb colours come from the parent's --xm-red / --xm-gold / --xm-green.
 */
@Component({
  selector: 'fvdr-holiday-garland',
  standalone: true,
  imports: [CommonModule],
  template: `
    <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" aria-hidden="true">
      <defs>
        <radialGradient *ngFor="let c of colors" [attr.id]="id + c.k">
          <stop offset="0" [style.stop-color]="c.v" stop-opacity=".75"/><stop offset="1" [style.stop-color]="c.v" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <path class="wire" [attr.d]="wire" [style.stroke-width]="1.6 * size"></path>
      <g *ngFor="let b of bulbs; trackBy: track" class="bulb" [ngClass]="'bulb--' + b.c" [style.--i]="b.i"
         [attr.transform]="'translate(' + b.x + ' ' + b.y + ') rotate(' + b.a + ') scale(' + size + ')'">
        <rect class="cap" x="-2.5" y="-1" width="5" height="5" rx="1"></rect>
        <path class="glass" d="M0 3C4.4 3 5 8.6 3.3 12.2Q0 17.4-3.3 12.2C-5 8.6-4.4 3 0 3Z"></path>
        <g class="lit">
          <circle cx="0" cy="10" r="15" [attr.fill]="'url(#' + id + b.c + ')'"></circle>
          <path class="glow" d="M0 3C4.4 3 5 8.6 3.3 12.2Q0 17.4-3.3 12.2C-5 8.6-4.4 3 0 3Z"></path>
        </g>
        <ellipse class="shine" cx="-1.4" cy="7.4" rx="1" ry="2.2"></ellipse>
      </g>
    </svg>
  `,
  styles: [`
    :host { position: absolute; inset: 0; pointer-events: none; --xm-step: 0.14s; --xm-cycle: 5.6s; }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
    .wire { fill: none; stroke: color-mix(in srgb, var(--primitive-green-800) 35%, black); stroke-linecap: round; }
    .cap { fill: color-mix(in srgb, var(--primitive-green-800) 30%, black); stroke: color-mix(in srgb, var(--color-stone-0) 18%, transparent); stroke-width: .5; }
    .bulb--r { --c: var(--xm-red); } .bulb--y { --c: var(--xm-gold); } .bulb--g { --c: var(--xm-green); }
    .glass { fill: color-mix(in srgb, var(--c) 45%, black); }
    .glow { fill: color-mix(in srgb, var(--c) 82%, white); }
    .shine { fill: var(--color-stone-0); opacity: .45; }
    .lit { opacity: .12; animation: xm-glow var(--xm-cycle) ease-in-out infinite; animation-delay: calc(var(--i) * var(--xm-step) - 60s); }
    @keyframes xm-glow { 0%, 100% { opacity: .12; } 18% { opacity: 1; } 42% { opacity: .55; } 64% { opacity: .12; } }
    @media (prefers-reduced-motion: reduce) { .lit { animation: none; opacity: .8; } }
  `],
})
export class HolidayGarlandComponent implements OnInit, OnDestroy {
  @Input() inset = 7;
  @Input() sag = 5;
  @Input() step = 42;
  /** Bulb scale (1 = 17px long). */
  @Input() size = 1;

  private host = inject(ElementRef<HTMLElement>);
  private cdr = inject(ChangeDetectorRef);
  private zone = inject(NgZone);
  private ro?: ResizeObserver;

  readonly id = `xg${++uid}-`;
  readonly colors = [{ k: 'r', v: 'var(--xm-red)' }, { k: 'y', v: 'var(--xm-gold)' }, { k: 'g', v: 'var(--xm-green)' }];
  w = 0; h = 0; wire = ''; bulbs: Bulb[] = [];
  track = (_: number, b: Bulb) => b.i;

  ngOnInit(): void {
    this.zone.runOutsideAngular(() => {
      this.ro = new ResizeObserver(([e]) => {
        const { width, height } = e.contentRect;
        if (this.build(Math.round(width), Math.round(height))) this.cdr.detectChanges();
      });
      this.ro.observe(this.host.nativeElement);
    });
  }
  ngOnDestroy(): void { this.ro?.disconnect(); }

  private build(w: number, h: number): boolean {
    if (!w || !h || (w === this.w && h === this.h)) return false;
    this.w = w; this.h = h;
    const { inset, sag, step } = this, colors: Bulb['c'][] = ['r', 'y', 'g'];
    const edges = [
      { a: [inset, inset], b: [w - inset, inset], n: [0, 1] },
      { a: [w - inset, inset], b: [w - inset, h - inset], n: [-1, 0] },
      { a: [w - inset, h - inset], b: [inset, h - inset], n: [0, -1] },
      { a: [inset, h - inset], b: [inset, inset], n: [1, 0] },
    ];
    const r = (v: number) => Math.round(v * 10) / 10;
    let d = `M${inset} ${inset}`; const bulbs: Bulb[] = []; let i = 0;
    for (const e of edges) {
      const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
      const n = Math.max(1, Math.round(len / step));
      const p = (t: number) => [e.a[0] + (e.b[0] - e.a[0]) * t, e.a[1] + (e.b[1] - e.a[1]) * t];
      for (let k = 0; k < n; k++) {
        const [mx, my] = p((k + 0.5) / n), [x1, y1] = p((k + 1) / n);
        d += ` Q${r(mx + e.n[0] * sag * 2)} ${r(my + e.n[1] * sag * 2)} ${r(x1)} ${r(y1)}`;
        bulbs.push({ x: r(mx + e.n[0] * sag), y: r(my + e.n[1] * sag), a: Math.atan2(e.n[1], e.n[0]) * 180 / Math.PI - 90, c: colors[i % 3], i });
        i++;
      }
    }
    this.wire = d; this.bulbs = bulbs;
    return true;
  }
}
