import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { createClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import { DESIGNER_STATS, StatsCommit } from '../../designer-stats.generated';
import { PROTO_REGISTRY, DEFAULT_PROTO_MODULE } from '../../proto-registry';
import { DS_COMPONENTS, ToastService } from '../../shared/ds';
import type { SegmentItem } from '../../shared/ds';

const D = DESIGNER_STATS;
/** Designer avatar colours — DS badge palette (solid), assigned by order of first commit */
const DESIGNER_COLORS = [
  'var(--color-primary-500)',
  'var(--badge-fg-blue)',
  'var(--badge-fg-purple)',
  'var(--badge-fg-orange)',
  'var(--badge-fg-magenta)',
  'var(--badge-fg-teal)',
  'var(--badge-fg-indigo)',
  'var(--badge-fg-coffee)',
];
/** author index → colour; earliest contributor gets the first colour, so colours stay stable as people join */
const AUTHOR_COLOR = new Map<number, string>();
for (const c of D.commits) {
  if (!AUTHOR_COLOR.has(c[1])) AUTHOR_COLOR.set(c[1], DESIGNER_COLORS[AUTHOR_COLOR.size % DESIGNER_COLORS.length]);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Conventional-commit type → what kind of work it was */
const WORK_TYPES: Record<string, string> = {
  feat: 'New features',
  fix: 'Fixes',
  style: 'Visual polish',
  refactor: 'Refactoring',
  chore: 'Maintenance',
  docs: 'Documentation',
};

type CompareMetric = 'commits' | 'claude' | 'prototypes' | 'days';

interface MonthBar { key: string; label: string; claude: number; manual: number; }
interface Bar { label: string; value: number; }
interface ProtoRow {
  slug: string; title: string; module: string; figma?: string;
  created?: string; role: 'Author' | 'Contributor'; commits: number; live: boolean;
  author?: { name: string; initials: string; color: string };
}
interface DesignerStats {
  idx: number;
  name: string;
  key: string;
  initials: string;
  color: string;
  commits: number;
  claude: number;
  claudePct: number;
  activeDays: number;
  activeWeeks: number;
  added: number;
  removed: number;
  first?: string;
  last?: string;
  created: string[];
  touched: string[];
  ds: string[];
  dsTouched: number;
  models: Bar[];
  types: Bar[];
  months: MonthBar[];
  protoRows: ProtoRow[];
}

function keyOf(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
function initialsOf(name: string): string {
  return name.split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();
}
/** ISO week key for "active weeks" */
function weekOf(date: string): string {
  const d = new Date(date + 'T00:00:00Z');
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${week}`;
}
function monthRange(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}
function niceMax(v: number): number {
  if (v <= 4) return 4;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  for (const step of [1, 2, 2.5, 5, 10]) if (step * pow >= v) return step * pow;
  return v;
}
function sortedBars(map: Map<string, number>): Bar[] {
  return [...map.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

@Component({
  selector: 'fvdr-stats',
  standalone: true,
  imports: [CommonModule, RouterLink, ...DS_COMPONENTS],
  template: `
    <div class="stats">
      <div class="stats__inner">

        <!-- ── Header ── -->
        <header class="head">
          <div>
            <h1 class="head__title">Statistics</h1>
            <p class="head__meta">
              Contribution evidence for annual reviews · from git history, updated {{ generatedAt | date:'d MMM y' }}
            </p>
          </div>
          <fvdr-segment variant="table" size="md" [items]="periodItems"
                        [activeId]="period()" (activeIdChange)="period.set($event)" />
        </header>

        <!-- ── Team overview ── -->
        <section class="section">
          <h2 class="section__title">Team</h2>
          <div class="team" role="table" aria-label="Designers">
            <div class="team__row team__row--head" role="row">
              <span role="columnheader">Designer</span>
              <span role="columnheader" class="num">Prototypes</span>
              <span role="columnheader" class="num">Commits</span>
              <span role="columnheader" class="num">With Claude</span>
              <span role="columnheader" class="num">Active days</span>
              <span role="columnheader" class="num">DS components</span>
              <span role="columnheader" class="num">Last active</span>
            </div>
            <button *ngFor="let d of team(); trackBy: byIdx" type="button" role="row"
                    class="team__row" [class.team__row--active]="d.idx === selected()?.idx"
                    [attr.aria-pressed]="d.idx === selected()?.idx"
                    (click)="select(d)">
              <span class="team__name" role="cell">
                <fvdr-avatar size="md" [initials]="d.initials" [color]="d.color" textColor="var(--badge-fg-on-bold)" />
                {{ d.name }}
              </span>
              <span role="cell" class="num">{{ d.created.length }}</span>
              <span role="cell" class="num">{{ d.commits }}</span>
              <span role="cell" class="num">{{ d.commits ? d.claudePct + '%' : '—' }}</span>
              <span role="cell" class="num">{{ d.activeDays }}</span>
              <span role="cell" class="num">{{ d.ds.length }}</span>
              <span role="cell" class="num muted">{{ d.last ? (d.last | date:'d MMM y') : '—' }}</span>
            </button>
          </div>
          <p *ngIf="!team().length" class="empty">No designer activity in {{ period() }}.</p>
        </section>

        <!-- ── Month-by-month comparison ── -->
        <section class="section" *ngIf="comparison() as cmp">
          <div class="block__head">
            <h2 class="section__title">Month by month</h2>
            <fvdr-segment variant="table" size="md" [items]="compareItems"
                          [activeId]="compareMetric()" (activeIdChange)="compareMetric.set($any($event))" />
          </div>
          <div class="cmp-scroll">
            <div class="cmp" role="table" [attr.aria-label]="'Month by month: ' + compareLabel()"
                 [style.--cmp-months]="cmp.months.length">
              <div class="cmp__row cmp__row--head" role="row">
                <span role="columnheader">Designer</span>
                <span *ngFor="let m of cmp.months" role="columnheader" class="cmp__month">{{ m }}</span>
                <span role="columnheader" class="num">Total</span>
              </div>
              <div *ngFor="let r of cmp.rows; trackBy: byRow" class="cmp__row" role="row">
                <button type="button" role="rowheader" class="cmp__name"
                        [class.cmp__name--active]="r.d.idx === selected()?.idx" (click)="select(r.d)">
                  <fvdr-avatar size="sm" [initials]="r.d.initials" [color]="r.d.color" textColor="var(--badge-fg-on-bold)" />
                  <span>{{ r.d.name }}</span>
                </button>
                <span *ngFor="let c of r.cells; let i = index" role="cell"
                      class="cmp__cell cmp__cell--l{{ c.level }}"
                      [fvdrTooltip]="r.d.name + ' · ' + cmp.monthsFull[i] + ': ' + c.v + ' ' + compareLabel().toLowerCase()"
                      tooltipPosition="top">{{ c.v || '–' }}</span>
                <span role="cell" class="num cmp__total">{{ r.total }}</span>
              </div>
              <div class="cmp__row cmp__row--team" role="row">
                <span role="rowheader" class="cmp__team-label">Whole team</span>
                <span *ngFor="let v of cmp.team" role="cell" class="cmp__cell cmp__cell--team">{{ v || '–' }}</span>
                <span role="cell" class="num cmp__total">{{ cmp.teamTotal }}</span>
              </div>
            </div>
          </div>
          <div class="scale" aria-hidden="true">
            <span>Less</span><i class="cmp__cell--l1"></i><i class="cmp__cell--l2"></i><i class="cmp__cell--l3"></i><i class="cmp__cell--l4"></i><span>More</span>
          </div>
        </section>

        <!-- ── Designer detail ── -->
        <ng-container *ngIf="selected() as d">
          <section class="section section--detail">
            <div class="detail__head">
              <div class="detail__who">
                <fvdr-avatar size="lg" [initials]="d.initials" [color]="d.color" textColor="var(--badge-fg-on-bold)" />
                <div>
                  <h2 class="detail__name">{{ d.name }}</h2>
                  <p class="head__meta">
                    {{ periodLabel() }}
                    <ng-container *ngIf="d.first"> · {{ d.first | date:'d MMM y' }} – {{ d.last | date:'d MMM y' }}</ng-container>
                  </p>
                </div>
              </div>
              <fvdr-btn label="Copy summary" variant="secondary" iconName="copy" (clicked)="copySummary(d)" />
            </div>

            <!-- KPI tiles -->
            <div class="kpis">
              <div class="kpi">
                <span class="kpi__label">Prototypes created</span>
                <span class="kpi__value">{{ d.created.length }}</span>
                <span class="kpi__sub">contributed to {{ d.touched.length }} in total</span>
              </div>
              <div class="kpi">
                <span class="kpi__label">Commits</span>
                <span class="kpi__value">{{ d.commits }}</span>
                <span class="kpi__sub">{{ d.activeDays }} active days · {{ d.activeWeeks }} active weeks</span>
              </div>
              <div class="kpi">
                <span class="kpi__label">Built with Claude</span>
                <span class="kpi__value">{{ d.claudePct }}%</span>
                <span class="kpi__sub">{{ d.claude }} of {{ d.commits }} commits co-authored</span>
              </div>
              <div class="kpi">
                <span class="kpi__label">Lines changed</span>
                <span class="kpi__value">{{ d.added + d.removed | number }}</span>
                <span class="kpi__sub">+{{ d.added | number }} / −{{ d.removed | number }}</span>
              </div>
              <div class="kpi">
                <span class="kpi__label">DS components created</span>
                <span class="kpi__value">{{ d.ds.length }}</span>
                <span class="kpi__sub">changed {{ d.dsTouched }} in total</span>
              </div>
              <div class="kpi" *ngIf="viewsAvailable()">
                <span class="kpi__label">Prototype views</span>
                <span class="kpi__value">{{ viewsOf(d.created) | number }}</span>
                <span class="kpi__sub">{{ visitorsOf(d.created) | number }} unique visitors · all time</span>
              </div>
            </div>

            <!-- Activity by month -->
            <div class="block">
              <div class="block__head">
                <h3 class="block__title">Activity by month</h3>
                <div class="legend" aria-label="Legend">
                  <span class="legend__item"><i class="swatch swatch--claude"></i>With Claude</span>
                  <span class="legend__item"><i class="swatch swatch--manual"></i>Without Claude</span>
                </div>
              </div>
              <div class="chart" role="img" [attr.aria-label]="chartLabel(d)">
                <div class="chart__axis" aria-hidden="true">
                  <span>{{ chartMax(d) }}</span><span>{{ chartMax(d) / 2 }}</span><span>0</span>
                </div>
                <div class="chart__plot">
                  <div class="chart__grid" aria-hidden="true"><i></i><i></i><i></i></div>
                  <div *ngFor="let m of d.months" class="chart__col"
                       [fvdrTooltip]="m.label + ': ' + (m.claude + m.manual) + ' commits, ' + m.claude + ' with Claude'"
                       tooltipPosition="top">
                    <div class="chart__stack">
                      <i class="chart__seg chart__seg--manual" *ngIf="m.manual"
                         [style.height.%]="m.manual / chartMax(d) * 100"></i>
                      <i class="chart__seg chart__seg--claude" *ngIf="m.claude"
                         [style.height.%]="m.claude / chartMax(d) * 100"></i>
                    </div>
                    <span class="chart__label">{{ m.label.slice(0, 3) }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Models + work types -->
            <div class="split">
              <div class="block">
                <h3 class="block__title">Claude models used</h3>
                <p class="block__hint">Commits co-authored by each model</p>
                <div *ngFor="let b of d.models" class="hbar">
                  <span class="hbar__label">{{ b.label }}</span>
                  <span class="hbar__track"><i [style.width.%]="b.value / d.models[0].value * 100"></i></span>
                  <span class="hbar__value">{{ b.value }}</span>
                </div>
                <p *ngIf="!d.models.length" class="empty">No Claude co-authored commits in this period.</p>
              </div>
              <div class="block">
                <h3 class="block__title">Type of work</h3>
                <p class="block__hint">From commit message prefixes (feat, fix, style…)</p>
                <div *ngFor="let b of d.types" class="hbar">
                  <span class="hbar__label">{{ b.label }}</span>
                  <span class="hbar__track"><i [style.width.%]="b.value / d.types[0].value * 100"></i></span>
                  <span class="hbar__value">{{ b.value }}</span>
                </div>
              </div>
            </div>

            <!-- Prototypes -->
            <div class="block">
              <h3 class="block__title">Prototypes <span class="count">{{ d.protoRows.length }}</span></h3>
              <div class="protos" role="table" aria-label="Prototypes" [class.protos--views]="viewsAvailable()">
                <div class="protos__row protos__row--head" role="row">
                  <span role="columnheader">Prototype</span>
                  <span role="columnheader">Module</span>
                  <span role="columnheader">Author</span>
                  <span role="columnheader">Created</span>
                  <span role="columnheader" class="num">Commits</span>
                  <span role="columnheader" class="num" *ngIf="viewsAvailable()">Views</span>
                  <span role="columnheader" class="num" *ngIf="viewsAvailable()">Visitors</span>
                  <span role="columnheader" class="num">Figma</span>
                </div>
                <div *ngFor="let p of d.protoRows; trackBy: bySlug" class="protos__row" role="row">
                  <span role="cell" class="protos__title">
                    <a *ngIf="p.live; else plain" [routerLink]="['/', p.slug]">{{ p.title }}</a>
                    <ng-template #plain>{{ p.title }}</ng-template>
                  </span>
                  <span role="cell" class="muted">{{ p.module }}</span>
                  <span role="cell" class="protos__author" [class.protos__author--self]="p.role === 'Author'">
                    <ng-container *ngIf="p.author; else noAuthor">
                      <fvdr-avatar size="sm" [initials]="p.author.initials" [color]="p.author.color"
                                   textColor="var(--badge-fg-on-bold)" />
                      <span class="protos__author-name">{{ p.author.name }}</span>
                    </ng-container>
                    <ng-template #noAuthor><span class="muted">—</span></ng-template>
                  </span>
                  <span role="cell" class="muted">{{ p.created ? (p.created | date:'d MMM y') : '—' }}</span>
                  <span role="cell" class="num">{{ p.commits }}</span>
                  <span role="cell" class="num" *ngIf="viewsAvailable()">{{ views()[p.slug] ?? 0 | number }}</span>
                  <span role="cell" class="num" *ngIf="viewsAvailable()">{{ visitors()[p.slug] ?? 0 | number }}</span>
                  <span role="cell" class="num">
                    <a *ngIf="p.figma" class="icon-link" [href]="p.figma" target="_blank" rel="noopener"
                       fvdrTooltip="Open in Figma" tooltipPosition="left" aria-label="Open in Figma">
                      <fvdr-icon name="link" />
                    </a>
                  </span>
                </div>
              </div>
              <p *ngIf="!d.protoRows.length" class="empty">No prototype work in this period.</p>
            </div>

            <!-- DS components -->
            <div class="block" *ngIf="d.ds.length">
              <h3 class="block__title">Design system components created <span class="count">{{ d.ds.length }}</span></h3>
              <div class="chips">
                <fvdr-chip *ngFor="let c of d.ds" [label]="c" />
              </div>
            </div>
          </section>
        </ng-container>

        <!-- ── Method ── -->
        <section class="method">
          <h3 class="block__title">How these numbers are counted</h3>
          <ul>
            <li><b>Commits</b> — non-merge commits on main by the designer (git identities merged via .mailmap). Commits authored by bots or by Claude on its own (no designer as author) are excluded.</li>
            <li><b>Built with Claude</b> — commits whose message carries a <code>Co-Authored-By: Claude …</code> trailer, which Claude Code adds when it writes the change.</li>
            <li><b>Prototypes created</b> — the designer made the first commit in the prototype's folder. <b>Contributed to</b> counts every prototype they committed to.</li>
            <li><b>DS components created</b> — the designer made the first commit in the component's folder under <code>shared/ds/components</code>.</li>
            <li><b>Lines changed</b> excludes generated files and lockfiles.<ng-container *ngIf="viewsAvailable()"> <b>Views</b> are prototype opens on the live site; <b>visitors</b> are distinct browsers (an anonymous id kept in the browser, no personal data). Tracking started 8 Dec 2026.</ng-container></li>
          </ul>
        </section>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .stats {
      min-height: calc(100vh - var(--portal-header-h, 0px));
      background: var(--color-stone-0);
      color: var(--color-text-primary);
      font-family: var(--font-family);
    }
    .stats__inner {
      max-width: 1200px;
      margin: 0 auto;
      padding: var(--space-10) var(--space-6) var(--space-16);
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .muted { color: var(--color-text-secondary); }
    .empty { margin: var(--space-3) 0 0; font-size: var(--text-body3-size); color: var(--color-text-secondary); }
    .count { font-weight: var(--font-weight-regular); color: var(--color-text-secondary); }

    /* ── Header ── */
    .head {
      display: flex; align-items: flex-end; justify-content: space-between;
      gap: var(--space-4); flex-wrap: wrap;
      margin-bottom: var(--space-8);
    }
    .head__title {
      margin: 0;
      font-size: var(--text-h1-size);
      font-weight: var(--text-h1-weight);
      line-height: var(--text-h1-lh);
    }
    .head__meta {
      margin: var(--space-1) 0 0;
      font-size: var(--text-body3-size);
      line-height: var(--text-body3-lh);
      color: var(--color-text-secondary);
    }

    /* ── Sections ── */
    .section { margin-bottom: var(--space-10); }
    .section__title, .detail__name {
      margin: 0 0 var(--space-3);
      font-size: var(--text-sub1-size);
      font-weight: var(--text-sub1-weight);
      line-height: var(--text-sub1-lh);
    }
    .detail__name { margin: 0; }

    /* ── Team table ── */
    .team__row {
      display: grid;
      grid-template-columns: minmax(0, 1.6fr) repeat(5, minmax(0, 1fr)) minmax(0, 1.1fr);
      align-items: center; gap: var(--space-3);
      width: 100%;
      min-height: 56px;
      padding: var(--space-2) var(--space-3);
      border: 0; border-bottom: 1px solid var(--color-divider);
      background: none;
      font: inherit; font-size: var(--text-body3-size); color: inherit; text-align: left;
      cursor: pointer;
      transition: background var(--duration-fast) var(--ease);
    }
    .team__row:hover { background: var(--color-stone-200); }
    .team__row:focus-visible { outline: 2px solid var(--color-primary-500); outline-offset: -2px; }
    .team__row--active { background: var(--color-primary-50); }
    .team__row--active:hover { background: var(--color-primary-50); }
    .team__row--head {
      min-height: 40px; cursor: default;
      font-size: var(--text-caption1-size); font-weight: var(--font-weight-semi);
      color: var(--color-text-secondary);
    }
    .team__row--head:hover { background: none; }
    .team__name { display: flex; align-items: center; gap: var(--space-3); font-weight: var(--font-weight-semi); }

    /* ── Month-by-month comparison (heat table, one sequential hue) ── */
    .cmp-scroll { overflow-x: auto; }
    .cmp { min-width: calc(220px + var(--cmp-months) * 56px + 72px); }
    .cmp__row {
      display: grid;
      grid-template-columns: 220px repeat(var(--cmp-months), minmax(48px, 1fr)) 72px;
      align-items: center; gap: 2px;
      padding: 1px 0;
      font-size: var(--text-body3-size);
    }
    .cmp__row--head {
      height: 40px;
      font-size: var(--text-caption1-size); font-weight: var(--font-weight-semi);
      color: var(--color-text-secondary);
    }
    .cmp__month { text-align: center; }
    .cmp__name {
      display: flex; align-items: center; gap: var(--space-2); min-width: 0;
      height: 36px; padding: 0 var(--space-2) 0 0;
      border: 0; background: none; border-radius: var(--radius-sm);
      font: inherit; color: var(--color-text-primary); text-align: left; cursor: pointer;
    }
    .cmp__name span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cmp__name:hover span { color: var(--color-primary-500); }
    .cmp__name:focus-visible { outline: 2px solid var(--color-primary-500); }
    .cmp__name--active { font-weight: var(--font-weight-semi); }
    .cmp__cell {
      display: flex; align-items: center; justify-content: center;
      height: 36px; border-radius: var(--radius-sm);
      font-variant-numeric: tabular-nums;
      color: var(--color-text-primary);
    }
    .cmp__cell--l0 { color: var(--color-text-placeholder); }
    .cmp__cell--l1 { background: var(--color-primary-50); }
    .cmp__cell--l2 { background: var(--color-primary-100); }
    .cmp__cell--l3 { background: var(--color-primary-300); }
    .cmp__cell--l4 { background: var(--color-primary-500); color: var(--badge-fg-on-bold); font-weight: var(--font-weight-semi); }
    .cmp__row--team { margin-top: var(--space-1); border-top: 1px solid var(--color-divider); padding-top: var(--space-1); }
    .cmp__team-label { font-weight: var(--font-weight-semi); }
    .cmp__cell--team { font-weight: var(--font-weight-semi); }
    .cmp__total { padding-right: var(--space-2); font-weight: var(--font-weight-semi); }
    .scale {
      display: flex; align-items: center; justify-content: flex-end; gap: 2px;
      margin-top: var(--space-3);
      font-size: var(--text-caption1-size); color: var(--color-text-secondary);
    }
    .scale span { margin: 0 var(--space-1); }
    .scale i { display: block; width: 16px; height: 12px; border-radius: 2px; }

    /* ── Detail ── */
    .detail__head {
      display: flex; align-items: center; justify-content: space-between;
      gap: var(--space-4); flex-wrap: wrap;
      margin-bottom: var(--space-6);
    }
    .detail__who { display: flex; align-items: center; gap: var(--space-3); }

    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: var(--space-6);
      margin-bottom: var(--space-8);
    }
    .kpi { display: flex; flex-direction: column; gap: var(--space-1); }
    .kpi__label { font-size: var(--text-body3-size); color: var(--color-text-secondary); }
    .kpi__value {
      font-size: var(--text-h2-size); font-weight: var(--text-h2-weight); line-height: var(--text-h2-lh);
      font-variant-numeric: tabular-nums;
    }
    .kpi__sub { font-size: var(--text-caption1-size); line-height: var(--text-caption1-lh); color: var(--color-text-secondary); }

    .block { margin-bottom: var(--space-8); }
    .block__head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-4); flex-wrap: wrap; }
    .block__title {
      margin: 0 0 var(--space-3);
      font-size: var(--text-sub2-size);
      font-weight: var(--text-sub2-weight);
      line-height: var(--text-sub2-lh);
    }
    .block__hint { margin: calc(-1 * var(--space-2)) 0 var(--space-3); font-size: var(--text-caption1-size); color: var(--color-text-secondary); }
    .split { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: var(--space-8); }

    /* ── Legend ── */
    .legend { display: flex; gap: var(--space-4); font-size: var(--text-caption1-size); color: var(--color-text-secondary); }
    .legend__item { display: inline-flex; align-items: center; gap: var(--space-2); }
    .swatch { width: 10px; height: 10px; border-radius: 2px; display: inline-block; }
    .swatch--claude { background: var(--color-primary-500); }
    .swatch--manual { background: var(--color-info-500); }

    /* ── Month chart (stacked columns) ── */
    .chart { display: flex; gap: var(--space-2); height: 220px; }
    .chart__axis {
      display: flex; flex-direction: column; justify-content: space-between;
      height: calc(100% - var(--space-6));
      font-size: var(--text-caption1-size); line-height: 1; color: var(--color-text-secondary);
      text-align: right; min-width: 24px;
      transform: translateY(calc(var(--text-caption1-size) / -2));
    }
    .chart__plot { position: relative; flex: 1; display: flex; align-items: stretch; }
    .chart__grid {
      position: absolute; inset: 0 0 var(--space-6) 0;
      display: flex; flex-direction: column; justify-content: space-between; pointer-events: none;
    }
    .chart__grid i { display: block; height: 1px; background: var(--color-divider); }
    .chart__col {
      position: relative; flex: 1;
      display: flex; flex-direction: column; align-items: center;
      cursor: default;
    }
    .chart__col:hover { background: var(--color-stone-200); }
    .chart__stack {
      flex: 1; width: 100%; max-width: 24px;
      display: flex; flex-direction: column-reverse; gap: 2px;
      height: calc(100% - var(--space-6));
    }
    .chart__seg { display: block; width: 100%; min-height: 2px; }
    .chart__seg--manual { background: var(--color-info-500); }
    .chart__seg--claude { background: var(--color-primary-500); }
    .chart__stack .chart__seg:last-child { border-radius: 4px 4px 0 0; }
    .chart__label {
      height: var(--space-6); display: flex; align-items: center;
      font-size: var(--text-caption1-size); color: var(--color-text-secondary);
    }

    /* ── Horizontal bars ── */
    .hbar {
      display: grid; grid-template-columns: 160px minmax(0, 1fr) 40px;
      align-items: center; gap: var(--space-3);
      min-height: 32px;
      font-size: var(--text-body3-size);
    }
    .hbar__label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .hbar__track { display: block; height: 12px; }
    .hbar__track i { display: block; height: 100%; min-width: 2px; background: var(--color-primary-500); border-radius: 0 4px 4px 0; }
    .hbar__value { text-align: right; font-variant-numeric: tabular-nums; color: var(--color-text-secondary); }

    /* ── Prototype table ── */
    .protos__row {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1.1fr) minmax(0, 1.4fr) 110px 80px 56px;
      align-items: center; gap: var(--space-3);
      min-height: 48px;
      padding: var(--space-2) var(--space-3);
      border-bottom: 1px solid var(--color-divider);
      font-size: var(--text-body3-size);
    }
    .protos--views .protos__row {
      grid-template-columns: minmax(0, 2fr) minmax(0, 1.1fr) minmax(0, 1.4fr) 110px 80px 72px 72px 56px;
    }
    .protos__row--head {
      min-height: 40px;
      font-size: var(--text-caption1-size); font-weight: var(--font-weight-semi);
      color: var(--color-text-secondary);
    }
    .protos__title { font-weight: var(--font-weight-semi); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .protos__title a { color: var(--color-text-primary); text-decoration: none; }
    .protos__title a:hover { color: var(--color-primary-500); text-decoration: underline; }
    .protos__author { display: flex; align-items: center; gap: var(--space-2); min-width: 0; color: var(--color-text-secondary); }
    .protos__author--self { color: var(--color-text-primary); font-weight: var(--font-weight-semi); }
    .protos__author-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .icon-link {
      display: inline-flex; align-items: center; justify-content: center;
      width: 28px; height: 28px; border-radius: var(--radius-sm);
      color: var(--color-stone-600); font-size: var(--font-size-base);
    }
    .icon-link:hover { background: var(--color-stone-300); color: var(--color-text-primary); }
    .icon-link:focus-visible { outline: 2px solid var(--color-primary-500); }

    .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); }

    /* ── Method ── */
    .method {
      padding-top: var(--space-6);
      border-top: 1px solid var(--color-divider);
      font-size: var(--text-body3-size); line-height: var(--text-body3-lh);
      color: var(--color-text-secondary);
    }
    .method ul { margin: 0; padding-left: var(--space-5); display: flex; flex-direction: column; gap: var(--space-1); }
    .method b { color: var(--color-text-primary); font-weight: var(--font-weight-semi); }
    .method code { font-size: var(--text-caption1-size); }

    @media (max-width: 900px) {
      .team__row { grid-template-columns: minmax(0, 1.6fr) repeat(3, minmax(0, 1fr)); }
      .team__row > :nth-child(5), .team__row > :nth-child(6), .team__row > :nth-child(7) { display: none; }
      .protos__row { grid-template-columns: minmax(0, 2fr) minmax(0, 1.4fr) 80px 56px; }
      .protos__row > :nth-child(2), .protos__row > :nth-child(4) { display: none; }
      .protos--views .protos__row { grid-template-columns: minmax(0, 2fr) minmax(0, 1.4fr) 80px 72px 56px; }
      .protos--views .protos__row > :nth-child(7) { display: none; }
    }
  `],
})
export class StatsComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly generatedAt = D.generatedAt;
  private readonly years = [...new Set(D.commits.map(c => c[0].slice(0, 4)))].sort().reverse();
  readonly periodItems: SegmentItem[] = [
    ...this.years.map(y => ({ id: y, label: y })),
    { id: 'all', label: 'All time' },
  ];
  readonly period = signal<string>(this.years[0] ?? 'all');
  readonly periodLabel = computed(() => this.period() === 'all' ? 'All time' : `Year ${this.period()}`);

  readonly compareItems: SegmentItem[] = [
    { id: 'commits', label: 'Commits' },
    { id: 'claude', label: 'With Claude' },
    { id: 'prototypes', label: 'Prototypes created' },
    { id: 'days', label: 'Active days' },
  ];
  readonly compareMetric = signal<CompareMetric>('commits');
  readonly compareLabel = computed(() => this.compareItems.find(i => i.id === this.compareMetric())?.label ?? '');

  /** Designer × month table for the selected metric, plus a whole-team row */
  readonly comparison = computed(() => {
    const p = this.period();
    const metric = this.compareMetric();
    const team = this.team();
    if (!team.length) return null;
    const commits = D.commits.filter(c => p === 'all' || c[0].startsWith(p));
    const range = this.monthsFor(p, commits);
    const monthOf = (key: string) => { const [y, m] = key.split('-'); return { short: MONTHS[+m - 1], full: `${MONTHS[+m - 1]} ${y}` }; };

    const valueFor = (author: number | null, month: string): number => {
      const own = commits.filter(c => c[0].startsWith(month) && (author === null || c[1] === author));
      switch (metric) {
        case 'claude': return own.filter(c => c[2] >= 0).length;
        case 'days': return new Set(own.map(c => c[0])).size;
        case 'prototypes': return Object.values(D.prototypes)
          .filter(v => v.created.startsWith(month) && (author === null || v.author === author)).length;
        default: return own.length;
      }
    };

    const raw = team.map(d => ({ d, values: range.map(m => valueFor(d.idx, m)) }));
    const max = Math.max(1, ...raw.flatMap(r => r.values));
    const level = (v: number) => v === 0 ? 0 : Math.min(4, Math.ceil(v / max * 4));
    const teamValues = range.map(m => valueFor(null, m));
    // Months don't overlap, so summing monthly active days gives the period's distinct days
    const total = (vals: number[]) => vals.reduce((a, b) => a + b, 0);
    const span = range.length > 1 && range[0].slice(0, 4) !== range[range.length - 1].slice(0, 4);

    return {
      months: range.map(m => span ? `${monthOf(m).short} ’${m.slice(2, 4)}` : monthOf(m).short),
      monthsFull: range.map(m => monthOf(m).full),
      rows: raw.map(r => ({ d: r.d, cells: r.values.map(v => ({ v, level: level(v) })), total: total(r.values) })),
      team: teamValues,
      teamTotal: total(teamValues),
    };
  });

  private readonly selectedKey = signal<string | null>(null);
  /** slug → page views / unique visitors (Supabase proto_view_stats); empty when tracking isn't set up */
  readonly views = signal<Record<string, number>>({});
  readonly visitors = signal<Record<string, number>>({});
  /** true once the stats view answered — even with zero rows, so the columns show 0 rather than vanish */
  readonly viewsAvailable = signal(false);


  readonly team = computed<DesignerStats[]>(() => {
    const p = this.period();
    const commits = D.commits.filter(c => p === 'all' || c[0].startsWith(p));
    const range = this.monthsFor(p, commits);
    return D.authors
      .map((name, idx) => this.build(name, idx, commits.filter(c => c[1] === idx), range, p))
      .filter(d => d.commits > 0)
      .sort((a, b) => b.commits - a.commits);
  });

  readonly selected = computed<DesignerStats | undefined>(() => {
    const team = this.team();
    const key = this.selectedKey();
    return team.find(d => d.key === key) ?? team[0];
  });

  ngOnInit(): void {
    const q = this.route.snapshot.queryParamMap;
    if (q.get('designer')) this.selectedKey.set(q.get('designer'));
    if (q.get('period') && this.periodItems.some(i => i.id === q.get('period'))) this.period.set(q.get('period')!);
    this.loadViews();
  }

  select(d: DesignerStats): void {
    this.selectedKey.set(d.key);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { designer: d.key },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  visitorsOf(slugs: string[]): number {
    const v = this.visitors();
    return slugs.reduce((s, slug) => s + (v[slug] ?? 0), 0);
  }

  viewsOf(slugs: string[]): number {
    const v = this.views();
    return slugs.reduce((s, slug) => s + (v[slug] ?? 0), 0);
  }

  chartMax(d: DesignerStats): number {
    return niceMax(Math.max(1, ...d.months.map(m => m.claude + m.manual)));
  }

  chartLabel(d: DesignerStats): string {
    return 'Commits per month: ' + d.months.map(m => `${m.label} ${m.claude + m.manual} (${m.claude} with Claude)`).join(', ');
  }

  async copySummary(d: DesignerStats): Promise<void> {
    const n = (v: number) => v.toLocaleString('en-US');
    const fmt = (s?: string) => s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const created = d.protoRows.filter(r => r.role === 'Author');
    const lines = [
      `${d.name} — ${this.periodLabel()} contribution summary (FVDR Prototypes)`,
      '',
      `• Prototypes created: ${created.length}${created.length ? ' — ' + created.map(r => r.title).join(', ') : ''}`,
      `• Prototypes contributed to: ${d.touched.length}`,
      `• Commits: ${n(d.commits)} across ${d.activeDays} active days (${d.activeWeeks} active weeks), ${fmt(d.first)} – ${fmt(d.last)}`,
      `• Built with Claude: ${d.claudePct}% (${d.claude} of ${d.commits} commits co-authored by Claude)` +
        (d.models.length ? ` — ${d.models.map(m => `${m.label} ${m.value}`).join(', ')}` : ''),
      `• Lines changed: +${n(d.added)} / −${n(d.removed)}`,
      `• Design system components created: ${d.ds.length}${d.ds.length ? ' — ' + d.ds.join(', ') : ''}`,
      ...(this.viewsAvailable() ? [`• Views of their prototypes: ${n(this.viewsOf(d.created))} (${n(this.visitorsOf(d.created))} unique visitors)`] : []),
      `• Type of work: ${d.types.map(t => `${t.label} ${t.value}`).join(', ')}`,
      '',
      `Source: git history of the FVDR Prototypes repo, generated ${fmt(this.generatedAt)}.`,
      `${location.origin}/stats?designer=${d.key}&period=${this.period()}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      this.toast.show({ variant: 'success', message: 'Summary copied to clipboard' });
    } catch {
      this.toast.show({ variant: 'error', message: 'Could not copy — clipboard access was blocked' });
    }
  }

  byIdx = (_: number, d: DesignerStats) => d.idx;
  byRow = (_: number, r: { d: DesignerStats }) => r.d.idx;
  bySlug = (_: number, p: ProtoRow) => p.slug;

  // ── Aggregation ──

  private monthsFor(period: string, commits: StatsCommit[]): string[] {
    const now = new Date();
    const nowKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    if (period === 'all') {
      const first = commits[0]?.[0].slice(0, 7) ?? nowKey;
      return monthRange(first, nowKey);
    }
    const first = commits[0]?.[0].slice(0, 7) ?? `${period}-01`;
    const end = period === String(now.getFullYear()) ? nowKey : `${period}-12`;
    return monthRange(first, end);
  }

  private build(name: string, idx: number, commits: StatsCommit[], range: string[], period: string): DesignerStats {
    const inPeriod = (date: string) => period === 'all' || date.startsWith(period);
    const days = new Set<string>(), weeks = new Set<string>();
    const touched = new Map<string, number>();
    const dsTouched = new Set<string>();
    const models = new Map<string, number>();
    const types = new Map<string, number>();
    const months = new Map<string, MonthBar>(range.map(k => {
      const [y, m] = k.split('-');
      return [k, { key: k, label: `${MONTHS[+m - 1]} ${y}`, claude: 0, manual: 0 }];
    }));
    let claude = 0, added = 0, removed = 0;

    for (const [date, , model, add, del, type, protos, ds] of commits) {
      days.add(date);
      weeks.add(weekOf(date));
      added += add; removed += del;
      const bar = months.get(date.slice(0, 7));
      if (model >= 0) {
        claude++;
        const label = D.models[model].replace(/^Claude\s+/, '');
        models.set(label, (models.get(label) ?? 0) + 1);
        if (bar) bar.claude++;
      } else if (bar) bar.manual++;
      const t = WORK_TYPES[type] ?? 'Other';
      types.set(t, (types.get(t) ?? 0) + 1);
      for (const s of protos) touched.set(s, (touched.get(s) ?? 0) + 1);
      for (const c of ds) dsTouched.add(c);
    }

    const created = Object.entries(D.prototypes)
      .filter(([, v]) => v.author === idx && inPeriod(v.created))
      .map(([slug]) => slug);
    const ds = Object.entries(D.dsComponents)
      .filter(([, v]) => v.author === idx && inPeriod(v.created))
      .map(([c]) => c)
      .sort();

    const protoRows: ProtoRow[] = [...new Set([...created, ...touched.keys()])].map(slug => {
      const reg = PROTO_REGISTRY.find(r => r.slug === slug);
      const info = D.prototypes[slug];
      return {
        slug,
        title: reg?.title ?? slug,
        module: reg?.module ?? DEFAULT_PROTO_MODULE,
        figma: reg?.figma,
        created: info?.created,
        role: info?.author === idx ? 'Author' : 'Contributor',
        commits: touched.get(slug) ?? 0,
        live: !!reg,
        author: info ? {
          name: D.authors[info.author],
          initials: initialsOf(D.authors[info.author]),
          color: AUTHOR_COLOR.get(info.author) ?? DESIGNER_COLORS[0],
        } : undefined,
      } as ProtoRow;
    }).sort((a, b) =>
      (a.role === b.role ? 0 : a.role === 'Author' ? -1 : 1) || b.commits - a.commits);

    return {
      idx, name, key: keyOf(name), initials: initialsOf(name),
      color: AUTHOR_COLOR.get(idx) ?? DESIGNER_COLORS[0],
      commits: commits.length,
      claude,
      claudePct: commits.length ? Math.round(claude / commits.length * 100) : 0,
      activeDays: days.size,
      activeWeeks: weeks.size,
      added, removed,
      first: commits[0]?.[0],
      last: commits[commits.length - 1]?.[0],
      created,
      touched: [...touched.keys()],
      ds,
      dsTouched: dsTouched.size,
      models: sortedBars(models),
      types: sortedBars(types),
      months: [...months.values()],
      protoRows,
    };
  }

  /** Views + unique visitors per prototype (Supabase view proto_view_stats) — hidden when unavailable. */
  private async loadViews(): Promise<void> {
    if (!environment.supabaseUrl || !environment.supabaseAnonKey) return;
    try {
      const sb = createClient(environment.supabaseUrl, environment.supabaseAnonKey);
      const { data, error } = await sb.from('proto_view_stats').select('proto_slug, views, visitors');
      if (error || !data) return; // view not created yet — see supabase/migrations/20261208_proto_events.sql
      const views: Record<string, number> = {}, visitors: Record<string, number> = {};
      for (const row of data as { proto_slug: string; views: number; visitors: number }[]) {
        views[row.proto_slug] = Number(row.views);
        visitors[row.proto_slug] = Number(row.visitors);
      }
      this.visitors.set(visitors);
      this.views.set(views);
      this.viewsAvailable.set(true);
    } catch (err) {
      console.warn('[Stats] views unavailable', err);
    }
  }
}
