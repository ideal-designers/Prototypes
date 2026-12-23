import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuditItem, AuditReport, AuditService, AuditSeverity, ESQ_BANDS, auditBand, esqBand, isOutdated, seriousIssues } from '../../services/audit.service';
import { AuditStatusComponent } from '../audit-status/audit-status.component';
import { PROTO_REGISTRY } from '../../proto-registry';
import { DS_COMPONENTS } from '../../shared/ds';
import type { BadgeVariant } from '../../shared/ds';

const HEURISTICS = [
  'Visibility of system status',
  'Match with the real world',
  'User control and freedom',
  'Consistency and standards',
  'Error prevention',
  'Recognition rather than recall',
  'Flexibility and efficiency',
  'Aesthetic and minimalist design',
  'Recovering from errors',
  'Help and documentation',
];

const SEVERITY: Record<AuditSeverity, { label: string; variant: BadgeVariant }> = {
  S4: { label: 'Blocks the task', variant: 'red' },
  S3: { label: 'Major', variant: 'orange' },
  S2: { label: 'Minor', variant: 'yellow' },
  S1: { label: 'Cosmetic', variant: 'stone' },
};

/** Usability audit of one prototype (/audits/:slug), opened from its badge on the dashboard. */
@Component({
  selector: 'fvdr-audit-report',
  standalone: true,
  imports: [CommonModule, RouterLink, AuditStatusComponent, ...DS_COMPONENTS],
  template: `
    <article class="report">
      <a class="report__back" routerLink="/"><fvdr-icon name="chevron-left" /> Prototypes</a>
      <h1>{{ title }}</h1>

      <p *ngIf="loading" class="muted" role="status">Loading the report…</p>
      <fvdr-inline-message *ngIf="error" variant="error" [message]="error" />
      <p *ngIf="!loading && !error && !audit" class="muted">This prototype has no usability audit yet.</p>
      <fvdr-audit-status *ngIf="!loading && !error && !audit && audits.canRun()" [slug]="slug" />

      <ng-container *ngIf="audit as a">
        <p class="muted">
          Usability audit by Claude as {{ a.report.persona }} · {{ a.created_at | date: 'd MMM y' }}
          <ng-container *ngIf="a.created_by && a.created_by !== 'team-password'"> · published by {{ a.created_by }}</ng-container>
        </p>
        <fvdr-inline-message *ngIf="outdated" class="report__note" variant="warning"
                             message="The prototype changed after this audit, so some findings may no longer apply." />

        <div class="score">
          <span class="score__value">{{ a.esq }}</span>
          <div class="score__text">
            <span class="score__label"><strong>ESQ out of 100</strong> <fvdr-badge [label]="bandLabel" [variant]="bandVariant" /> <span *ngIf="serious">{{ serious }}</span></span>
            <span class="muted">An expert estimate, not a test with real users.</span>
          </div>
        </div>
        <p class="report__lead">{{ a.report.summary }}</p>
        <p class="muted">Checked: {{ a.report.scope }}</p>
        <div class="report__actions">
          <a class="report__link" [routerLink]="['/', a.slug]">Open the prototype</a>
          <fvdr-audit-status *ngIf="audits.canRun()" [slug]="a.slug" [runOnly]="true" />
        </div>

        <h2>What to fix first</h2>
        <ol class="fixes"><li *ngFor="let r of a.report.recommendations">{{ r }}</li></ol>

        <h2>Issues ({{ issues.length }})</h2>
        <p *ngIf="!issues.length" class="muted">No issues found.</p>
        <section *ngFor="let i of issues" class="issue">
          <fvdr-badge [label]="severity(i).label" [variant]="severity(i).variant" />
          <div class="issue__body">
            <h3>{{ i.issue }}</h3>
            <p>{{ i.impact }}</p>
            <p><strong>Fix:</strong> {{ i.fix }}</p>
            <p class="muted">{{ heuristicOf(i) }} · item {{ i.id }}</p>
          </div>
        </section>

        <h2>Score by heuristic</h2>
        <ul class="legend" aria-label="Score ranges">
          <li *ngFor="let b of bands"><fvdr-badge [label]="b.range" [variant]="b.variant" /> {{ b.label }}</li>
        </ul>
        <ul class="scores">
          <li *ngFor="let name of heuristics; let n = index">
            <span>{{ name }}</span>
            <fvdr-badge *ngIf="a.report.heuristics[n] !== null; else none" [label]="'' + a.report.heuristics[n]" [variant]="band(a.report.heuristics[n]!).variant" />
            <ng-template #none><span class="muted">Not applicable</span></ng-template>
          </li>
        </ul>
      </ng-container>
    </article>
  `,
  styles: [`
    :host { display: block; }
    .report {
      box-sizing: border-box; max-width: 800px; margin: 0 auto;
      padding: var(--space-8) var(--space-6) var(--space-16);
      font-size: var(--text-body2-size); line-height: 1.5; color: var(--color-text-primary);
    }
    .report__back {
      display: inline-flex; align-items: center; gap: var(--space-1);
      color: var(--color-text-secondary); text-decoration: none;
    }
    .report__back:hover { color: var(--color-primary-500); }
    h1 { margin: var(--space-4) 0 var(--space-1); font-size: var(--font-size-3xl); line-height: 1.25; }
    h2 { margin: var(--space-10) 0 var(--space-3); font-size: var(--text-body1-size); }
    h3 { margin: 0 0 var(--space-1); font-size: var(--text-sub1-size); font-weight: var(--font-weight-semi); }
    p { margin: 0 0 var(--space-2); }
    .muted { color: var(--color-text-secondary); }
    .report__note { display: block; margin-top: var(--space-4); }
    .report__lead { font-size: var(--text-body1-size); }
    .report__actions { display: flex; align-items: center; gap: var(--space-4); flex-wrap: wrap; }
    .report__link { color: var(--color-primary-600); }
    .score { display: flex; align-items: center; gap: var(--space-4); margin: var(--space-6) 0; }
    .score__value { font-size: var(--space-12); line-height: 1; font-weight: var(--font-weight-semi); font-variant-numeric: tabular-nums; }
    .score__text { display: flex; flex-direction: column; gap: var(--space-1); }
    .score__label { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); }
    .fixes { margin: 0; padding-left: var(--space-5); }
    .fixes li { margin-bottom: var(--space-2); }
    .issue { display: grid; grid-template-columns: 120px minmax(0, 1fr); align-items: start; gap: var(--space-4); padding: var(--space-3) 0; }
    .issue__body p { margin-bottom: var(--space-1); }
    .scores { list-style: none; margin: 0; padding: 0; }
    .scores li { display: flex; justify-content: space-between; gap: var(--space-4); padding: var(--space-2) 0; border-bottom: 1px solid var(--color-divider); }
    .legend { list-style: none; display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-4); margin: 0 0 var(--space-3); padding: 0; color: var(--color-text-secondary); }
    .legend li { display: inline-flex; align-items: center; gap: var(--space-1); }
    @media (max-width: 767px) {
      .report { padding: var(--space-6) var(--space-4) var(--space-10); }
      .issue { grid-template-columns: minmax(0, 1fr); gap: var(--space-2); }
    }
  `],
})
export class AuditReportComponent implements OnInit {
  readonly audits = inject(AuditService);
  readonly slug = inject(ActivatedRoute).snapshot.paramMap.get('slug') ?? '';

