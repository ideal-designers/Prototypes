import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DS_COMPONENTS, TabItem } from '../../shared/ds';
import { BadgeComponent, BadgeShape } from './ap-badge.component';
import { SnowComponent } from './ap-snow.component';

interface Ach { title: string; text: string; pts: number }
interface Category { name: string; shape: BadgeShape; accent: string; items: Ach[] }

const KEEP_GOING = 'Keep going – there’s more to unlock';

/**
 * Advisory suite › Achievements — Figma "Advisory programs" › Badges / No badges (5298:48452).
 * The gift modal lands here after the unwrapping. The third hero card ("More to unlock") is dressed as the holiday banner:
 * light snow and the Blender gift asking to be opened, sitting in the bottom-right corner (Figma 10821:68670).
 * Two states, as on the banners: waiting (the gift shakes; a click opens the gift modal) and unwrapped
 * ("Deal closed", the candy-cane check pops in where the box stood).
 */
@Component({
  selector: 'ap-achievements',
  standalone: true,
  imports: [CommonModule, ...DS_COMPONENTS, BadgeComponent, SnowComponent],
  template: `
    <section class="hero" aria-label="Advisory suite summary">
      <div class="hero__top">
        <h2 class="hero__hello">Hello, John Doe</h2>
        <a class="hero__link" href="#" (click)="$event.preventDefault()"><fvdr-icon name="link"></fvdr-icon>Learn more</a>
      </div>
      <div class="hero__cards">
        <div class="glass">
          <div class="glass__row">
            <div class="glass__col">
              <span class="glass__label">Ideals points</span>
              <span class="pts"><img src="assets/advisory/achievements/points-coin.svg" alt="" />{{ balance }}</span>
              <span class="glass__text">Put your team's points toward exclusive rewards</span>
            </div>
            <img class="glass__art" src="assets/advisory/achievements/hero-trophy.svg" alt="" />
          </div>
        </div>

        <div class="glass">
          <div class="glass__head"><span class="glass__label">Achievements</span><span class="gchip"><fvdr-icon name="trending-up"></fvdr-icon>Top 22%</span></div>
          <span class="count">10<small> / 25</small></span>
          <span class="bar"><i style="width: 40%"></i></span>
          <span class="glass__text glass__text--dim">Unlock achievements to earn more points</span>
        </div>

        <!-- holiday edition of "More to unlock": waiting for a click → unwrapped -->
        <div class="glass glass--xmas" [class.glass--done]="unwrapped">
          <ap-snow [count]="22" [pile]="false"></ap-snow>
          <ng-container *ngIf="!unwrapped; else doneTpl">
            <div class="glass__head"><span class="glass__label">More to unlock</span><span class="gchip"><img src="assets/advisory/achievements/points-coin.svg" alt="" />+100</span></div>
            <div class="glass__row">
              <div class="glass__col">
                <span class="glass__big">Happy new year</span>
                <span class="glass__text">1st invite made by existing member</span>
              </div>
            </div>
            <button type="button" class="mgift" aria-label="Unwrap the gift" fvdrTooltip="Unwrap the gift" tooltipPosition="left" (click)="unwrap.emit()">
              <span class="mgift__shake">
                <img class="mgift__body" src="assets/advisory/holiday/gift-body.png" alt="" />
                <img class="mgift__lid" src="assets/advisory/holiday/gift-lid.png" alt="" />
              </span>
            </button>
          </ng-container>
          <ng-template #doneTpl>
            <div class="glass__head"><span class="glass__label">Holiday gift</span><span class="gchip"><img src="assets/advisory/achievements/points-coin.svg" alt="" />+{{ amount }}</span></div>
            <div class="glass__row">
              <div class="glass__col">
                <span class="glass__big">Deal closed</span>
                <span class="glass__text">Redeem by 10&nbsp;Jan, get 20% back · {{ daysLeft }}&nbsp;days left</span>
              </div>
            </div>
            <span class="mcheck" aria-hidden="true"><img src="assets/advisory/holiday/candy-check.png" alt="" /></span>
          </ng-template>
        </div>
      </div>
    </section>

    <fvdr-tabs [tabs]="tabs" [(activeId)]="tab"></fvdr-tabs>

    <section class="cat" *ngFor="let c of categories" [attr.aria-label]="c.name">
      <div class="cat__head">
        <h3>{{ c.name }}</h3>
        <span class="chip"><img src="assets/advisory/achievements/points-coin.svg" alt="" />+600 for completing the category</span>
        <span class="chip"><fvdr-icon name="check" class="chip__ok"></fvdr-icon>Completed by X% of teams</span>
      </div>
      <div class="cat__grid">
        <article class="ach" *ngFor="let a of c.items">
          <ap-badge [shape]="c.shape" [accent]="c.accent"></ap-badge>
          <span class="chip"><img src="assets/advisory/achievements/points-coin.svg" alt="" />+{{ a.pts }}</span>
          <div class="ach__txt"><strong>{{ a.title }}</strong><span>{{ a.text }}</span></div>
        </article>
      </div>
    </section>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; gap: var(--space-6); --xm-red: var(--primitive-red-500); --xm-gold: var(--primitive-yellow-500);
      --xm-green: color-mix(in srgb, var(--color-primary-500) 70%, white); }

    /* ── Hero (Figma gradient #022E34 → #106156, glass cards white 10%) ── */
    .hero { display: flex; flex-direction: column; gap: var(--space-6); padding: var(--space-6); border-radius: var(--radius-md); color: var(--color-stone-0);
      background: linear-gradient(187.6deg, var(--ap-from) -20.3%, var(--ap-to) 93.2%); }
    :host-context(.dark-theme) .hero { color: var(--color-stone-1000); }
    .hero__top { display: flex; align-items: center; justify-content: space-between; }
    .hero__hello { margin: 0; font-size: var(--font-size-2xl); line-height: 28px; font-weight: var(--font-weight-semi); }
    .hero__link { display: inline-flex; align-items: center; gap: var(--space-2); color: var(--color-primary-300); font-size: var(--font-size-md); text-decoration: none; }
    .hero__cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-4); }
    .glass { position: relative; display: flex; flex-direction: column; gap: var(--space-2); min-height: 160px; padding: var(--space-6); box-sizing: border-box; overflow: hidden;
      border-radius: var(--radius-md); background: color-mix(in srgb, white 10%, transparent); }
    .glass__row { display: flex; gap: var(--space-4); align-items: center; }
    .glass__col { display: flex; flex-direction: column; gap: var(--space-2); flex: 1; min-width: 0; }
    .glass__head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
    .glass__label { font-size: var(--font-size-lg); line-height: var(--space-6); font-weight: var(--font-weight-semi); }
    .glass__big { font-size: var(--font-size-4xl); line-height: var(--space-8); font-weight: var(--font-weight-semi); }
    .glass__text { line-height: var(--space-5); }
    .glass__text--dim { opacity: .8; }
    .glass__art { width: 80px; height: 80px; flex: none; }
    .pts { display: inline-flex; align-items: center; gap: var(--space-2); font-size: var(--font-size-4xl); line-height: var(--space-8); font-weight: var(--font-weight-semi); }
    .pts img { width: 16px; height: 16px; }
    .count { font-size: var(--font-size-4xl); line-height: var(--space-8); font-weight: var(--font-weight-semi); }
    .count small { font-size: var(--font-size-lg); font-weight: var(--font-weight-regular, 400); opacity: .8; }
    .bar { display: block; height: 6px; margin: var(--space-1) 0; border-radius: var(--radius-sm); background: color-mix(in srgb, white 16%, transparent); overflow: hidden; }
    .bar i { display: block; height: 100%; border-radius: inherit; background: var(--xm-green); }
    .gchip { display: inline-flex; align-items: center; gap: var(--space-2); height: var(--space-6); padding: 0 var(--space-2); border-radius: var(--space-6);
      background: color-mix(in srgb, white 10%, transparent); font-size: var(--font-size-xs); font-weight: var(--font-weight-semi); white-space: nowrap; }
    .gchip img { width: 16px; height: 16px; }

    /* holiday card: deeper green glow, snow, a shaking gift in the bottom-right corner */
    .glass--xmas { background: radial-gradient(120% 140% at 100% 100%, color-mix(in srgb, var(--primitive-green-800) 70%, black) 0%, transparent 70%),
                                color-mix(in srgb, white 8%, transparent); }
    .glass--xmas > .glass__head, .glass--xmas > .glass__row { position: relative; z-index: 1; }
    .glass--xmas { padding-bottom: var(--space-5); }
    .glass--xmas .glass__col { max-width: 200px; }
    .mgift { position: absolute; z-index: 1; right: 2px; bottom: -1px; width: 112px; height: 91px; padding: 0; border: 0; background: none; cursor: pointer; }
    .mgift:hover .mgift__shake, .mgift:focus-visible .mgift__shake, .mgift:hover .mgift__lid, .mgift:focus-visible .mgift__lid { animation-duration: 1.6s; animation-delay: 0s; }
    .mgift:focus-visible { outline: 2px solid var(--color-stone-0); outline-offset: 2px; border-radius: var(--radius-sm); }
    /* unwrapped: the candy-cane check (same Blender render as the banners) pops in where the box stood */
    .mcheck { position: absolute; z-index: 1; right: var(--space-4); bottom: var(--space-4); width: 76px; pointer-events: none; }
    .mcheck img { display: block; width: 100%; height: auto; filter: drop-shadow(0 6px 10px color-mix(in srgb, black 35%, transparent));
      animation: ach-check-in 700ms cubic-bezier(.2, .9, .3, 1.35) both; }
    @keyframes ach-check-in { from { opacity: 0; transform: translateY(10px) scale(.4) rotate(-14deg); } }
    .mgift img { position: absolute; left: 0; top: 0; width: 112px; height: auto; }
    .mgift__shake { position: absolute; inset: 0; transform-origin: 44% 80%; animation: ach-shake 4.8s ease-in-out infinite 1.2s; }
    .mgift__lid { transform-origin: 44% 30%; animation: ach-lid 4.8s ease-in-out infinite 1.2s; }
    @keyframes ach-shake { 0%, 66%, 100% { transform: none; } 69% { transform: translateY(-2px) rotate(-5deg); } 72% { transform: rotate(4.5deg); }
      75% { transform: translateY(-1px) rotate(-4deg); } 78% { transform: rotate(3deg); } 81% { transform: rotate(-2deg); } 87% { transform: none; } }
    @keyframes ach-lid { 0%, 66%, 100% { transform: none; } 69% { transform: translateY(-2px) rotate(-2deg); } 75% { transform: translateY(-3px) rotate(2deg); } 84% { transform: none; } }
    @media (prefers-reduced-motion: reduce) { .mgift__shake, .mgift__lid, .mcheck img { animation: none; } }

    /* ── Categories ── */
    .cat { display: flex; flex-direction: column; gap: var(--space-4); }
    .cat__head { display: flex; align-items: center; gap: var(--space-2); }
    .cat__head h3 { margin: 0 var(--space-1) 0 0; font-size: var(--font-size-lg); line-height: var(--space-6); font-weight: var(--font-weight-semi); }
    .chip { display: inline-flex; align-items: center; gap: var(--space-2); height: var(--space-6); padding: 0 var(--space-2); border-radius: var(--space-6);
      background: var(--color-stone-200); color: var(--color-text-secondary); font-size: var(--font-size-xs); font-weight: var(--font-weight-semi); white-space: nowrap; }
    .chip img { width: 16px; height: 16px; }
    .chip__ok { color: var(--color-primary-500); }
    .cat__grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--space-4); }
    .ach { display: flex; flex-direction: column; align-items: center; gap: var(--space-4); padding: var(--space-6); border: 1px solid var(--color-border); border-radius: var(--radius-md); text-align: center; }
    .ach ap-badge { margin-bottom: var(--space-2); }
    .ach__txt { display: flex; flex-direction: column; gap: var(--space-2); }
    .ach__txt strong { font-weight: var(--font-weight-semi); line-height: var(--space-5); }
    .ach__txt span { font-size: var(--font-size-xs); line-height: var(--space-4); color: var(--color-text-secondary); }
  `],
})
export class AchievementsComponent {
  @Input() balance = '0';
  /** holiday card state: false = gift waiting for a click, true = unwrapped ("Deal closed") */
  @Input() unwrapped = false;
  @Input() amount = 0;
  @Input() daysLeft = 0;
  /** click on the gift → the parent opens the gift modal */
  @Output() unwrap = new EventEmitter<void>();

