import { ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BreadcrumbItem, DS_COMPONENTS, HeaderAction, SidebarNavItem, TabItem, ToastService } from '../../shared/ds';
import { TrackerService } from '../../services/tracker.service';
import { ProtoGroup, VdrProtoSwitcherComponent } from '../_shared/proto-switcher.component';
import { RollNumberComponent } from './ap-roll-number.component';
import { SnowComponent } from './ap-snow.component';

type Page = 'projects' | 'documents';
type Theme = 'holiday' | 'rewards';
interface Bulb { x: number; y: number; a: number; c: 'r' | 'y' | 'g'; i: number }
interface DocRow { index: number; name: string; kind: 'folder' | 'pdf' | 'doc'; comments: number; labels: number; pages: number | null; added: string; selected?: boolean }

/**
 * Advisory rewards banners — Figma "Advisory programs" › Dashboard + Promotion (2988:46204)
 *
 *  · All projects: large banner (168px) with a counter roll-up on first visit and on hover,
 *    plus a shine sweeping over "Explore rewards" until the button is hovered.
 *  · Documents: compact banner in the header (341×40) that expands on hover (377×142)
 *    in 300ms with a small bounce at the end; its counter rolls on entry and on hover too.
 *  · Holiday edition (All projects): a classic three-colour garland strung along the inside of the banner,
 *    lights travelling softly one after another, and a glossy 3D gift (rendered in Blender —
 *    scripts/blender/holiday-gift) that shakes now and then, asking to be opened.
 *    Snow falls, piles up along the bottom edge and can be pushed / kicked with the mouse (ap-snow).
 */
