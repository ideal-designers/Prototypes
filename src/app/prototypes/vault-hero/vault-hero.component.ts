import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DS_COMPONENTS } from '../../shared/ds';
import { TrackerService } from '../../services/tracker.service';

type VaultState = 'closed' | 'opening' | 'open' | 'closing';

/** Share of door.webm where the door is fully open: 0 → here opens, here → 1 closes. */
const OPEN_POINT = 0.5;
const ASSETS = 'assets/vault-hero';

/**
 * Layers, back to front: glow → headline → bird loop → door video (transparent, with a hole
 * where the safe is open) → controls. Models and renders: scripts/blender/vault-hero.py.
 */
@Component({
  selector: 'fvdr-vault-hero',
  standalone: true,
  imports: [CommonModule, ...DS_COMPONENTS],
  template: `
    <main class="hero" [class.hero--open]="isOpen">
      <div class="stage">
        <h1 class="title">The future<br>of <strong>secure deals</strong></h1>

        <div class="scene" aria-hidden="true">
          <video #bird class="bird" [class.bird--on]="state !== 'closed'" [src]="src('bird')" [muted]="true" loop playsinline preload="auto"></video>
          <video #door class="door" [src]="src('door')" [poster]="assets + '/poster.webp'" [muted]="true" playsinline preload="auto"></video>
        </div>

        <button class="knob" type="button" data-track="vault-toggle" [attr.aria-expanded]="isOpen"
                [attr.aria-label]="isOpen ? 'Close the safe' : 'Open the safe'" [attr.aria-disabled]="busy" (click)="toggle()">
          <span class="knob__ring"></span><span class="knob__ring knob__ring--far"></span>
          <span class="knob__label" *ngIf="!busy; else dots">{{ isOpen ? 'Close' : 'Open' }}</span>
          <ng-template #dots><span class="knob__dots"><i></i><i></i><i></i></span></ng-template>
        </button>

        <a class="card" href="https://www.idealsvdr.com/" target="_blank" rel="noopener" data-track="vault-contact"
           [attr.tabindex]="state === 'open' ? null : -1" [attr.aria-hidden]="state !== 'open'">
          <fvdr-icon name="help" />
          <span>Let's talk <br>deals?</span>
        </a>
      </div>

      <header class="bar">
          <svg class="logo" width="85" height="18" role="img" aria-label="ideals." viewBox="0 0 117 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M0.380615 3.0228C0.380615 1.67609 1.47081 0.650024 2.84959 0.650024C4.1963 0.650024 5.25444 1.67609 5.25444 3.0228C5.25444 4.40158 4.1963 5.39558 2.84959 5.39558C1.43875 5.39558 0.380615 4.40158 0.380615 3.0228ZM0.861584 22.967V7.25533H4.67727V22.967H0.861584Z" fill="currentColor"/>
          <path d="M23.2427 1.00281V22.9991H19.5232V20.947C18.3689 22.3258 16.7336 23.3839 14.457 23.3839C9.93588 23.3839 6.56909 19.8247 6.56909 15.1433C6.56909 10.526 9.96794 6.93476 14.4249 6.93476C16.6694 6.93476 18.2727 7.96083 19.427 9.30754V1.00281H23.2427ZM19.6514 15.1112C19.6514 12.514 17.8238 10.3336 15.0021 10.3336C12.2125 10.3336 10.3848 12.514 10.3848 15.1112C10.3848 17.7726 12.2125 19.9209 15.0021 19.9209C17.7917 19.9209 19.6514 17.7726 19.6514 15.1112Z" fill="currentColor"/>
          <path d="M40.9744 16.4579H28.8861C29.367 18.478 30.842 20.0812 33.7278 20.0812C35.5234 20.0812 37.5756 19.4078 38.9544 18.4459L40.4614 21.1393C38.9864 22.2295 36.4533 23.3197 33.5675 23.3197C27.6035 23.3197 24.9742 19.2796 24.9742 15.1112C24.9742 10.4298 28.2768 6.90265 33.2148 6.90265C37.6718 6.90265 41.0706 9.82053 41.0706 14.7905C41.1027 15.4318 41.0386 15.9449 40.9744 16.4579ZM28.8861 13.6041H37.3511C37.0305 11.3917 35.3952 10.045 33.2148 10.045C31.0344 10.045 29.3991 11.4238 28.8861 13.6041Z" fill="currentColor"/>
          <path d="M59.1871 7.28742V22.967H55.5638V21.0431C54.3774 22.3899 52.6779 23.3518 50.4014 23.3518C45.8161 23.3518 42.5455 19.6964 42.5455 15.0471C42.5455 10.3336 45.8803 6.90265 50.4014 6.90265C52.6779 6.90265 54.3453 7.92872 55.5638 9.27543V7.28742H59.1871ZM55.66 15.1112C55.66 12.514 53.7681 10.3336 50.9785 10.3336C48.1889 10.3336 46.3292 12.514 46.3292 15.1112C46.3292 17.7405 48.1889 19.9209 50.9785 19.9209C53.7361 19.9209 55.66 17.7405 55.66 15.1112Z" fill="currentColor"/>
          <path d="M61.5919 22.9671V1.00281H65.3755V22.9991H61.5919V22.9671Z" fill="currentColor"/>
          <path d="M66.9468 20.2735L69.0951 17.9649C70.1853 19.3757 71.8206 20.1773 73.3597 20.1773C74.7385 20.1773 75.7004 19.4399 75.7004 18.5421C75.7004 17.8687 75.2515 17.4198 74.514 17.035C73.6162 16.5861 71.5641 15.9128 70.5701 15.3997C68.7745 14.534 67.9087 13.1231 67.9087 11.3916C67.9087 8.69822 70.1532 6.74228 73.6803 6.74228C75.7004 6.74228 77.6884 7.4477 79.1313 9.05093L77.1433 11.4558C76.0211 10.3015 74.6743 9.82048 73.5841 9.82048C72.3657 9.82048 71.6603 10.4938 71.6603 11.2955C71.6603 11.8406 72.013 12.4498 73.0391 12.8346C74.0651 13.2514 75.6042 13.7644 76.8547 14.4057C78.6183 15.3356 79.5482 16.554 79.5482 18.4138C79.5482 21.2034 77.1433 23.3838 73.3918 23.3838C70.8587 23.3838 68.4538 22.3577 66.9468 20.2735Z" fill="currentColor"/>
          <path d="M80.51 21.1714C80.51 19.9209 81.5361 18.959 82.8187 18.959C84.0371 18.959 85.0311 19.9209 85.0311 21.1714C85.0311 22.4861 84.0371 23.416 82.8187 23.416C81.5361 23.448 80.51 22.4861 80.51 21.1714Z" fill="currentColor"/>
          </svg>
        <span class="bar__tag">Your deals, protected</span>
        <span class="bar__state" role="status">
          <fvdr-icon [name]="isOpen ? 'lock-open' : 'lock-close'" />{{ isOpen ? 'Unlocked' : 'Locked' }}
        </span>
      </header>

      <footer class="foot">
        <span>Virtual data room</span><span>M&amp;A</span><span>Due diligence</span><span>Fundraising</span>
      </footer>
    </main>
  `,
  styles: [`
    :host { display: block; }

    .hero {
      --px: 0; --py: 0;                       /* pointer, -1…1 */
      --w: max(100vw, 160vh);                 /* 16:10 stage that always covers the screen */
      --ink: color-mix(in srgb, var(--color-primary-900) 50%, black); --mint: var(--color-primary-300); --paper: color-mix(in srgb, var(--color-primary-500) 13%, var(--color-stone-200));
      position: relative; height: 100vh; height: 100svh; min-height: 480px; overflow: hidden;
      background: radial-gradient(ellipse 62% 78% at 50% 0%, var(--mint), color-mix(in srgb, var(--mint) 35%, transparent) 48%, transparent 78%), var(--paper);
      color: var(--ink); font-family: var(--font-family);
    }

    .stage {
      position: absolute; top: 0; left: 50%; width: var(--w); aspect-ratio: 16 / 10; margin-left: calc(var(--w) / -2);
      container-type: inline-size;
    }

    .title {
      position: absolute; top: max(9.2%, 82px); left: 0; right: 0; margin: 0; text-align: center;
      font-size: 5.5cqw; line-height: 1.06; letter-spacing: -.035em; font-weight: 400;
      transform: translate(calc(var(--px) * -6px), calc(var(--py) * -4px)); transition: transform .5s ease-out;
    }
    .title strong { font-weight: 700; }

    .scene {
      position: absolute; inset: 0; pointer-events: none;
      transform: translate(calc(var(--px) * 7px), calc(var(--py) * 5px)) scale(1.012); transition: transform .5s ease-out;
    }
    .door { position: absolute; inset: 0; width: 100%; height: 100%; }
    /* the crop rendered by the "bird" mode of vault-hero.py, clipped behind the frame of the safe */
    .bird { position: absolute; left: 36%; top: 26%; width: 32%; height: 48%; visibility: hidden; clip-path: inset(10% 10% 8% 14%); }
    .bird--on { visibility: visible; }

    .knob {
      position: absolute; left: 50%; top: min(76%, 100svh - 150px); width: clamp(104px, 9cqw, 168px); aspect-ratio: 1; padding: 0;
      transform: translate(-50%, -50%); border: 0; border-radius: 50%; cursor: pointer;
      background: color-mix(in srgb, var(--ink) 52%, transparent); backdrop-filter: blur(14px) saturate(1.4); -webkit-backdrop-filter: blur(14px) saturate(1.4);
      color: var(--color-stone-0); font: 700 clamp(20px, 1.9cqw, 34px)/1 var(--font-family); letter-spacing: -.02em;
      transition: transform .35s cubic-bezier(.2, .9, .3, 1.3), background .25s;
    }
    .knob:hover { transform: translate(-50%, -50%) scale(1.06); background: color-mix(in srgb, var(--ink) 70%, transparent); }
    .knob:active { transform: translate(-50%, -50%) scale(.96); }
    .knob:focus-visible { outline: 3px solid var(--color-stone-0); outline-offset: 4px; }
    .knob[aria-disabled=true] { cursor: default; }
    .knob__ring { position: absolute; inset: -16%; border: 1px solid color-mix(in srgb, var(--color-stone-0) 55%, transparent); border-radius: 50%; animation: breathe 3.2s ease-in-out infinite; }
    .knob__ring--far { inset: -36%; border-color: color-mix(in srgb, var(--color-stone-0) 28%, transparent); animation-delay: -.5s; }
    @keyframes breathe { 50% { transform: scale(1.07); opacity: .5; } }
    .knob__dots { display: inline-flex; gap: 6px; }
    .knob__dots i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; animation: dot .7s ease-in-out infinite alternate; }
    .knob__dots i:nth-child(2) { animation-delay: .15s; } .knob__dots i:nth-child(3) { animation-delay: .3s; }
    @keyframes dot { to { opacity: .3; transform: translateY(-3px); } }

    .card {
      position: absolute; left: 77%; top: 36%; display: flex; flex-direction: column; align-items: flex-start; gap: 28px;
      padding: 18px; min-width: 132px; border-radius: var(--radius-md); background: var(--ink); color: var(--mint);
      font-size: 20px; line-height: 1.15; font-weight: 700; text-decoration: none;
      opacity: 0; visibility: hidden; transform: translateY(18px) rotate(-4deg) scale(.92);
      transition: opacity .3s, transform .5s cubic-bezier(.2, .9, .3, 1.35), visibility 0s .3s;
    }
    .card fvdr-icon { font-size: 28px; }
    .card span { text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 2px; }
    .hero--open .card { opacity: 1; visibility: visible; transform: none; transition-delay: .15s, .15s, 0s; }
    .hero--open .card:hover { transform: translateY(-4px) rotate(1.5deg); transition-delay: 0s; }
    .card:focus-visible { outline: 3px solid var(--color-stone-0); outline-offset: 3px; }

    .bar {
      position: absolute; top: 20px; left: 50%; transform: translateX(-50%); width: min(460px, calc(100vw - 32px)); height: 52px;
      display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 0 18px; box-sizing: border-box;
      border-radius: var(--radius-md); background: var(--ink); color: var(--mint); font-size: 13px; font-weight: 600;
    }
    .logo { color: var(--color-stone-0); }
    .bar__state { justify-self: end; display: inline-flex; align-items: center; gap: 6px; }
    .bar__state fvdr-icon { font-size: 16px; }

    .hero::after { content: ''; position: absolute; inset: auto 0 0; height: 110px; pointer-events: none; background: linear-gradient(transparent, color-mix(in srgb, var(--ink) 72%, transparent)); }
    .foot {
      z-index: 1; position: absolute; left: 24px; right: 24px; bottom: 0; display: flex; justify-content: space-between; padding: 14px 72px 20px 0; /* clear of the platform buttons */
      border-top: 1px solid color-mix(in srgb, var(--color-stone-0) 60%, transparent); color: var(--color-stone-0); font-size: 13px; font-weight: 600; pointer-events: none;
    }

    @media (max-aspect-ratio: 1/1) {
      .hero { --w: max(215vw, 80vh); }
      /* the open door reaches further left than the safe, so the pair is centred, not the safe */
      .stage { top: auto; bottom: 6vh; margin-left: calc(var(--w) * -.445); }
      .title { top: -4%; left: -5.5%; right: 5.5%; font-size: clamp(40px, 6.2cqw, 84px); }
      .knob { left: 44.5%; top: 80%; }
      .card { left: 44.5%; top: -21%; translate: -50% 0; flex-direction: row; align-items: center; gap: 10px; padding: 12px 16px; min-width: 0; font-size: 16px; white-space: nowrap; }
      .card br { display: none; }
      .card fvdr-icon { font-size: 20px; }
      .bar__tag { visibility: hidden; }
      .foot { left: 16px; right: 16px; font-size: 12px; } .foot span:last-child { display: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      .hero *, .hero { animation: none !important; transition: none !important; }
    }
  `],
})
export class VaultHeroComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('door') private doorRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('bird') private birdRef!: ElementRef<HTMLVideoElement>;

  private tracker = inject(TrackerService);
  private zone = inject(NgZone);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly assets = ASSETS;
  state: VaultState = 'closed';

  /** Safari shows WebM without alpha and Chrome shows HEVC without alpha, so <source> order can't decide this. */
  private readonly ext = /^((?!chrome|chromium|android|crios|fxios).)*safari/i.test(navigator.userAgent) || /iphone|ipad/i.test(navigator.userAgent) ? 'mov' : 'webm';
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private raf = 0;

  get isOpen(): boolean { return this.state === 'open' || this.state === 'opening'; }
  get busy(): boolean { return this.state === 'opening' || this.state === 'closing'; }
  src(name: 'door' | 'bird'): string { return `${ASSETS}/${name}.${this.ext}`; }

  ngOnInit(): void { this.tracker.trackPageView('vault-hero'); }

  ngAfterViewInit(): void {
    if (!this.calm) this.zone.runOutsideAngular(() => addEventListener('pointermove', this.onPointer, { passive: true }));
  }

  ngOnDestroy(): void {
    removeEventListener('pointermove', this.onPointer);
    cancelAnimationFrame(this.raf);
    this.tracker.destroyListeners();
  }

  /** First click plays 0 → OPEN_POINT, the second OPEN_POINT → end, and so on. */
  async toggle(): Promise<void> {
    if (this.busy) return;
    const door = this.doorRef.nativeElement, bird = this.birdRef.nativeElement;
    const opening = this.state === 'closed';
    this.state = opening ? 'opening' : 'closing';
    if (opening && !this.calm) bird.play().catch(() => {});

    if (!door.duration) await new Promise(r => { door.addEventListener('loadedmetadata', r, { once: true }); door.addEventListener('error', r, { once: true }); });
    if (!door.duration) { this.state = opening ? 'closed' : 'open'; return; }
    if (!this.calm) {
      if (opening) door.currentTime = 0;
      try { await door.play(); await this.reach(door, opening ? OPEN_POINT : 1); } catch { /* playback refused: jump to the end state */ }
      door.pause();
    }
    door.currentTime = opening ? door.duration * OPEN_POINT : 0;
    this.state = opening ? 'open' : 'closed';
    if (!opening) { bird.pause(); bird.currentTime = 0; }
  }

  private reach(video: HTMLVideoElement, share: number): Promise<void> {
    return this.zone.runOutsideAngular(() => new Promise<void>(resolve => {
      const check = () => {
        if (video.ended || video.paused || video.currentTime >= video.duration * share - 0.01) this.zone.run(resolve);
        else this.raf = requestAnimationFrame(check);
      };
      check();
    }));
  }

  private onPointer = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    const hero = this.host.nativeElement.firstElementChild as HTMLElement;
    hero.style.setProperty('--px', (e.clientX / innerWidth * 2 - 1).toFixed(3));
    hero.style.setProperty('--py', (e.clientY / innerHeight * 2 - 1).toFixed(3));
  };
}
