import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, EventEmitter, HostBinding, HostListener, Input, OnDestroy, Output, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DS_COMPONENTS } from '../../shared/ds';

export type HmMessageType = 'warn' | 'billing' | 'promo';
export type HmLang = 'en' | 'pt';

/**
 * Header message — Figma "Inline / Expandable (Staging Hub only)" (40111:18312):
 * type = Warn | Promo, compact = false | true, state = Default | Hover.
 *
 *  · Full: hugs its title (width never changes on hover); hover grows the height 40 → content with a bounce, the description
 *    (and the button) ride down from under the title row on the same curve.
 *  · Compact: a 40×40 square with the type icon. The icon never moves; on hover the same full message opens to the right
 *    and down (its icon lands on the square's icon pixel for pixel), 100–150 ms close delay.
 *  · Widths of the slot and the box animate in sync with the page (drawer) — 300ms, cubic-bezier(.4, 0, .2, 1).
 *
 * The component measures its own hug width / open height and reports the width, so the header can decide who collapses.
 */
@Component({
  selector: 'hm-message',
  standalone: true,
  imports: [CommonModule, ...DS_COMPONENTS],
  template: `
    <ng-template #headTpl>
      <button type="button" class="ic" [attr.aria-label]="titleText" [attr.aria-expanded]="compact ? open : null"
              [attr.tabindex]="compact ? 0 : -1" [attr.aria-hidden]="compact ? null : true" (click)="tap()">
        <fvdr-icon *ngIf="type === 'warn'" name="toast-warning" class="ic__warn"></fvdr-icon>
        <fvdr-icon *ngIf="type === 'billing'" name="bell" class="ic__bell"></fvdr-icon>
        <fvdr-icon *ngIf="type === 'promo'" name="trophy-gradient" class="ic__trophy"></fvdr-icon>
      </button>
      <span class="title" [class.title--promo]="type === 'promo'">
        <ng-container *ngIf="type === 'billing'">Your contract expires in <b class="title__b">15 days</b></ng-container>
        <ng-container *ngIf="type !== 'billing'">{{ titleText }}</ng-container>
      </span>
      <button type="button" class="x" aria-label="Close message" fvdrTooltip="Close" tooltipPosition="bottom" (click)="closeClick.emit()">
        <fvdr-icon [name]="type === 'promo' ? 'close-banner' : 'close'"></fvdr-icon>
      </button>
    </ng-template>
    <ng-template #moreTpl>
      <ng-container *ngIf="type === 'warn'">
        <p class="desc" *ngIf="lang === 'en'">Your project may be suspended if the balance stays unpaid. Please pay the invoice or write to <a class="link">billing&#64;ideals.com</a> and we will help you sort it out.</p>
        <p class="desc" *ngIf="lang === 'pt'">Para evitar a interrupção do serviço por falta de pagamento, contacte <a class="link">accounts.receivable&#64;idealscorp.com</a></p>
      </ng-container>
      <ng-container *ngIf="type === 'billing'">
        <p class="desc">Contract is set to expire on {{ expiryDate }}. To renew, contact <a class="link">AMemail&#64;idealscorp.com</a></p>
      </ng-container>
      <ng-container *ngIf="type === 'promo'">
        <p class="desc desc--promo">Every project pays off – put your team's points toward exclusive rewards in the advisory suite</p>
        <button type="button" class="cta" tabindex="-1"><span class="cta__label">Explore rewards<fvdr-icon name="arrow-right"></fvdr-icon></span></button>
      </ng-container>
    </ng-template>

    <div class="slot" [class.slot--c]="compact" [class.slot--open]="open" [style.--fw]="fw + 'px'" [style.--ch]="ch + 'px'" [style.--mh]="mh + 'px'" [style.visibility]="fw ? 'visible' : 'hidden'">
      <div class="box" [class.box--c]="compact" [class.box--open]="open" [class.box--promo]="type === 'promo'"
           (pointerdown)="ptype = $event.pointerType" (mouseenter)="onEnter()" (mouseleave)="onLeave()"
           (focusin)="onFocusIn()" (focusout)="onFocusOut($event)" (keydown.escape)="onEsc($event)">
        <div class="pane">
          <div class="head"><ng-container *ngTemplateOutlet="headTpl"></ng-container></div>
          <div class="more"><div class="more-in"><ng-container *ngTemplateOutlet="moreTpl"></ng-container></div></div>
        </div>
      </div>
    </div>

    <!-- off-screen twin used only to measure the hug width and the open height -->
    <div class="m" aria-hidden="true">
      <div class="head m-head" #mHead><ng-container *ngTemplateOutlet="headTpl"></ng-container></div>
      <div class="m-pane" #mPane [style.width.px]="fw"><div class="more-in" #mMore><ng-container *ngTemplateOutlet="moreTpl"></ng-container></div></div>
    </div>
  `,
  styles: [`
    :host {
      display: block; flex: 0 0 auto; transition: margin-left 200ms ease;
      --hm-ease: cubic-bezier(0.4, 0, 0.2, 1);
      --hm-open: 450ms;
      /* same damped spring as the advisory-banners reference: overshoots ~8% and settles */
      --hm-bounce: linear(0, 0.0195, 0.0712, 0.1459, 0.2357, 0.3338, 0.4346, 0.5338, 0.6281, 0.715, 0.7929, 0.861, 0.9189, 0.9668, 1.0052, 1.0347, 1.0562, 1.0708, 1.0795, 1.0832, 1.083, 1.0797, 1.0742, 1.0672, 1.0592, 1.0508, 1.0425, 1.0344, 1.0268, 1.02, 1.0139, 1.0087, 1.0044, 1.0008, 0.9981, 0.996, 1);
      --hm-from: color-mix(in srgb, var(--primitive-green-800) 36%, black);
      --hm-to: color-mix(in srgb, var(--primitive-green-800) 76%, black);
      --hm-bg: var(--color-warning-bg);
    }
    :host(.is-gone) { margin-left: calc(-1 * var(--space-4)); }
    :host(.is-promo) { --hm-bg: var(--hm-to); }
    :host(.is-billing) { --hm-bg: var(--color-stone-200); }

    .slot { position: relative; width: var(--fw); height: var(--space-10); transition: width 300ms var(--hm-ease), opacity 200ms ease; }
    .slot--c { width: var(--space-10); }
    .slot--open { z-index: 5; }
    :host(.is-gone) .slot { width: 0; opacity: 0; pointer-events: none; transition: width 200ms ease, opacity 200ms ease; }

    /* the box is what grows: height (bounce) and, for the compact one, width + left */
    .box { position: absolute; top: 0; left: 0; width: var(--fw); max-width: var(--fw); height: var(--space-10); overflow: hidden;
      border-radius: var(--radius-sm); background: var(--hm-bg); color: var(--color-text-primary);
      transition: width 300ms var(--hm-ease), left 300ms var(--hm-ease), height 260ms var(--hm-ease); }
    .box--promo { color: var(--color-stone-0); }
    .box--c { width: var(--space-10); }
    .box--open { height: var(--ch); transition: width var(--hm-open) var(--hm-bounce), left var(--hm-open) var(--hm-bounce), height var(--hm-open) var(--hm-bounce); }
    .box--c.box--open { width: var(--fw); left: calc(-1 * var(--space-1)); }

    /* the pane has the full size and never morphs; for the compact one it sits 4px to the left so the icon stays put */
    .pane { position: absolute; top: 0; left: 0; width: var(--fw); height: 100%; transition: left 300ms var(--hm-ease); }
    .box--c .pane { left: calc(-1 * var(--space-1)); }
    .box--c.box--open .pane { left: 0; transition: left var(--hm-open) var(--hm-bounce); }
    .box--promo .pane::before { content: ''; position: absolute; left: 0; top: 0; width: var(--fw); height: calc(var(--ch) + var(--space-4)); pointer-events: none;
      background: linear-gradient(207.8deg, var(--hm-from) -29.6%, var(--hm-to) 92.8%); }

    .head { position: relative; display: flex; align-items: center; gap: var(--space-2); height: var(--space-10); padding: var(--space-2) var(--space-3); box-sizing: border-box; }
    .ic, .x { flex: 0 0 auto; display: grid; place-items: center; width: var(--space-6); height: var(--space-6); padding: 0; border: 0; border-radius: var(--radius-sm);
      background: transparent; color: inherit; cursor: pointer; }
    .ic { font-size: var(--font-size-4xl); cursor: default; }
    .box--c .ic { cursor: pointer; }
    .ic:focus-visible, .x:focus-visible { outline: 2px solid var(--color-primary-500); outline-offset: -2px; }
    .ic__bell { color: var(--color-text-secondary); font-size: var(--font-size-2xl); }
    .title__b { font-weight: var(--font-weight-semi); }
    .ic__warn { color: var(--color-warning-icon); font-size: var(--font-size-2xl); }
    .ic__trophy { font-size: var(--font-size-2xl); display: inline-flex; transform-style: preserve-3d; animation: hm-trophy-spin 3s cubic-bezier(0.45, 0, 0.25, 1) infinite; }
    @keyframes hm-trophy-spin {
      0%   { transform: perspective(120px) rotateY(0deg); }
      66.67%, 100% { transform: perspective(120px) rotateY(360deg); }
    }
    .x { font-size: var(--font-size-lg); }
    .box--promo .x { font-size: var(--font-size-2xl); }
    .title { flex: 1 1 auto; white-space: nowrap; font-size: var(--font-size-md); line-height: var(--space-6); font-weight: var(--font-weight-regular, 400); }
    .title--promo { font-size: var(--font-size-base); line-height: var(--space-5); font-weight: var(--font-weight-semi); }

    /* lower part: clipped under the title row; rides the same bounce as the box edge */
    .more { position: absolute; left: 0; right: 0; top: var(--space-10); bottom: 0; overflow: hidden; z-index: 1; }
    .more-in { padding: 0 var(--space-4) var(--space-3); transform: translateY(calc(-1 * var(--mh))); transition: transform 260ms var(--hm-ease); }
    .box--open .more-in { transform: none; transition: transform var(--hm-open) var(--hm-bounce); }
    .desc { margin: 0; font-size: var(--font-size-base); line-height: var(--space-5); }
    .desc--promo { margin-bottom: var(--space-3); }
    .link { color: var(--color-primary-500); cursor: pointer; }

    .cta { position: relative; display: inline-flex; height: var(--space-8); padding: 0 var(--space-3); border: 0; border-radius: var(--radius-sm);
      background: var(--color-primary-500); color: var(--color-stone-0); font: inherit; font-size: var(--font-size-base); cursor: pointer; transition: background 0.15s; }
    .cta:hover { background: var(--color-primary-600); }
    .cta__label { display: inline-flex; align-items: center; gap: var(--space-2); }

    /* measuring twin */
    .m { position: absolute; left: -9999px; top: 0; visibility: hidden; pointer-events: none; }
    .m-head { width: max-content; }
    .m-pane { position: relative; }
    .m-pane .more-in { transform: none; }

    @media (prefers-reduced-motion: reduce) {
      :host, .slot, .box, .pane, .more-in { transition: none !important; }
      .ic__trophy { animation: none; }
    }
  `],
})
export class HmMessageComponent implements AfterViewInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);

  @Input() type: HmMessageType = 'warn';
  @Input() lang: HmLang = 'en';
  @Input() compact = false;
  @Input() points = '2,754';
  /** Collapses its slot (200ms) when the message was closed with the cross. */
  @Input() @HostBinding('class.is-gone') gone = false;
  @Output() closeClick = new EventEmitter<void>();
  /** Hug width of the full message in px (reported after every measurement). */
  @Output() measured = new EventEmitter<number>();

  @ViewChild('mHead') private mHead!: ElementRef<HTMLElement>;
  @ViewChild('mMore') private mMore!: ElementRef<HTMLElement>;

  @HostBinding('class.is-promo') get isPromo(): boolean { return this.type === 'promo'; }
  @HostBinding('class.is-billing') get isBilling(): boolean { return this.type === 'billing'; }

  readonly expiryDate = 'Dec 23, 2026';

  fw = 0;   // hug width
  ch = 40;  // open height
  mh = 0;   // height of the part under the title row

  open = false;
  ptype = 'mouse';
  private hover = false;
  private focus = false;
  private tapOpen = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  get titleText(): string {
    if (this.type === 'warn') return this.lang === 'pt' ? 'A sua conta tem um saldo em atraso por liquidar' : 'Your account has an outstanding balance';
    if (this.type === 'billing') return 'Your contract expires in 15 days';
    return `${this.points} Ideals points ready to use`;
  }

  ngAfterViewInit(): void {
    this.measure();
    (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready.then(() => this.measure());
  }

  ngOnDestroy(): void { if (this.timer) clearTimeout(this.timer); }

  private measure(): void {
    const w = Math.ceil(this.mHead.nativeElement.getBoundingClientRect().width);
    if (!w) return;
    const widthChanged = w !== this.fw;
    this.fw = w;
    this.cdr.detectChanges(); // lets the twin pane take the new width before its height is read
    this.mh = Math.ceil(this.mMore.nativeElement.getBoundingClientRect().height);
    this.ch = 40 + this.mh;
    this.cdr.detectChanges();
    if (widthChanged) queueMicrotask(() => this.measured.emit(w));
  }

  private sync(): void {
    const next = this.hover || this.focus || this.tapOpen;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (next) { this.open = true; return; }
    // the compact one waits a moment so moving from the square to its panel does not flicker
    if (this.compact) this.timer = setTimeout(() => { this.open = false; this.cdr.markForCheck(); }, 130);
    else this.open = false;
  }

  onEnter(): void { if (this.ptype === 'touch') return; this.hover = true; this.sync(); }
  onLeave(): void { if (this.ptype === 'touch') return; this.hover = false; this.sync(); }
  onFocusIn(): void { this.focus = true; this.sync(); }
  onFocusOut(e: FocusEvent): void {
    if ((e.relatedTarget as Node | null) && (e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) return;
    this.focus = false; this.sync();
  }
  onEsc(e: Event): void {
    if (!this.open) return;
    e.stopPropagation();
    this.hover = false; this.focus = false; this.tapOpen = false;
    (document.activeElement as HTMLElement | null)?.blur();
    this.sync();
  }
  /** Touch: a tap on the square opens it, a second tap closes it. */
  tap(): void {
    if (!this.compact || this.ptype !== 'touch') return;
    this.tapOpen = !this.tapOpen;
    this.sync();
  }

  @HostListener('document:pointerdown', ['$event'])
  onOutside(e: PointerEvent): void {
    if (this.tapOpen && !(e.target as HTMLElement).closest('hm-message')) { this.tapOpen = false; this.sync(); }
  }
}