@Component({
  selector: 'fvdr-advisory-banners',
  standalone: true,
  imports: [CommonModule, FormsModule, ...DS_COMPONENTS, VdrProtoSwitcherComponent, RollNumberComponent, SnowComponent],
  template: `
    <div class="app">
      <fvdr-sidebar-nav *ngIf="page === 'projects'" variant="ca" accountName="Account" accountMark="TN" [items]="caNav" [collapsed]="true"></fvdr-sidebar-nav>
      <fvdr-sidebar-nav *ngIf="page === 'documents'" variant="vdr" accountName="Project Cerato" accountMark="PA" [items]="vdrNav" [collapsed]="true"></fvdr-sidebar-nav>

      <div class="main">
        <fvdr-header [breadcrumbs]="page === 'projects' ? crumbsProjects : crumbsDocs" [actions]="headerActions" userName="TN"></fvdr-header>

        <!-- ───────── Page 1 · All projects ───────── -->
        <div class="content" *ngIf="page === 'projects'">
          <section #xmas class="xmas" *ngIf="bigOpen && theme === 'holiday'" [class.xmas--open]="unwrapped" aria-label="Holiday gift">
            <svg class="garland" [attr.viewBox]="'0 0 ' + gw + ' ' + gh" aria-hidden="true">
              <defs>
                <radialGradient id="xg-r"><stop offset="0" style="stop-color: var(--xm-red)" stop-opacity=".75"/><stop offset="1" style="stop-color: var(--xm-red)" stop-opacity="0"/></radialGradient>
                <radialGradient id="xg-y"><stop offset="0" style="stop-color: var(--xm-gold)" stop-opacity=".75"/><stop offset="1" style="stop-color: var(--xm-gold)" stop-opacity="0"/></radialGradient>
                <radialGradient id="xg-g"><stop offset="0" style="stop-color: var(--xm-green)" stop-opacity=".75"/><stop offset="1" style="stop-color: var(--xm-green)" stop-opacity="0"/></radialGradient>
              </defs>
              <path class="garland__wire" [attr.d]="wire"></path>
              <g *ngFor="let b of bulbs; trackBy: trackBulb" class="bulb" [ngClass]="'bulb--' + b.c" [attr.transform]="'translate(' + b.x + ' ' + b.y + ') rotate(' + b.a + ')'" [style.--i]="b.i">
                <rect class="bulb__cap" x="-2.5" y="-1" width="5" height="5" rx="1"></rect>
                <path class="bulb__glass" d="M0 3C4.4 3 5 8.6 3.3 12.2Q0 17.4-3.3 12.2C-5 8.6-4.4 3 0 3Z"></path>
                <g class="bulb__lit">
                  <circle class="bulb__halo" cx="0" cy="10" r="15" [attr.fill]="'url(#xg-' + b.c + ')'"></circle>
                  <path class="bulb__glow" d="M0 3C4.4 3 5 8.6 3.3 12.2Q0 17.4-3.3 12.2C-5 8.6-4.4 3 0 3Z"></path>
                </g>
                <ellipse class="bulb__shine" cx="-1.4" cy="7.4" rx="1" ry="2.2"></ellipse>
              </g>
            </svg>
            <ap-snow></ap-snow>

            <button type="button" class="gift" aria-label="Unwrap the gift" fvdrTooltip="Unwrap the gift" tooltipPosition="right" (click)="unwrap()">
              <span class="gift__burst" aria-hidden="true"><i *ngFor="let k of sparks" [style.--k]="k"></i></span>
              <span class="gift__shake">
                <img class="gift__body" src="assets/advisory/holiday/gift-body.png" alt="" />
                <img class="gift__open" src="assets/advisory/holiday/gift-open.png" alt="" />
                <span class="gift__glow" aria-hidden="true"></span>
                <img class="gift__lid" src="assets/advisory/holiday/gift-lid.png" alt="" />
              </span>
            </button>

            <div class="xmas__body">
              <h2 class="xmas__title">Santa finished due diligence. Your team made the nice list.</h2>
              <p class="xmas__text">A mystery gift just landed in your data room. Terms undisclosed. First to unwrap it gets the bragging rights. Exclusivity ends 10&nbsp;January.</p>
              <button type="button" class="cta" (click)="unwrap()"><span class="cta__label"><fvdr-icon name="gift"></fvdr-icon>{{ unwrapped ? 'Unwrapped!' : 'Unwrap it' }}</span></button>
            </div>
            <button type="button" class="x x--xmas" aria-label="Close" fvdrTooltip="Close" tooltipPosition="left" (click)="bigOpen = false"><fvdr-icon name="close-banner"></fvdr-icon></button>
          </section>

          <section class="big" *ngIf="bigOpen && theme === 'rewards'" (mouseenter)="bigTick = bigTick + 1" aria-label="Rewards">
            <img class="big__art" src="assets/advisory/discs.png" alt="" />
            <div class="big__body">
              <h2 class="big__title">
                <fvdr-icon name="trophy-gradient"></fvdr-icon>
                <span><ap-roll-number [value]="points" [duration]="rollMs" [firstDuration]="firstRollMs" [replay]="bigTick"></ap-roll-number> Ideals points ready to use</span>
              </h2>
              <p class="big__text">Every project pays off – put your team's points toward exclusive rewards in the advisory suite</p>
              <button type="button" class="cta"><span class="cta__label">Explore rewards<fvdr-icon name="arrow-right"></fvdr-icon></span></button>
            </div>
            <button type="button" class="x" aria-label="Close" fvdrTooltip="Close" tooltipPosition="left" (click)="bigOpen = false"><fvdr-icon name="close-banner"></fvdr-icon></button>
          </section>

          <fvdr-tabs [tabs]="tabs" [(activeId)]="tab"></fvdr-tabs>

          <div class="bar">
            <fvdr-btn label="Create new project" iconName="plus" variant="primary"></fvdr-btn>
            <span class="grow"></span>
            <fvdr-btn [iconOnly]="true" iconName="grid-view" variant="secondary" ariaLabel="Change view"></fvdr-btn>
            <div class="search"><fvdr-search placeholder="Search for project"></fvdr-search></div>
          </div>

          <div class="cards">
            <article class="card" *ngFor="let p of projects">
              <span class="card__mark">NZ</span>
              <span class="card__txt"><strong>{{ p }}</strong><span>Updated 2 hours ago</span></span>
              <fvdr-icon name="star" class="card__star"></fvdr-icon>
            </article>
          </div>
        </div>

        <!-- ───────── Page 2 · Documents ───────── -->
        <ng-container *ngIf="page === 'documents'">
          <aside class="mini" *ngIf="miniOpen" (mouseenter)="miniTick = miniTick + 1" aria-label="Rewards">
            <div class="mini__head">
              <fvdr-icon name="trophy-gradient"></fvdr-icon>
              <span class="mini__title"><ap-roll-number [value]="points" [duration]="rollMs" [firstDuration]="firstRollMs" [replay]="miniTick" style="--roll-h: 20px"></ap-roll-number> Ideals points ready to use</span>
              <button type="button" class="x x--mini" aria-label="Close" (click)="miniOpen = false"><fvdr-icon name="close-banner"></fvdr-icon></button>
            </div>
            <div class="mini__more">
              <div class="mini__more-in">
                <p>Every project pays off – put your team's points toward exclusive rewards in the advisory suite</p>
                <button type="button" class="cta cta--s"><span class="cta__label">Explore rewards<fvdr-icon name="arrow-right"></fvdr-icon></span></button>
              </div>
            </div>
          </aside>

          <div class="content">
            <div class="bar">
              <fvdr-btn label="Upload" iconName="upload" variant="primary"></fvdr-btn>
              <fvdr-btn label="Download" iconName="download" variant="secondary"></fvdr-btn>
              <fvdr-btn [iconOnly]="true" iconName="export" variant="secondary" ariaLabel="Export index"></fvdr-btn>
              <fvdr-btn [iconOnly]="true" iconName="more" variant="secondary" ariaLabel="More"></fvdr-btn>
              <span class="grow"></span>
              <div class="search"><fvdr-search placeholder="Search" [filter]="true"></fvdr-search></div>
            </div>

            <div class="docs">
              <nav class="quick" aria-label="Quick access">
                <div class="quick__head">Quick access<fvdr-icon name="chevron-left"></fvdr-icon></div>
                <a class="quick__i"><fvdr-icon name="history"></fvdr-icon>Recent</a>
                <a class="quick__i"><fvdr-icon name="star"></fvdr-icon>Favorites</a>
                <a class="quick__i"><fvdr-icon name="upload"></fvdr-icon>New</a>
                <a class="quick__i"><fvdr-icon name="note"></fvdr-icon>Notes</a>
                <a class="quick__i quick__i--on"><span class="quick__mark">PC</span>Project Cerato</a>
              </nav>

              <div class="tbl" role="table">
                <div class="tr tr--h" role="row">
                  <span><fvdr-checkbox [ngModel]="false"></fvdr-checkbox></span><span></span><span>Index</span><span>Name</span><span>Comments</span><span>Labels</span><span>Pages</span>
                  <span class="sortcol">Added on<fvdr-icon name="sort-down"></fvdr-icon></span>
                </div>
                <div class="tr" *ngFor="let r of rows" role="row" [class.tr--sel]="r.selected">
                  <span><fvdr-checkbox [ngModel]="!!r.selected"></fvdr-checkbox></span>
                  <span><fvdr-file-icon [type]="r.kind === 'folder' ? 'folder-colored' : r.kind"></fvdr-file-icon></span>
                  <span>{{ r.index }}</span><span>{{ r.name }}</span>
                  <span><fvdr-counter [value]="r.comments"></fvdr-counter></span>
                  <span><fvdr-counter [value]="r.labels"></fvdr-counter></span>
                  <span>{{ r.pages ?? '—' }}</span><span>{{ r.added }}</span>
                </div>
              </div>
            </div>
          </div>
        </ng-container>
      </div>

      <fvdr-toast-host></fvdr-toast-host>
      <fvdr-vdr-proto-switcher [groups]="groups" [showRestart]="true" (changed)="onOption($event)" (restart)="restart()"></fvdr-vdr-proto-switcher>
    </div>
  `,
  styles: [`
    :host {
      display: block; height: 100vh;
      /* banner gradient ≈ Figma #022E34 → #106156 (no such tokens yet, so derived from green-800) */
      --ap-from: color-mix(in srgb, var(--primitive-green-800) 36%, black); --ap-to: color-mix(in srgb, var(--primitive-green-800) 76%, black);
      --roll-ms: 500ms;
      --ap-open: 450ms;
      /* damped spring (zeta .62): overshoots ~8px (≈6% of 142) past the open height and settles, smooth all the way */
      --ap-bounce: linear(0, 0.0195, 0.0712, 0.1459, 0.2357, 0.3338, 0.4346, 0.5338, 0.6281, 0.715, 0.7929, 0.861, 0.9189, 0.9668, 1.0052, 1.0347, 1.0562, 1.0708, 1.0795, 1.0832, 1.083, 1.0797, 1.0742, 1.0672, 1.0592, 1.0508, 1.0425, 1.0344, 1.0268, 1.02, 1.0139, 1.0087, 1.0044, 1.0008, 0.9981, 0.996, 1);
    }
    .app { display: flex; height: 100%; background: var(--color-bg-page); color: var(--color-text-primary); font-family: var(--font-family); font-size: var(--font-size-base); }
    .main { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: auto; }
    .grow { flex: 1; }
    .content { display: flex; flex-direction: column; gap: var(--space-6); padding: var(--space-6); }

    /* ── Large banner ── */
    .big { position: relative; flex: 0 0 168px; height: 168px; border-radius: var(--radius-md); overflow: hidden; color: var(--color-stone-0);
      /* Figma gradient transform → 187.6deg, light bottom-left / dark top-right */
      background: linear-gradient(187.6deg, var(--ap-from) -20.3%, var(--ap-to) 93.2%); }
    .big__art { position: absolute; left: 0; top: 0; height: 168px; width: auto; pointer-events: none; }
    .big__body { position: absolute; left: 208px; top: var(--space-6); right: 80px; display: flex; flex-direction: column; align-items: flex-start; }
    .big__title { display: flex; align-items: center; gap: var(--space-2); margin: 0; font-size: var(--font-size-2xl); line-height: 28px; font-weight: var(--font-weight-semi); }
    .big__title fvdr-icon { font-size: var(--font-size-4xl); flex-shrink: 0; }
    .big__title fvdr-icon, .mini__head > fvdr-icon { display: inline-flex; transform-style: preserve-3d; backface-visibility: visible; animation: ap-trophy-spin 3s cubic-bezier(0.45, 0, 0.25, 1) infinite; }
    @keyframes ap-trophy-spin {
      0%   { transform: perspective(120px) rotateY(0deg); }
      66.67%, 100% { transform: perspective(120px) rotateY(360deg); }
    }
    @media (prefers-reduced-motion: reduce) { .big__title fvdr-icon, .mini__head > fvdr-icon { animation: none; } }
    .big__title ap-roll-number { --roll-h: 28px; }
    .big__text { margin: var(--space-3) 0 var(--space-5); font-size: var(--font-size-base); line-height: 20px; }
    .x { position: absolute; top: var(--space-6); right: var(--space-6); display: grid; place-items: center; width: var(--space-5); height: var(--space-5);
      padding: 0; border: 0; background: transparent; color: var(--color-stone-0); font-size: var(--font-size-2xl); cursor: pointer; }

    /* CTA: DS primary look */
    .cta { position: relative; display: inline-flex; height: 40px; padding: 0 var(--space-4); border: 0; border-radius: var(--radius-sm);
      background: var(--color-primary-500); color: var(--color-stone-0); font: inherit; font-size: 15px; cursor: pointer; overflow: hidden; transition: background 0.15s; }
    .cta:hover { background: var(--color-primary-600); }
    .cta:active { background: var(--color-primary-700); }
    .cta__label { position: relative; z-index: 1; display: inline-flex; align-items: center; gap: var(--space-2); }


    /* ── Holiday edition ──
       Festive bulb colours have no semantic tokens; they are mixed from the DS primitives (lit = brighter, unlit = smoked). */
    .xmas { --xm-red: var(--primitive-red-500); --xm-gold: var(--primitive-yellow-500);
      --xm-green: color-mix(in srgb, var(--color-primary-500) 70%, white); --xm-step: 0.14s; --xm-cycle: 5.6s;
      position: relative; flex: 0 0 200px; height: 200px; border-radius: var(--radius-md); overflow: hidden; color: var(--color-stone-0);
      background: radial-gradient(120% 140% at 8% 100%, color-mix(in srgb, var(--primitive-green-800) 85%, black) 0%, transparent 60%),
                  linear-gradient(187.6deg, var(--ap-from) -20.3%, var(--ap-to) 93.2%); }
    .garland { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
    .garland__wire { fill: none; stroke: color-mix(in srgb, var(--primitive-green-800) 35%, black); stroke-width: 1.6; stroke-linecap: round; }
    .bulb__cap { fill: color-mix(in srgb, var(--primitive-green-800) 30%, black); stroke: color-mix(in srgb, var(--color-stone-0) 18%, transparent); stroke-width: .5; }
    .bulb--r { --c: var(--xm-red); } .bulb--y { --c: var(--xm-gold); } .bulb--g { --c: var(--xm-green); }
    .bulb__glass { fill: color-mix(in srgb, var(--c) 45%, black); }
    .bulb__glow { fill: color-mix(in srgb, var(--c) 82%, white); }
    .bulb__shine { fill: var(--color-stone-0); opacity: .45; }
    /* soft sequential chase: each bulb breathes up and down, the next one a step later, so light travels around the banner */
    .bulb__lit { opacity: .12; animation: xm-glow var(--xm-cycle) ease-in-out infinite; animation-delay: calc(var(--i) * var(--xm-step) - 60s); }
    @keyframes xm-glow { 0%, 100% { opacity: .12; } 18% { opacity: 1; } 42% { opacity: .55; } 64% { opacity: .12; } }

    .gift { position: absolute; left: var(--space-5); top: 28px; width: 186px; height: 150px; padding: 0; border: 0; background: none; cursor: pointer; z-index: 1; }
    .gift img { position: absolute; left: 0; top: 0; width: 186px; height: auto; pointer-events: none; user-select: none; }
    .gift__shake { position: absolute; inset: 0; transform-origin: 44% 80%; animation: xm-shake 4.8s ease-in-out infinite 1.2s; }
    .gift__lid { transform-origin: 44% 30%; animation: xm-lid 4.8s ease-in-out infinite 1.2s; }
    .gift:hover .gift__shake, .gift:focus-visible .gift__shake { animation-duration: 1.6s; animation-delay: 0s; }
    .gift:hover .gift__lid, .gift:focus-visible .gift__lid { animation-duration: 1.6s; animation-delay: 0s; }
    /* rests for most of the cycle, then a short excited wiggle — "open me" */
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
    /* unwrapped: the lid pops off, warm light bursts out of the box */
    .xmas--open .gift__shake { animation: none; }
    .xmas--open .gift__lid { animation: xm-lid-off 700ms cubic-bezier(.2, .8, .3, 1) forwards; }
    /* open box (separate Blender render: hollow body lit from inside) fades in under the departing lid */
    .gift__open { opacity: 0; transition: opacity 260ms ease-out 80ms; }
    .xmas--open .gift__open { opacity: 1; }
    .xmas--open .gift__body { opacity: 0; transition: opacity 260ms ease-out 80ms; }
    /* warm light pouring out of the opening: a soft halo plus faint rays, breathing slowly */
    .gift__glow { position: absolute; left: 89px; top: 44px; width: 0; height: 0; opacity: 0; pointer-events: none; mix-blend-mode: screen; }
    .gift__glow::before, .gift__glow::after { content: ''; position: absolute; border-radius: 50%; }
    .gift__glow::before { left: -80px; top: -62px; width: 160px; height: 110px;
      background: radial-gradient(closest-side, color-mix(in srgb, var(--xm-gold) 90%, white) 0%, color-mix(in srgb, var(--xm-gold) 55%, transparent) 38%, transparent 100%); }
    .gift__glow::after { left: -70px; top: -120px; width: 140px; height: 150px;
      background: repeating-conic-gradient(from -50deg at 50% 100%, color-mix(in srgb, var(--xm-gold) 45%, transparent) 0deg 5deg, transparent 5deg 16deg);
      -webkit-mask: radial-gradient(70% 100% at 50% 100%, black 15%, transparent 75%); mask: radial-gradient(70% 100% at 50% 100%, black 15%, transparent 75%);
      clip-path: polygon(0 0, 100% 0, 62% 100%, 38% 100%); }
    .xmas--open .gift__glow { animation: xm-glow-in 600ms ease-out 200ms forwards, xm-pulse 2.4s ease-in-out 800ms infinite; }
    @keyframes xm-glow-in { from { opacity: 0; transform: scale(.4); } to { opacity: .9; transform: scale(1); } }
    @keyframes xm-pulse { 0%, 100% { opacity: .9; transform: scale(1); } 50% { opacity: .55; transform: scale(.9); } }
    @keyframes xm-lid-off { to { transform: translate(-18px, -70px) rotate(-24deg); opacity: 0; } }
    .gift__burst { position: absolute; left: 82px; top: 52px; width: 0; height: 0; }
    .gift__burst::before { content: ''; position: absolute; left: -90px; top: -90px; width: 180px; height: 180px; border-radius: 50%; opacity: 0; transform: scale(.2);
      background: radial-gradient(circle, color-mix(in srgb, var(--xm-gold) 85%, white) 0%, color-mix(in srgb, var(--xm-gold) 40%, transparent) 30%, transparent 68%); }
    .gift__burst i { position: absolute; left: -3px; top: -3px; width: 6px; height: 6px; border-radius: 50%; opacity: 0;
      background: var(--xm-gold); box-shadow: 0 0 8px var(--xm-gold); transform: rotate(calc(var(--k) * 45deg)); }
    .xmas--open .gift__burst::before { animation: xm-burst 1.4s ease-out forwards; }
    .xmas--open .gift__burst i { animation: xm-spark 1s cubic-bezier(.2, .8, .3, 1) forwards 120ms; }
    @keyframes xm-burst { 30% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.2); } }
    @keyframes xm-spark { 0% { opacity: 1; transform: rotate(calc(var(--k) * 45deg)) translateX(0); } 100% { opacity: 0; transform: rotate(calc(var(--k) * 45deg)) translateX(64px) scale(.4); } }

    .xmas__body { position: absolute; left: 228px; top: 50px; right: 88px; display: flex; flex-direction: column; align-items: flex-start; z-index: 1; }
    .xmas__title { margin: 0; font-size: var(--font-size-2xl); line-height: 28px; font-weight: var(--font-weight-semi); }
    .xmas__text { margin: var(--space-2) 0 var(--space-4); line-height: 20px; color: color-mix(in srgb, var(--color-stone-0) 88%, transparent); }
    .x--xmas { top: 34px; right: 34px; z-index: 1; }
    @media (prefers-reduced-motion: reduce) {
      .bulb__lit { animation: none; opacity: .8; }
      .gift__shake, .gift__lid { animation: none !important; }
      .xmas--open .gift__glow { animation: none; opacity: .8; }
    }

    /* ── Page 1 body ── */
    .bar { display: flex; align-items: center; gap: var(--space-2); }
    .search { width: 320px; }
    .cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-4); }
    .card { display: flex; align-items: flex-start; gap: var(--space-3); height: 76px; padding: var(--space-4); border: 1px solid var(--color-border); border-radius: var(--radius-sm); }
    .card__mark { display: grid; place-items: center; flex: 0 0 40px; height: 40px; border-radius: var(--radius-sm); background: var(--color-primary-500); color: var(--color-stone-0); }
    .card__txt { display: flex; flex-direction: column; flex: 1; gap: var(--space-1); }
    .card__txt span { color: var(--color-text-secondary); font-size: 12px; }
    .card__star { color: var(--color-icon); }

    /* ── Compact banner in the header (Figma 341×40 → 341×142) ──
       Only the box grows: its bottom edge overshoots ~8px and settles back (damped spring, ~450ms). The title row stays put; the lower
       part (text + button) rides the same curve together with the background. */
    .mini { position: absolute; z-index: 150; top: var(--space-3); right: 200px; width: 341px; height: 40px; overflow: hidden;
      border-radius: var(--radius-sm); color: var(--color-stone-0); background: var(--ap-to);
      transition: height 260ms cubic-bezier(0.4, 0, 0.2, 1), box-shadow 260ms ease-out; }
    .mini:hover, .mini:focus-within { height: 142px; box-shadow: var(--shadow-popup);
      transition: height var(--ap-open) var(--ap-bounce), box-shadow var(--ap-open) ease-out; }
    /* gradient layer is fixed at the expanded size so it never morphs while the box grows (Figma: light bottom-left, dark top-right) */
    .mini::before { content: ''; position: absolute; left: 0; top: 0; width: 341px; height: 150px; pointer-events: none;
      background: linear-gradient(207.8deg, var(--ap-from) -29.6%, var(--ap-to) 92.8%); }
    .mini__head { position: relative; display: flex; align-items: center; gap: var(--space-2); height: 40px; padding: 0 var(--space-4); }
    .mini__head > fvdr-icon { font-size: var(--font-size-2xl); flex-shrink: 0; }
    .mini__title { flex: 1; white-space: nowrap; font-weight: var(--font-weight-semi); line-height: 20px; }
    .x--mini { position: static; flex-shrink: 0; }
    /* lower part: clipped under the title row; its content rides the same bounce as the box edge
       (starts one box-growth above its place, so it overshoots ~8px down and comes back together with the background) */
    .mini__more { position: absolute; left: 0; right: 0; top: 40px; bottom: 0; overflow: hidden; z-index: 1; }
    .mini__more-in { padding: 2px var(--space-4) 0; transform: translateY(-102px); transition: transform 260ms cubic-bezier(0.4, 0, 0.2, 1); }
    .mini:hover .mini__more-in, .mini:focus-within .mini__more-in { transform: none; transition: transform var(--ap-open) var(--ap-bounce); }
    .mini__more p { width: 309px; margin: 0 0 var(--space-3); line-height: 20px; }
    .cta--s { height: 32px; padding: 0 var(--space-3); font-size: var(--font-size-base); }

    /* ── Page 2 body ── */
    .docs { display: flex; gap: var(--space-6); align-items: flex-start; }
    .quick { flex: 0 0 320px; display: flex; flex-direction: column; gap: var(--space-1); }
    .quick__head { display: flex; align-items: center; justify-content: space-between; height: 48px; padding: 0 var(--space-4); border-radius: var(--radius-sm);
      background: var(--color-bg-surface); font-weight: var(--font-weight-semi); }
    .quick__i { display: flex; align-items: center; gap: var(--space-3); height: 40px; padding: 0 var(--space-4); border-radius: var(--radius-sm); color: var(--color-text-primary); }
    .quick__i fvdr-icon { color: var(--color-icon); }
    .quick__i--on { margin-top: var(--space-4); background: var(--color-primary-50); }
    .quick__mark { display: grid; place-items: center; width: 24px; height: 24px; border-radius: var(--radius-sm); background: var(--color-primary-500); color: var(--color-stone-0); font-size: 10px; }
    .tbl { flex: 1; min-width: 0; }
    .tr { display: grid; grid-template-columns: 32px 32px 56px minmax(160px, 1fr) 130px 100px 96px 150px; align-items: center; height: 40px; padding: 0 var(--space-4) 0 var(--space-4); }
    .tr--h { height: 48px; border-radius: var(--radius-sm); background: var(--color-bg-surface); font-weight: var(--font-weight-semi); }
    .tr--sel { background: var(--color-primary-50); }
    .sortcol { display: inline-flex; align-items: center; gap: var(--space-2); }
    @media (prefers-reduced-motion: reduce) {
      .mini { transition: none; }
    }
  `],
})
export class AdvisoryBannersComponent implements OnInit, OnDestroy {
  private tracker = inject(TrackerService);
  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);
  private ro?: ResizeObserver;

  theme: Theme = 'holiday';
  unwrapped = false;
  readonly sparks = [0, 1, 2, 3, 4, 5, 6, 7];
  /** Garland geometry, rebuilt from the banner's size: wire path + bulbs hanging at the bottom of each swag. */
  gw = 0; gh = 0; wire = ''; bulbs: Bulb[] = [];

  @ViewChild('xmas') set xmasRef(ref: ElementRef<HTMLElement> | undefined) {
    this.ro?.disconnect();
    if (!ref) return;
    this.ro = new ResizeObserver(([e]) => { this.buildGarland(e.contentRect.width, e.contentRect.height); this.cdr.detectChanges(); });
    this.ro.observe(ref.nativeElement);
  }

  page: Page = 'projects';
  tab = 'projects';
  bigOpen = true;
  miniOpen = true;
  readonly points = '2,754';
  /** Counter roll time in ms — hover replay 500, first show 1000 (the feel is tuned here). */
  rollMs = 1000;
  firstRollMs = 1000;
  bigTick = 0;
  miniTick = 0;

  readonly tabs: TabItem[] = [{ id: 'projects', label: 'Projects' }, { id: 'hub', label: 'Staging hub' }];
  readonly projects = Array.from({ length: 15 }, () => 'Project name');
  readonly crumbsProjects: BreadcrumbItem[] = [{ id: 'all', label: 'All projects' }];
  readonly crumbsDocs: BreadcrumbItem[] = [{ id: 'docs', label: 'Documents' }];
  readonly headerActions: HeaderAction[] = [{ id: 'theme', icon: 'theme-dark', label: 'Dark mode' }, { id: 'help', icon: 'help', label: 'Help' }];
  readonly caNav: SidebarNavItem[] = [
    { id: 'projects', label: 'All projects', icon: 'nav-projects', iconActive: 'nav-projects-active', active: true },
    { id: 'overview', label: 'Overview', icon: 'nav-overview', iconActive: 'nav-overview-active' },
    { id: 'rewards', label: 'Rewards', icon: 'trophy', iconActive: 'trophy' },
    { id: 'settings', label: 'Settings', icon: 'nav-settings', iconActive: 'nav-settings-active' },
  ];
  readonly vdrNav: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'nav-overview', iconActive: 'nav-overview-active' },
    { id: 'documents', label: 'Documents', icon: 'documents', iconActive: 'documents-active', active: true },
    { id: 'checklist', label: 'Due diligence checklist', icon: 'nav-checklist', iconActive: 'nav-checklist' },
    { id: 'participants', label: 'Participants', icon: 'users-groups', iconActive: 'users-groups-active' },
    { id: 'permissions', label: 'Permissions', icon: 'nav-permissions', iconActive: 'nav-permissions-active' },
    { id: 'settings', label: 'Settings', icon: 'nav-settings', iconActive: 'nav-settings-active' },
  ];
  readonly rows: DocRow[] = [
    { index: 1, name: 'ODM intellectual property', kind: 'folder', comments: 1, labels: 1, pages: null, added: 'Nov 16, 2021' },
    { index: 2, name: 'Intellectual property', kind: 'folder', comments: 4, labels: 3, pages: null, added: 'Nov 16, 2021' },
    { index: 3, name: 'Trade secrets', kind: 'folder', comments: 2, labels: 2, pages: null, added: 'Nov 16, 2021' },
    { index: 4, name: 'ACME Inc.', kind: 'folder', comments: 2, labels: 4, pages: null, added: 'Nov 16, 2021' },
    { index: 5, name: 'ACME Cooperative', kind: 'folder', comments: 2, labels: 2, pages: null, added: 'Nov 16, 2021' },
    { index: 6, name: 'Other', kind: 'folder', comments: 2, labels: 2, pages: null, added: 'Nov 16, 2021' },
    { index: 7, name: 'Protocol.pdf', kind: 'pdf', comments: 5, labels: 2, pages: 225, added: 'Nov 16, 2021', selected: true },
    { index: 8, name: 'Summary.docx', kind: 'doc', comments: 4, labels: 2, pages: 123, added: 'Nov 16, 2021' },
  ];

  get groups(): ProtoGroup[] {
    return [
      { id: 'page', label: 'Page', value: this.page, options: [{ id: 'projects', label: 'All projects · large banner' }, { id: 'documents', label: 'Documents · compact banner' }] },
      { id: 'theme', label: 'Large banner', value: this.theme, options: [{ id: 'holiday', label: 'Holiday edition' }, { id: 'rewards', label: 'Rewards' }] },
    ];
  }

  ngOnInit(): void { this.tracker.trackPageView('advisory-banners'); }
  ngOnDestroy(): void { this.tracker.destroyListeners(); this.ro?.disconnect(); }

  onOption(e: { group: string; value: string }): void {
    if (e.group === 'page') this.page = e.value as Page;
    if (e.group === 'theme') { this.theme = e.value as Theme; this.page = 'projects'; }
  }

  unwrap(): void {
    if (this.unwrapped) return;
    this.unwrapped = true;
    this.toast.show({ variant: 'success', title: 'You got there first', message: 'A complimentary Advisory session is waiting in your rewards.' });
  }

  trackBulb = (_: number, b: Bulb) => b.i;

  /**
   * Wire runs along the inside of the banner, `inset` from the edge, draped in swags between hooks
   * spaced ~`step` apart; a bulb hangs from the lowest point of each swag, pointing into the banner.
   * Colours repeat red → gold → green; `i` runs around the loop so the light chase travels in one direction.
   */
  private buildGarland(w: number, h: number): void {
    if (!w || !h || (w === this.gw && h === this.gh)) return;
    this.gw = w; this.gh = h;
    const inset = 7, sag = 5, step = 42, colors: Bulb['c'][] = ['r', 'y', 'g'];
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
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n, tm = (t0 + t1) / 2;
        const p = (t: number) => [e.a[0] + (e.b[0] - e.a[0]) * t, e.a[1] + (e.b[1] - e.a[1]) * t];
        const [mx, my] = p(tm), [x1, y1] = p(t1);
        d += ` Q${r(mx + e.n[0] * sag * 2)} ${r(my + e.n[1] * sag * 2)} ${r(x1)} ${r(y1)}`;
        bulbs.push({ x: r(mx + e.n[0] * sag), y: r(my + e.n[1] * sag), a: Math.atan2(e.n[1], e.n[0]) * 180 / Math.PI - 90, c: colors[i % 3], i });
        i++;
      }
    }
    this.wire = d; this.bulbs = bulbs;
  }

  /** Brings the closed banners back and rolls the numbers again. */
  restart(): void { this.bigOpen = true; this.miniOpen = true; this.unwrapped = false; this.bigTick++; this.miniTick++; }
}
