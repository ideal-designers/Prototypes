import { Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BreadcrumbItem, DS_COMPONENTS, HeaderAction, SidebarNavItem, TabItem, ToastService } from '../../shared/ds';
import { TrackerService } from '../../services/tracker.service';
import { ProtoGroup, VdrProtoSwitcherComponent } from '../_shared/proto-switcher.component';
import { RollNumberComponent } from './ap-roll-number.component';
import { SnowComponent } from './ap-snow.component';
import { AchievementsComponent } from './ap-achievements.component';

type Page = 'projects' | 'documents' | 'achievements';
type Theme = 'holiday' | 'rewards';
interface DocRow { index: number; name: string; kind: 'folder' | 'pdf' | 'doc'; comments: number; labels: number; pages: number | null; added: string; selected?: boolean }

/**
 * Advisory rewards banners — Figma "Advisory programs" › Dashboard + Promotion (2988:46204)
 *
 *  · All projects: large banner (168px) with a counter roll-up on first visit and on hover,
 *    plus a shine sweeping over "Explore rewards" until the button is hovered.
 *  · Documents: compact banner in the header (341×40) that expands on hover (377×142)
 *    in 300ms with a small bounce at the end; its counter rolls on entry and on hover too.
 *  · Holiday edition (both banners): no garland (keeps the banner as low as the rewards one), a glossy 3D gift (rendered in Blender —
 *    scripts/blender/holiday-gift) that shakes now and then, asking to be opened.
 *    Snow falls, piles up along the bottom edge and can be pushed / kicked with the mouse (ap-snow).
 */
