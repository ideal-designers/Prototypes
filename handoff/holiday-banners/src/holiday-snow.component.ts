import { AfterViewInit, Component, ElementRef, Input, NgZone, OnDestroy, ViewChild, inject } from '@angular/core';

interface Flake { x: number; y: number; vx: number; vy: number; r: number; a: number; phase: number; chunk: boolean }

/**
 * Snow for the holiday banner (canvas, runs outside Angular).
 *
 *  · flakes drift down with a little sway; where they land they add to a snowdrift along the bottom edge
 *  · the drift is a height map (one column per COL px) that relaxes like sand, so it settles into soft mounds
 *  · the mouse pushes falling flakes aside, and sweeping through the drift kicks snow up: those chunks fly,
 *    fall back and pile up again somewhere else
 *
 * Listens to pointer moves on its parent (the banner) so buttons above it stay clickable.
 * Does nothing under prefers-reduced-motion; pauses while scrolled out of view.
 * The parent must be position: relative and overflow: hidden.
 */
@Component({
  selector: 'fvdr-holiday-snow',
  standalone: true,
  template: `<canvas #cv></canvas>`,
  styles: [`
    :host { position: absolute; inset: 0; pointer-events: none; }
    canvas { display: block; width: 100%; height: 100%; }
  `],
})
export class HolidaySnowComponent implements AfterViewInit, OnDestroy {
  @ViewChild('cv', { static: true }) cv!: ElementRef<HTMLCanvasElement>;
  /** Number of flakes in the air. */
  @Input() count = 140;
  /** Whether snow piles up along the bottom edge (off for the compact banner, where it would cover the title). */
  @Input() pile = true;
  private zone = inject(NgZone);
  private host = inject(ElementRef<HTMLElement>);

  private static readonly COL = 2;          // px per drift column
  private static readonly MAX_DRIFT = 22;   // px, drift never grows higher than this

  private ctx!: CanvasRenderingContext2D;
  private w = 0; private h = 0; private dpr = 1;
  private flakes: Flake[] = [];
  private drift = new Float32Array(0);
  private raf = 0; private last = 0;
  private ro?: ResizeObserver;
  private io?: IntersectionObserver;
  private visible = true;
  private mouse = { x: -999, y: -999, vx: 0, vy: 0, t: 0, inside: false };
  private white = 'white';
  private offPointer: () => void = () => {};