  readonly heuristics = HEURISTICS;
  readonly title = PROTO_REGISTRY.find(p => p.slug === this.slug)?.title ?? this.slug;
  audit: AuditReport | null = null;
  issues: AuditItem[] = [];
  outdated = false;
  readonly bands = ESQ_BANDS;
  readonly band = esqBand;
  bandLabel = '';
  serious = '';
  bandVariant: BadgeVariant = 'stone';
  loading = true;
  error = '';

  async ngOnInit(): Promise<void> {
    this.audits.load();
    try {
      this.audit = await this.audits.report(this.slug);
      if (this.audit) {
        const { esq, report } = this.audit;
        ({ label: this.bandLabel, variant: this.bandVariant } = auditBand(esq, report.issues));
        this.serious = seriousIssues(report.issues);
        this.outdated = isOutdated(this.audit);
        this.issues = this.audit.report.items
          .filter(i => i.result === 'no')
          .sort((a, b) => (b.severity ?? '').localeCompare(a.severity ?? ''));
      }
    } catch (e) {
      this.error = (e as Error).message;
    } finally {
      this.loading = false;
    }
  }

  severity(i: AuditItem) { return SEVERITY[i.severity ?? 'S1']; }
  heuristicOf(i: AuditItem): string { return HEURISTICS[parseInt(i.id, 10) - 1]; }
}