@Component({
  selector: 'fvdr-advisory-banners',
  standalone: true,
  imports: [CommonModule, FormsModule, ...DS_COMPONENTS, VdrProtoSwitcherComponent, RollNumberComponent, SnowComponent, AchievementsComponent],
  template: `
    <div class="app" [class.dark-theme]="dark">
      <fvdr-sidebar-nav *ngIf="page === 'projects'" variant="ca" accountName="Account" accountMark="TN" [items]="caNav" [collapsed]="true"></fvdr-sidebar-nav>
      <fvdr-sidebar-nav *ngIf="page === 'achievements'" variant="ca" accountName="My account" accountMark="JD" [items]="suiteNav" [collapsed]="true"></fvdr-sidebar-nav>
      <fvdr-sidebar-nav *ngIf="page === 'documents'" variant="vdr" accountName="Project Cerato" accountMark="PA" [items]="vdrNav" [collapsed]="true"></fvdr-sidebar-nav>

      <div class="main">
        <fvdr-header [breadcrumbs]="page === 'projects' ? crumbsProjects : page === 'documents' ? crumbsDocs : crumbsSuite" [actions]="headerActions" userName="TN" (actionClick)="onHeaderAction($event)"></fvdr-header>

        <!-- ───────── Page 3 · Advisory suite › Achievements (where the gift modal lands) ───────── -->
        <div class="content" *ngIf="page === 'achievements'">
          <ap-achievements [balance]="balance" [unwrapped]="unwrapped && !modal" [amount]="amount" [daysLeft]="daysLeft" (unwrap)="unwrap()"></ap-achievements>
        </div>

        <!-- ───────── Page 1 · All projects ───────── -->
        <div class="content" *ngIf="page === 'projects'">
          <section class="xmas" *ngIf="bigOpen && theme === 'holiday'" aria-label="Holiday gift">
            <ap-snow></ap-snow>

            <ng-container *ngTemplateOutlet="giftTpl"></ng-container>

            <div class="xmas__body" *ngIf="!unwrapped">
              <h2 class="xmas__title">Santa finished due diligence. Your team made the nice list.</h2>
              <p class="xmas__text">A mystery gift just landed in your data room. Terms undisclosed. First to unwrap it gets the bragging rights. Exclusivity ends 10&nbsp;January.</p>
              <button type="button" class="cta" (click)="unwrap()"><span class="cta__label"><fvdr-icon name="gift"></fvdr-icon>Unwrap it</span></button>
            </div>
            <!-- after the gift is unwrapped the banner turns into the "deal closed" reminder (Year-end closing gift prototype, state "pending"); the box on the banner stays closed and still -->
            <div class="xmas__body xmas__body--done" *ngIf="unwrapped">
              <h2 class="xmas__title">Deal closed: {{ amount }} points for your team</h2>
              <p class="xmas__text">Unwrapped by you. Plot twist: redeem rewards by 10&nbsp;Jan, get 20% back (max 1,000).</p>
              <span class="xmas__due"><fvdr-icon name="clock"></fvdr-icon>{{ daysLeft }} days left to redeem</span>
              <button type="button" class="cta" (click)="treatTeam()"><span class="cta__label">Treat your team<fvdr-icon name="arrow-right"></fvdr-icon></span></button>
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
          <aside class="mini mini--xmas" *ngIf="miniOpen && theme === 'holiday'" aria-label="Holiday gift">
            <ap-snow [count]="26" [pile]="false"></ap-snow>
            <div class="mini__head">
              <span class="mini__gift" [class.mini__gift--box]="!(unwrapped && !modal)"><ng-container *ngTemplateOutlet="giftTpl; context: { gold: true }"></ng-container></span>
              <span class="mini__title">{{ unwrapped ? 'Deal closed: ' + amount + ' points' : 'Santa finished due diligence' }}</span>
              <button type="button" class="x x--mini" aria-label="Close" (click)="miniOpen = false"><fvdr-icon name="close-banner"></fvdr-icon></button>
            </div>
            <div class="mini__more">
              <div class="mini__more-in">
                <p *ngIf="!unwrapped">Your team made the nice list. A mystery gift just landed in your data room — first to unwrap it wins.</p>
                <p *ngIf="unwrapped">Unwrapped by you. Redeem rewards by 10&nbsp;Jan, get 20% back (max 1,000) · {{ daysLeft }} days left.</p>
                <button type="button" class="cta cta--s" *ngIf="!unwrapped" (click)="unwrap()"><span class="cta__label"><fvdr-icon name="gift"></fvdr-icon>Unwrap it</span></button>
                <button type="button" class="cta cta--s" *ngIf="unwrapped" (click)="treatTeam()"><span class="cta__label">Treat your team<fvdr-icon name="arrow-right"></fvdr-icon></span></button>
              </div>
            </div>
          </aside>

          <aside class="mini" *ngIf="miniOpen && theme === 'rewards'" (mouseenter)="miniTick = miniTick + 1" aria-label="Rewards">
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

      <ng-template #giftTpl let-gold="gold">
        <!-- on the banners the box only asks to be opened; the unwrapping itself happens in the gift modal.
             Once the modal is closed the box makes way for the candy-cane check (Blender render) -->
        <ng-container *ngIf="!(unwrapped && !modal); else candyCheck">
        <button type="button" class="gift" [class.gift--still]="unwrapped" [attr.aria-label]="unwrapped ? 'Gift unwrapped' : 'Unwrap the gift'"
                [fvdrTooltip]="unwrapped ? 'Already unwrapped' : 'Unwrap the gift'" tooltipPosition="right" (click)="unwrap()">
          <span class="gift__shake">
            <img class="gift__body" [src]="'assets/advisory/holiday/gift-' + (gold ? 'gold-' : '') + 'body.png'" alt="" />
            <img class="gift__lid" [src]="'assets/advisory/holiday/gift-' + (gold ? 'gold-' : '') + 'lid.png'" alt="" />
          </span>
        </button>
        </ng-container>
      </ng-template>

      <ng-template #candyCheck>
        <span class="gift gift--check" aria-hidden="true"><img class="gift__check" src="assets/advisory/holiday/candy-check.png" alt="" /></span>
      </ng-template>

      <!-- ───────── Gift modal — system Pop-up (Figma 5298:54995): visual · chips · title · text · note.
           "Running final due diligence…" (box shakes) → reveal (lid off, light, points card rises). Closing lands on Achievements. ───────── -->
      <div class="gm" *ngIf="modal" (click)="closeModal()">
        <div class="gm__box" role="dialog" aria-modal="true" aria-labelledby="gm-title" (click)="$event.stopPropagation()">
          <button type="button" class="gm__x" aria-label="Close" fvdrTooltip="Close" tooltipPosition="left" (click)="closeModal()"><fvdr-icon name="close"></fvdr-icon></button>
          <div class="gm__main">
            <div class="gm__visual">
              <div class="gm__giftbox">
                <span class="gift gift--stage" [class.gift--eager]="modal === 'unwrap'" [class.gift--open]="modal === 'reveal'" aria-hidden="true">
                  <span class="gift__burst"><i *ngFor="let k of sparks" [style.--k]="k"></i></span>
                  <span class="gift__shake">
                    <img class="gift__body" src="assets/advisory/holiday/gift-body.png" alt="" />
                    <img class="gift__open" src="assets/advisory/holiday/gift-open.png" alt="" />
                    <span class="gift__glow"></span>
                    <img class="gift__lid" src="assets/advisory/holiday/gift-lid.png" alt="" />
                  </span>
                </span>
                <!-- the reward medallion (Figma 10821:68511): springs up out of the open box, grows and covers it -->
                <span class="gm__card" *ngIf="modal === 'reveal'" aria-hidden="true">
                  <img class="gm__holly" src="assets/advisory/holiday/holly.svg" alt="" />
                  <i class="gm__twinkle" *ngFor="let t of twinkles" [style.--tx]="t.x" [style.--ty]="t.y" [style.--td]="t.d" [style.--ts]="t.s"></i>
                  <b>Santa's sealed bid</b>
                  <ap-roll-number [value]="amount" [firstDuration]="900"></ap-roll-number>
                  <small>Ideals points</small>
                </span>
              </div>
            </div>

            <div class="gm__chips">
              <span class="gchip gchip--pts"><img src="assets/advisory/achievements/points-coin.svg" alt="" />+{{ amount }}</span>
              <span class="gchip"><fvdr-icon name="calendar"></fvdr-icon>{{ today }}</span>
              <span class="gchip"><fvdr-icon name="check" class="gchip__ok"></fvdr-icon>First in your team</span>
            </div>

            <div class="gm__text">
              <h2 id="gm-title">Deal closed: +{{ amount }} points</h2>
              <p>Wired straight to your team balance, now {{ balance }} points. Your teammates will know who to thank.</p>
            </div>
          </div>

          <!-- Figma 10821:68492: left column = "finished" check on the title line, the points coin on the description line -->
          <div class="gm__note">
            <span class="gm__note-side">
              <span class="gm__note-ic"><fvdr-icon name="finished"></fvdr-icon></span>
              <img src="assets/advisory/achievements/points-coin.svg" alt="" />
            </span>
            <div class="gm__note-txt">
              <strong>Plot twist: Santa's price adjustment</strong>
              <span>Redeem rewards by 10 Jan, get 20% of the points back (max&nbsp;1,000) · {{ daysLeft }}&nbsp;days left</span>
            </div>
          </div>

          <!-- the two actions of the Year-end closing gift prototype; DS modal order: secondary, then primary, right-aligned -->
          <div class="gm__actions">
            <fvdr-btn label="Back to the pipeline" variant="secondary" (clicked)="closeModal()"></fvdr-btn>
            <fvdr-btn label="Treat your team" variant="primary" (clicked)="treatTeam()"></fvdr-btn>
          </div>
        </div>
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
    .app { --ap-ink: var(--color-stone-0); }
    .app.dark-theme { --ap-ink: var(--color-stone-1000); }
    .app { display: flex; height: 100%; background: var(--color-bg-page); color: var(--color-text-primary); font-family: var(--font-family); font-size: var(--font-size-base); }
    .main { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: auto; }
    .grow { flex: 1; }
    .content { display: flex; flex-direction: column; gap: var(--space-6); padding: var(--space-6); }

    /* ── Large banner ── */
    .big { position: relative; flex: 0 0 168px; height: 168px; border-radius: var(--radius-md); overflow: hidden; color: var(--ap-ink);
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
      padding: 0; border: 0; background: transparent; color: var(--ap-ink); font-size: var(--font-size-2xl); cursor: pointer; }

    /* CTA: DS primary look */
    .cta { position: relative; display: inline-flex; height: 40px; padding: 0 var(--space-4); border: 0; border-radius: var(--radius-sm);
      background: var(--color-primary-500); color: var(--ap-ink); font: inherit; font-size: 15px; cursor: pointer; overflow: hidden; transition: background 0.15s; }
    .cta:hover { background: var(--color-primary-600); }
    .cta:active { background: var(--color-primary-700); }
    .cta__label { position: relative; z-index: 1; display: inline-flex; align-items: center; gap: var(--space-2); }


    /* ── Holiday edition ──
       Festive bulb colours have no semantic tokens; they are mixed from the DS primitives (lit = brighter, unlit = smoked). */
    .xmas, .mini--xmas { --xm-red: var(--primitive-red-500); --xm-gold: var(--primitive-yellow-500);
      --xm-green: color-mix(in srgb, var(--color-primary-500) 70%, white); }
    .xmas { position: relative; flex: 0 0 168px; height: 168px; border-radius: var(--radius-md); overflow: hidden; color: var(--ap-ink);
      background: radial-gradient(120% 140% at 8% 100%, color-mix(in srgb, var(--primitive-green-800) 85%, black) 0%, transparent 60%),
                  linear-gradient(187.6deg, var(--ap-from) -20.3%, var(--ap-to) 93.2%); }

    .gift { position: absolute; left: var(--space-5); top: calc(50% - 75px); width: 186px; height: 150px; padding: 0; border: 0; background: none; cursor: pointer; z-index: 1; }
    .gift img { position: absolute; left: 0; top: 0; width: 186px; height: auto; pointer-events: none; user-select: none; }
    .gift__shake { position: absolute; inset: 0; transform-origin: 44% 80%; animation: xm-shake 4.8s ease-in-out infinite 1.2s; }
    .gift__lid { transform-origin: 44% 30%; animation: xm-lid 4.8s ease-in-out infinite 1.2s; }
    .gift:hover .gift__shake, .gift:focus-visible .gift__shake { animation-duration: 1.6s; animation-delay: 0s; }
    .gift:hover .gift__lid, .gift:focus-visible .gift__lid { animation-duration: 1.6s; animation-delay: 0s; }
    /* banner after unwrapping: the box stays closed and stops asking */
    .gift--still { cursor: default; }
    /* deal closed: a big candy-cane check pops in where the box stood */
    .gift--check { cursor: default; pointer-events: none; }
    /* closed box on the large banner: Figma 10817:58363 — render at 13 / 21 inside the 168 banner (its foot dips under the bottom edge) */
    .xmas > .gift:not(.gift--check) { left: 13px; top: 21px; }
    .gift img.gift__check { left: 50%; top: 50%; width: 109px; transform: translate(-50%, -50%);
      filter: drop-shadow(0 10px 14px color-mix(in srgb, black 35%, transparent)); animation: xm-check-in 700ms cubic-bezier(.2, .9, .3, 1.35) both; }
    @keyframes xm-check-in { from { opacity: 0; transform: translate(-50%, -40%) scale(.4) rotate(-14deg); } }
    @media (prefers-reduced-motion: reduce) { .gift img.gift__check { animation: none; } }
    .gift--still .gift__shake, .gift--still .gift__lid { animation: none !important; }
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
    .gift--open .gift__shake { animation: none; }
    .gift--open .gift__lid { animation: xm-lid-off 700ms cubic-bezier(.2, .8, .3, 1) forwards; }
    /* open box (separate Blender render: hollow body lit from inside) fades in under the departing lid */
    .gift__open { opacity: 0; transition: opacity 260ms ease-out 80ms; }
    .gift--open .gift__open { opacity: 1; }
    .gift--open .gift__body { opacity: 0; transition: opacity 260ms ease-out 80ms; }
    /* warm light pouring out of the opening: a soft halo plus faint rays, breathing slowly */
    .gift__glow { position: absolute; left: 89px; top: 44px; width: 0; height: 0; opacity: 0; pointer-events: none; mix-blend-mode: screen; }
    .gift__glow::before, .gift__glow::after { content: ''; position: absolute; border-radius: 50%; }
    .gift__glow::before { left: -80px; top: -62px; width: 160px; height: 110px;
      background: radial-gradient(closest-side, color-mix(in srgb, var(--xm-gold) 90%, white) 0%, color-mix(in srgb, var(--xm-gold) 55%, transparent) 38%, transparent 100%); }
    .gift__glow::after { left: -70px; top: -120px; width: 140px; height: 150px;
      background: repeating-conic-gradient(from -50deg at 50% 100%, color-mix(in srgb, var(--xm-gold) 45%, transparent) 0deg 5deg, transparent 5deg 16deg);
      -webkit-mask: radial-gradient(70% 100% at 50% 100%, black 15%, transparent 75%); mask: radial-gradient(70% 100% at 50% 100%, black 15%, transparent 75%);
      clip-path: polygon(0 0, 100% 0, 62% 100%, 38% 100%); }
    .gift--open .gift__glow { animation: xm-glow-in 600ms ease-out 200ms forwards, xm-pulse 2.4s ease-in-out 800ms infinite; }
    @keyframes xm-glow-in { from { opacity: 0; transform: scale(.4); } to { opacity: .9; transform: scale(1); } }
    @keyframes xm-pulse { 0%, 100% { opacity: .9; transform: scale(1); } 50% { opacity: .55; transform: scale(.9); } }
    @keyframes xm-lid-off { to { transform: translate(-18px, -70px) rotate(-24deg); opacity: 0; } }
    .gift__burst { position: absolute; left: 82px; top: 52px; width: 0; height: 0; }
    .gift__burst::before { content: ''; position: absolute; left: -90px; top: -90px; width: 180px; height: 180px; border-radius: 50%; opacity: 0; transform: scale(.2);
      background: radial-gradient(circle, color-mix(in srgb, var(--xm-gold) 85%, white) 0%, color-mix(in srgb, var(--xm-gold) 40%, transparent) 30%, transparent 68%); }
    .gift__burst i { position: absolute; left: -3px; top: -3px; width: 6px; height: 6px; border-radius: 50%; opacity: 0;
      background: var(--xm-gold); box-shadow: 0 0 8px var(--xm-gold); transform: rotate(calc(var(--k) * 45deg)); }
    .gift--open .gift__burst::before { animation: xm-burst 1.4s ease-out forwards; }
    .gift--open .gift__burst i { animation: xm-spark 1s cubic-bezier(.2, .8, .3, 1) forwards 120ms; }
    @keyframes xm-burst { 30% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.2); } }
    @keyframes xm-spark { 0% { opacity: 1; transform: rotate(calc(var(--k) * 45deg)) translateX(0); } 100% { opacity: 0; transform: rotate(calc(var(--k) * 45deg)) translateX(64px) scale(.4); } }

    .xmas__body { position: absolute; left: 228px; top: 0; bottom: 0; right: 88px; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; z-index: 1; }
    .xmas__title { margin: 0; font-size: var(--font-size-2xl); line-height: 28px; font-weight: var(--font-weight-semi); }
    .xmas__text { margin: var(--space-2) 0 var(--space-4); line-height: 20px; color: color-mix(in srgb, var(--ap-ink) 88%, transparent); }
    .xmas__body--done .xmas__text { margin-bottom: var(--space-2); }
    .xmas__due { display: inline-flex; align-items: center; gap: var(--space-2); margin-bottom: var(--space-3); font-size: var(--text-caption1-size); font-weight: var(--font-weight-semi); color: color-mix(in srgb, var(--xm-green) 80%, var(--ap-ink)); }
    .x--xmas { z-index: 1; }
    @media (prefers-reduced-motion: reduce) {
      .gift__shake, .gift__lid { animation: none !important; }
      .gift--open .gift__glow { animation: none; opacity: .8; }
      .gift--eager .gift__shake, .gift--eager .gift__lid, .gm__card, .gm__box, .gm__holly { animation: none !important; }
      .gm__twinkle { animation: none !important; opacity: .8; }
    }

    /* ── Gift modal = system Pop-up (Figma 5298:54995): 504 wide, padding 64/24/32/24, gap 32, 1px frame, radius 8 ── */
    .gm { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: var(--space-4);
      background: var(--color-overlay-light); animation: gm-fade 150ms ease; }
    @keyframes gm-fade { from { opacity: 0; } }
    .gm__box { position: relative; display: flex; flex-direction: column; gap: var(--space-8); width: 504px; max-width: 100%; box-sizing: border-box;
      padding: 64px var(--space-6) var(--space-8); border: 1px solid var(--color-border); border-radius: var(--radius-md);
      background: var(--color-stone-0); box-shadow: var(--shadow-modal); color: var(--color-text-primary); animation: gm-pop 300ms ease-out;
      --xm-red: var(--primitive-red-500); --xm-gold: var(--primitive-yellow-500); }
    @keyframes gm-pop { from { opacity: 0; transform: scale(.96); } }
    .gm__x { position: absolute; top: var(--space-6); right: var(--space-6); display: grid; place-items: center; width: var(--space-4); height: var(--space-4);
      padding: 0; border: 0; background: none; color: var(--color-text-secondary); font-size: var(--font-size-lg); cursor: pointer; }
    .gm__x:hover { color: var(--color-text-primary); }
    .gm__main { display: flex; flex-direction: column; align-items: center; gap: var(--space-6); width: 357px; max-width: 100%; align-self: center; text-align: center; }
    /* visual: the 186×150 box sits on the bottom; the rising card needs ~40px of headroom above it */
    .gm__visual { position: relative; width: 186px; height: 190px; }
    .gm__giftbox { position: absolute; left: 0; bottom: 0; width: 186px; height: 150px; }
    .gift--stage { left: 0; top: 0; pointer-events: none; }
    /* "Running final due diligence…": the box can't sit still */
    .gift--eager .gift__shake { animation: xm-eager 420ms ease-in-out infinite; }
    .gift--eager .gift__lid { animation: xm-eager-lid 420ms ease-in-out infinite; }
    @keyframes xm-eager { 0%, 100% { transform: none; } 25% { transform: translateY(-3px) rotate(-4deg); } 75% { transform: translateY(-1px) rotate(4deg); } }
    @keyframes xm-eager-lid { 0%, 100% { transform: none; } 25% { transform: translateY(-5px) rotate(2deg); } 50% { transform: translateY(-1px); } 75% { transform: translateY(-6px) rotate(-2deg); } }
    /* slot = everything above the rim (y 44 of the render); the opening is centred at x 89 */
    /* reward medallion (Figma 10821:68511) as a Christmas bauble: glossy red ball, bright gold rim, dashed gold inner ring,
       a holly sprig on top and gold sparkles twinkling around it. Springs up out of the open box and covers it. */
    .gm__card { position: absolute; z-index: 2; left: 50%; top: -29px; /* 11px from the top of the 190 visual; the box sits in its bottom 150 */ width: 179px; height: 179px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0;
      box-sizing: border-box; border-radius: 50%; border: var(--space-1) solid transparent; color: var(--gm-medal-ink);
      background:
        radial-gradient(60% 45% at 32% 22%, color-mix(in srgb, white 55%, transparent) 0%, transparent 70%) padding-box,
        radial-gradient(90% 90% at 50% 40%, var(--gm-red-hi) 0%, var(--gm-red) 48%, var(--gm-red-lo) 100%) padding-box,
        conic-gradient(from 200deg, var(--gm-gold-hi), var(--gm-gold), var(--gm-gold-lo), var(--gm-gold-hi), var(--gm-gold), var(--gm-gold-lo), var(--gm-gold-hi)) border-box;
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--gm-gold-hi) 35%, transparent), 0 10px 28px color-mix(in srgb, var(--gm-red-lo) 55%, transparent),
                  0 0 40px color-mix(in srgb, var(--gm-gold-hi) 45%, transparent), inset 0 -14px 24px color-mix(in srgb, black 25%, transparent);
      transform: translateX(-50%); transform-origin: 50% 70%;
      animation: gm-medal-up 950ms cubic-bezier(.2, .9, .3, 1.25) 260ms both, gm-card-clear 700ms ease-out 260ms both; }
    .gm__card::before { content: ''; position: absolute; inset: 6px; border-radius: 50%; pointer-events: none;
      border: 2px dashed color-mix(in srgb, var(--gm-gold-hi) 70%, transparent); }
    .gm__holly { position: absolute; left: 50%; top: -34px; width: 96px; transform: translateX(-50%) rotate(-4deg); pointer-events: none;
      animation: gm-holly 1.1s cubic-bezier(.2, .9, .3, 1.4) 900ms both; }
    @keyframes gm-holly { from { opacity: 0; transform: translateX(-50%) translateY(14px) scale(.4) rotate(-30deg); } }
    .gm__twinkle { position: absolute; left: var(--tx); top: var(--ty); width: var(--ts); height: var(--ts); pointer-events: none;
      background: var(--gm-gold-hi); clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);
      filter: drop-shadow(0 0 4px var(--gm-gold-hi)); animation: gm-twinkle 1.8s ease-in-out var(--td) infinite both; }
    @keyframes gm-twinkle { 0%, 100% { opacity: 0; transform: scale(.3) rotate(0); } 50% { opacity: 1; transform: scale(1) rotate(45deg); } }
    .gm { --gm-red-hi: color-mix(in srgb, var(--primitive-red-400) 80%, white); --gm-red: var(--primitive-red-600);
      --gm-red-lo: color-mix(in srgb, var(--primitive-red-600) 45%, black);
      --gm-gold-hi: var(--primitive-yellow-300); --gm-gold: var(--primitive-yellow-900); --gm-gold-lo: var(--primitive-yellow-800);
      --gm-medal-ink: white; }
    /* rises out of the opening small, then swells to full size over the box */
    @keyframes gm-medal-up { 0% { transform: translate(-50%, 70px) scale(.28); } 55% { transform: translate(-50%, -6px) scale(1.04); } 100% { transform: translate(-50%, 0) scale(1); } }
    @keyframes gm-card-clear { 0%, 30% { filter: blur(4px); opacity: .4; } }
    .gm__card b, .gm__card small { position: relative; font-size: var(--text-caption2-size); line-height: var(--text-caption2-lh); text-transform: uppercase; font-weight: var(--font-weight-semi); white-space: nowrap; }
    .gm__card b { color: var(--gm-gold-hi); }
    .gm__card small { opacity: .9; }
    .gm__card ap-roll-number { position: relative; /* filter, not text-shadow: the roll clips its digits, a shadow would show the clip box */
      filter: drop-shadow(0 2px 0 color-mix(in srgb, var(--gm-red-lo) 80%, transparent)) drop-shadow(0 0 10px color-mix(in srgb, var(--gm-gold-hi) 60%, transparent)); --roll-h: 64px; font-size: calc(2 * var(--space-6)); font-weight: var(--font-weight-bold); }
    .gm__actions { display: flex; justify-content: flex-end; gap: var(--space-2); margin-top: calc(-1 * var(--space-2)); }

    .gm__chips { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-2); animation: gm-fade 250ms ease-out; }
    .gchip { display: inline-flex; align-items: center; gap: var(--space-2); height: var(--space-6); padding: 0 var(--space-2); border-radius: var(--space-6);
      background: var(--color-stone-300); color: var(--color-text-secondary); font-size: var(--font-size-xs); line-height: var(--space-4); font-weight: var(--font-weight-semi); white-space: nowrap; }
    .gchip fvdr-icon { font-size: var(--font-size-lg); }
    .gchip img { width: 16px; height: 16px; }
    .gchip--pts { background: var(--chip-bg-teal); color: var(--badge-fg-teal); }
    .gchip__ok { color: var(--color-primary-500); }
    .gm__text { display: flex; flex-direction: column; gap: var(--space-2); }
    .gm__text h2 { margin: 0; font-size: var(--font-size-xl); line-height: var(--space-6); font-weight: var(--font-weight-semi); }
    .gm__text p { margin: 0; font-size: var(--font-size-lg); line-height: var(--space-6); color: var(--color-text-secondary); }
    .gm__note { display: flex; align-items: flex-start; gap: var(--space-3); padding: var(--space-4); border-radius: var(--radius-md); background: var(--chip-bg-teal); animation: gm-fade 250ms ease-out; }
    .gm__note-side { display: flex; flex-direction: column; align-items: center; flex: none; width: var(--space-5); }
    .gm__note-ic { display: grid; place-items: center; width: var(--space-5); height: var(--space-5); color: var(--badge-fg-teal); font-size: var(--font-size-lg); }
    .gm__note-txt { display: flex; flex-direction: column; gap: var(--space-2); flex: 1; }
    .gm__note-txt strong { font-weight: var(--font-weight-semi); line-height: var(--space-5); }
    .gm__note-txt span { line-height: var(--space-5); }
    .gm__note img { width: 16px; height: 16px; margin-top: 10px; }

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
      border-radius: var(--radius-sm); color: var(--ap-ink); background: var(--ap-to);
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

    /* ── Compact holiday banner: same box & spring as the rewards one; light snow and a tiny gold gift (reads better than green at this size) ── */
    .mini--xmas .mini__head { padding-left: var(--space-2); }
    .mini--xmas .mini__more-in { padding-top: var(--space-1); transform: translateY(-124px); }
    .mini--xmas .mini__more p { width: auto; margin-right: var(--space-2); }
    /* taller than the rewards one (142): 3 lines of text + button, then the usual 16px bottom padding */
    .mini--xmas:hover, .mini--xmas:focus-within { height: 164px; }
    .mini--xmas::before { height: 180px; }
    .mini--xmas:hover .mini__more-in, .mini--xmas:focus-within .mini__more-in { transform: none; }
    /* the big gift (186×150) scaled down to ~46px */
    .mini__gift { position: relative; flex: 0 0 46px; height: 40px; }
    .mini__gift .gift { left: 0; top: 2px; transform: scale(.25); transform-origin: 0 0; }
    /* closed gold box (Figma 10817:59592): 37.5 wide at 7 / 7 in the 40px head, title at x 48 */
    .mini__gift--box { flex-basis: 32px; }
    .mini__gift--box .gift { left: -1px; top: 7px; transform: scale(.2016); }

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

  theme: Theme = 'holiday';
  unwrapped = false;
  modal: 'unwrap' | 'reveal' | null = null;
  dark = false;
  amount = 0;
  /** Team balance before the gift — 700, as on the Figma Achievements screen. */
  private readonly basePoints = 700;
  private revealTimer?: ReturnType<typeof setTimeout>;
  readonly sparks = [0, 1, 2, 3, 4, 5, 6, 7];
  /** gold sparkles around the bauble medallion: position (relative to the 179 circle), delay, size */
  readonly twinkles = [
    { x: '-18px', y: '30px', d: '1.1s', s: '14px' }, { x: '176px', y: '48px', d: '1.5s', s: '18px' },
    { x: '-6px', y: '128px', d: '2s', s: '10px' }, { x: '166px', y: '140px', d: '1.3s', s: '12px' },
    { x: '150px', y: '-6px', d: '2.4s', s: '10px' }, { x: '8px', y: '-2px', d: '1.8s', s: '9px' },
  ];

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
  readonly crumbsSuite: BreadcrumbItem[] = [{ id: 'suite', label: 'Advisory suite' }, { id: 'achievements', label: 'Achievements' }];
  readonly suiteNav: SidebarNavItem[] = [
    { id: 'accounts', label: 'Corporate accounts', icon: 'nav-overview', iconActive: 'nav-overview-active' },
    { id: 'projects', label: 'All projects', icon: 'nav-projects', iconActive: 'nav-projects-active' },
    { id: 'suite', label: 'Advisory suite', icon: 'trophy', iconActive: 'trophy', active: true },
    { id: 'settings', label: 'Security settings', icon: 'nav-settings', iconActive: 'nav-settings-active' },
  ];
  get headerActions(): HeaderAction[] { return [{ id: 'theme', icon: this.dark ? 'theme-light' : 'theme-dark', label: this.dark ? 'Light mode' : 'Dark mode' }, { id: 'help', icon: 'help', label: 'Help' }]; }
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
      { id: 'page', label: 'Page', value: this.page, options: [{ id: 'projects', label: 'All projects · large banner' }, { id: 'documents', label: 'Documents · compact banner' }, { id: 'achievements', label: 'Advisory suite · achievements' }] },
      { id: 'theme', label: 'Theme', value: this.theme, options: [{ id: 'holiday', label: 'Holiday edition' }, { id: 'rewards', label: 'Rewards' }] },
      { id: 'mode', label: 'Mode', value: this.dark ? 'dark' : 'light', options: [{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }] },
    ];
  }

  ngOnInit(): void { this.tracker.trackPageView('advisory-banners'); }
  ngOnDestroy(): void { this.tracker.destroyListeners(); clearTimeout(this.revealTimer); }

  onOption(e: { group: string; value: string }): void {
    if (e.group === 'page') this.page = e.value as Page;
    if (e.group === 'theme') this.theme = e.value as Theme;
    if (e.group === 'mode') this.dark = e.value === 'dark';
  }

  /** Banner CTA / gift: the modal opens at once with its full content; the whole unwrapping plays inside it
   *  (the box shakes 1.15s → lid off, light, the glass points card rises). The box never opens on the banner. */
  unwrap(): void {
    if (this.unwrapped || this.modal) return;
    this.amount = this.pickAmount();
    this.unwrapped = true;
    this.modal = 'unwrap';
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.revealTimer = setTimeout(() => { this.modal = 'reveal'; }, reduce ? 0 : 1150);
  }

  /** "Back to the pipeline", ✕, Esc, overlay: close and stay where you are. */
  closeModal(): void {
    clearTimeout(this.revealTimer);
    this.modal = null;
  }

  /** "Treat your team": go to Advisory suite › Achievements. */
  treatTeam(): void {
    this.closeModal();
    this.page = 'achievements';
    document.querySelector('.main')?.scrollTo({ top: 0 });
  }

  onHeaderAction(id: string): void { if (id === 'theme') this.dark = !this.dark; }

  get today(): string { return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }

  @HostListener('document:keydown.escape') onEsc(): void { this.closeModal(); }

  /** Same odds as the Year-end closing gift prototype: 100 (50%), 200 (30%), 300 (15%), 400 (5%). */
  private pickAmount(): number {
    const r = Math.random();
    return r < 0.5 ? 100 : r < 0.8 ? 200 : r < 0.95 ? 300 : 400;
  }

  get balance(): string { return (this.basePoints + this.amount).toLocaleString('en-US'); }
  get daysLeft(): number { return Math.max(0, Math.ceil((new Date('2027-01-10T23:59:59').getTime() - Date.now()) / 86400000)); }

  /** Brings the closed banners back and rolls the numbers again. */
  restart(): void {
    clearTimeout(this.revealTimer);
    this.modal = null; this.page = 'projects'; this.bigOpen = true; this.miniOpen = true; this.unwrapped = false; this.bigTick++; this.miniTick++;
  }
}