  ngAfterViewInit(): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.ctx = this.cv.nativeElement.getContext('2d')!;
    this.white = getComputedStyle(this.host.nativeElement).getPropertyValue('--color-stone-0').trim() || this.white;
    this.zone.runOutsideAngular(() => {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(this.host.nativeElement);
      this.listen();
      // pause the loop while the banner is scrolled out of view (rAF already pauses in background tabs)
      this.io = new IntersectionObserver(([e]) => {
        this.visible = e.isIntersecting;
        if (this.visible && !this.raf) { this.last = 0; this.raf = requestAnimationFrame(t => this.tick(t)); }
      });
      this.io.observe(this.host.nativeElement);
      this.raf = requestAnimationFrame(t => this.tick(t));
    });
  }

  ngOnDestroy(): void { cancelAnimationFrame(this.raf); this.ro?.disconnect(); this.io?.disconnect(); this.offPointer(); }

  private listen(): void {
    const el = this.host.nativeElement.parentElement as HTMLElement;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = performance.now();
      const dt = Math.max(8, now - this.mouse.t);
      if (this.mouse.inside) { this.mouse.vx = (x - this.mouse.x) / dt * 16; this.mouse.vy = (y - this.mouse.y) / dt * 16; }
      Object.assign(this.mouse, { x, y, t: now, inside: true });
    };
    const leave = () => Object.assign(this.mouse, { x: -999, y: -999, vx: 0, vy: 0, inside: false });
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
    this.offPointer = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }

  private resize(): void {
    const r = this.host.nativeElement.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const cols = Math.ceil(r.width / HolidaySnowComponent.COL) + 1;
    const old = this.drift; this.drift = new Float32Array(cols);
    for (let i = 0; i < cols; i++) this.drift[i] = old.length ? old[Math.min(old.length - 1, Math.round(i * old.length / cols))]
      : !this.pile ? 0 : 6 + 3 * Math.sin(i * 0.05) + 2 * Math.sin(i * 0.13 + 1);   // a light layer is already there on first show
    this.w = r.width; this.h = r.height; this.dpr = Math.min(2, devicePixelRatio || 1);
    this.cv.nativeElement.width = Math.round(r.width * this.dpr); this.cv.nativeElement.height = Math.round(r.height * this.dpr);
    if (!this.flakes.length) for (let i = 0; i < this.count; i++) this.flakes.push(this.spawn(true));
  }

  private spawn(anywhere = false): Flake {
    const r = 0.8 + Math.random() * 1.8;
    return { x: Math.random() * this.w, y: anywhere ? Math.random() * this.h : -4 - Math.random() * 20,
      vx: 0, vy: 0.25 + r * 0.22, r, a: 0.45 + Math.random() * 0.5, phase: Math.random() * 6.28, chunk: false };
  }

  private surface(x: number): number {
    const i = Math.max(0, Math.min(this.drift.length - 1, Math.round(x / HolidaySnowComponent.COL)));
    return this.h - this.drift[i];
  }

  /** Adds `amount` px² of snow around x as a small bump. */
  private deposit(x: number, amount: number): void {
    const c = Math.round(x / HolidaySnowComponent.COL), spread = 3;
    for (let k = -spread; k <= spread; k++) {
      const i = c + k; if (i < 0 || i >= this.drift.length) continue;
      this.drift[i] = Math.min(HolidaySnowComponent.MAX_DRIFT, this.drift[i] + amount * (1 - Math.abs(k) / (spread + 1)) / spread);
    }
  }

  /** Sand-pile relaxation: steep steps slide down to the neighbours, so the drift keeps a soft profile. */
  private relax(): void {
    const d = this.drift, n = d.length, max = 0.9;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n - 1; i++) {
      const diff = d[i] - d[i + 1];
      if (Math.abs(diff) > max) { const m = (diff - Math.sign(diff) * max) * 0.25; d[i] -= m; d[i + 1] += m; }
    }
  }

  /** Mouse sweeping through the drift: digs the columns under it and throws the snow up as chunks. */
  private kick(): void {
    const m = this.mouse; if (!m.inside) return;
    const speed = Math.hypot(m.vx, m.vy); if (speed < 1.5) return;
    const c = Math.round(m.x / HolidaySnowComponent.COL), reach = 7;
    let spawned = 0;
    for (let k = -reach; k <= reach; k++) {
      const i = c + k; if (i < 0 || i >= this.drift.length) continue;
      const top = this.h - this.drift[i];
      if (m.y < top - 8 || this.drift[i] < 1) continue;
      const take = Math.min(this.drift[i], 1.2 * (1 - Math.abs(k) / (reach + 1)) * Math.min(3, speed / 4));
      this.drift[i] -= take;
      if (spawned < 6 && Math.random() < take) {
        spawned++;
        const r = 1.2 + Math.random() * 1.6;
        this.flakes.push({ x: i * HolidaySnowComponent.COL, y: top - 2, r, a: 0.9, phase: 0, chunk: true,
          vx: m.vx * (0.25 + Math.random() * 0.35) + (Math.random() - 0.5) * 1.5,
          vy: -Math.abs(m.vx) * 0.12 - 1.5 - Math.random() * 2.2 + Math.min(0, m.vy) * 0.3 });
      }
    }
  }

  private tick(t: number): void {
    if (!this.visible) { this.raf = 0; return; }
    this.raf = requestAnimationFrame(tt => this.tick(tt));
    const dt = Math.min(2.5, this.last ? (t - this.last) / 16.67 : 1); this.last = t;
    if (!this.w) return;
    const m = this.mouse;
    if (this.pile) this.kick();

    for (let i = this.flakes.length - 1; i >= 0; i--) {
      const f = this.flakes[i];
      // mouse pushes flakes it passes through
      const dx = f.x - m.x, dy = f.y - m.y, d2 = dx * dx + dy * dy, R = 46;
      if (m.inside && d2 < R * R) {
        const d = Math.sqrt(d2) || 1, s = (1 - d / R);
        f.vx += (dx / d * 0.9 + m.vx * 0.12) * s * dt;
        f.vy += (dy / d * 0.6 + m.vy * 0.08) * s * dt;
      }
      if (f.chunk) {
        f.vy += 0.16 * dt; f.vx *= 0.985;
      } else {
        f.phase += 0.03 * dt;
        const fall = 0.25 + f.r * 0.22;
        f.vx += (Math.sin(f.phase) * 0.25 - f.vx) * 0.04 * dt;   // gentle sway, damps mouse pushes back out
        f.vy += (fall - f.vy) * 0.05 * dt;
      }
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.x < -10 || f.x > this.w + 10) { if (f.chunk) { this.flakes.splice(i, 1); continue; } f.x = (f.x + this.w) % this.w; }
      if (!this.pile && f.y > this.h + 4) { Object.assign(f, this.spawn()); continue; }
      if (this.pile && f.y >= this.surface(f.x) && f.vy > 0) {
        this.deposit(f.x, f.chunk ? f.r * 3 : f.r * 2.6);
        if (f.chunk) this.flakes.splice(i, 1); else Object.assign(f, this.spawn());
      }
    }
    // drift slowly melts at the top so it settles at a steady height instead of filling up forever
    for (let i = 0; i < this.drift.length; i++) this.drift[i] = Math.max(0, this.drift[i] - this.drift[i] * 0.00025 * dt);
    this.relax();
    this.draw();
  }

  private draw(): void {
    const c = this.ctx, s = this.dpr, W = this.w, H = this.h, d = this.drift, col = HolidaySnowComponent.COL;
    c.setTransform(s, 0, 0, s, 0, 0);
    c.clearRect(0, 0, W, H);
    c.fillStyle = this.white;
    for (const f of this.flakes) {
      c.globalAlpha = f.a; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.283); c.fill();
    }
    if (!this.pile) return;
    // drift: soft white body with a faint blue-ish shade at the bottom, bright crest on top
    c.globalAlpha = 1;
    c.beginPath(); c.moveTo(0, H);
    for (let i = 0; i < d.length; i++) c.lineTo(i * col, H - d[i]);
    c.lineTo(W, H); c.closePath();
    const g = c.createLinearGradient(0, H - HolidaySnowComponent.MAX_DRIFT, 0, H);
    g.addColorStop(0, this.white); g.addColorStop(1, 'rgba(214, 232, 240, 0.92)');
    c.fillStyle = g; c.shadowColor = 'rgba(255,255,255,0.35)'; c.shadowBlur = 6; c.fill(); c.shadowBlur = 0;
  }
}