  tab = 'achievements';
  readonly tabs: TabItem[] = [
    { id: 'rewards', label: 'Rewards' }, { id: 'achievements', label: 'Achievements' }, { id: 'team', label: 'Team' },
    { id: 'accounts', label: 'Corporate accounts' }, { id: 'history', label: 'Balance history' },
  ];

  readonly categories: Category[] = [
    { name: 'Dealmaker', shape: 'circle', accent: 'var(--color-primary-500)', items: [
      { title: 'Partnership kickstart', text: '1st deal referred', pts: 200 }, { title: 'Round two', text: '2nd deal referred', pts: 200 },
      { title: 'Hat trick', text: '3rd deal referred', pts: 200 }, { title: 'Juggler', text: '2+ deals active at the same time', pts: 200 },
      { title: 'Back-to-back', text: 'Deals referred in consecutive quarters', pts: 200 } ] },
    { name: 'Stronger together', shape: 'shield', accent: 'var(--badge-fg-blue)', items: [
      { title: 'Better together', text: '1st invite made by existing member', pts: 200 }, { title: 'Full bench', text: 'Team reached 5 members', pts: 200 },
      { title: 'Chain reaction', text: 'Invited member sent another invite', pts: 200 } ] },
    { name: 'Make it count', shape: 'square', accent: 'var(--badge-fg-orange)', items: [
      { title: 'Realized gain', text: '1st reward redeemed', pts: 200 }, { title: 'Share the spoils', text: '2+ team members redeemed rewards', pts: 200 },
      { title: 'Recurring returns', text: 'Rewards redeemed in consecutive quarters', pts: 200 }, { title: 'Feedback loop', text: 'Program survey completed', pts: 200 } ] },
    { name: 'Big room energy', shape: 'rect', accent: 'var(--badge-fg-teal)', items: [
      { title: 'Heavy lifter', text: '10+ GB in one project', pts: 200 }, { title: 'Standing room only', text: '50+ counterparty users in one project', pts: 200 },
      { title: 'Round the table', text: '5+ counterparties in one project', pts: 200 }, { title: 'Cross-border', text: 'Counterparties from 5+ countries in one project', pts: 200 },
      { title: 'Stage manager', text: 'Staging hub used for deal preparation', pts: 200 } ] },
    { name: 'Prestige', shape: 'hex', accent: 'var(--badge-fg-purple)', items: [
      { title: 'Dealmaker', text: '5 projects opened', pts: 200 }, { title: 'Rainmaker', text: '10 projects opened', pts: 200 },
      { title: 'The vault', text: '100+ GB stored across all projects', pts: 200 }, { title: 'Trusted partner', text: '24+ months from 1st to next deal', pts: 200 } ] },
    { name: 'Easter eggs', shape: 'egg', accent: 'var(--badge-fg-magenta)', items: [
      { title: 'The marathon', text: KEEP_GOING, pts: 300 }, { title: 'New year, new deal', text: KEEP_GOING, pts: 300 },
      { title: 'Closing the books', text: KEEP_GOING, pts: 300 }, { title: 'Lucky seven', text: KEEP_GOING, pts: 700 } ] },
  ];
}
