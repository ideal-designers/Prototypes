import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuditService, AuditSummary, auditBand, isOutdated, seriousIssues } from '../../services/audit.service';
import { DS_COMPONENTS, ToastService } from '../../shared/ds';

/**
 * Usability audit of one prototype on the dashboard: score → report, and the button that
 * runs it. Renders nothing until audits are loaded (or when they can't be read, as on ng serve).
 */
@Component({
  selector: 'fvdr-audit-status',
  standalone: true,
  imports: [CommonModule, RouterLink, ...DS_COMPONENTS],
  template: `
    <span *ngIf="svc.audits() as audits" class="status" (click)="$event.stopPropagation()">
      <a *ngIf="!runOnly && audits.get(slug) as audit" class="status__score" draggable="false" [routerLink]="['/audits', slug]"
         [fvdrTooltip]="tooltip(audit)" [attr.aria-label]="'Usability audit: ' + tooltip(audit)">
        <fvdr-badge [label]="outdated(audit) ? audit.esq + ' · Outdated' : '' + audit.esq"
                    [variant]="outdated(audit) ? 'stone' : band(audit.esq, audit.issues).variant" />
      </a>

      <span *ngIf="running; else idle" class="status__running" role="status"
            fvdrTooltip="Claude is checking the prototype. You can leave this page">
        <fvdr-icon name="spinner" class="status__spinner" /> {{ audits.has(slug) && !runOnly ? '' : 'Auditing…' }}
        <span *ngIf="audits.has(slug) && !runOnly" class="sr-only">Auditing…</span>
      </span>

      <ng-template #idle>
        <ng-container *ngIf="svc.canRun() && !noAudit; else noButton">
          <fvdr-btn *ngIf="audits.has(slug) && !runOnly; else first" variant="ghost" size="s" iconName="refresh" [iconOnly]="true"
                    [ariaLabel]="failure ? failure + '. Try again' : 'Run the audit again'" [loading]="starting" (clicked)="run()" />
          <ng-template #first>
            <fvdr-btn variant="secondary" size="s" [label]="failure ? 'Try again' : runOnly ? 'Run again' : 'Run audit'"
                      [fvdrTooltip]="failure" [loading]="starting" (clicked)="run()" />
          </ng-template>
        </ng-container>
        <ng-template #noButton>
          <span *ngIf="!audits.has(slug)" class="status__none">{{ noAudit ? 'Not needed' : 'No audit' }}</span>
        </ng-template>
      </ng-template>
    </span>
  `,
  styles: [`
    :host { display: inline-flex; }
    .status { display: inline-flex; align-items: center; gap: var(--space-1); min-height: var(--space-8); }
    .status__score { display: inline-flex; text-decoration: none; border-radius: var(--radius-sm); }
    .status__none, .status__running { font-size: var(--text-caption1-size); color: var(--color-text-secondary); }
    .status__running { display: inline-flex; align-items: center; gap: var(--space-1); white-space: nowrap; }
    .status__spinner { display: inline-flex; width: 1em; height: 1em; line-height: 1; font-size: var(--space-4); animation: spin 1s linear infinite; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .status__spinner { animation: none; } }
  `],
})
export class AuditStatusComponent {
  readonly svc = inject(AuditService);
  private readonly toast = inject(ToastService);

  @Input({ required: true }) slug = '';
  /** Animations and visual experiments: no audit, no button */
  @Input() noAudit = false;
  /** Report page: only the run button, the score is already on the page */
  @Input() runOnly = false;

  starting = false;
  readonly band = auditBand;
  readonly outdated = isOutdated;

  get running(): boolean { return this.svc.runs().get(this.slug)?.status === 'running'; }
  get failure(): string {
    const run = this.svc.runs().get(this.slug);
    return run?.status === 'failed' ? run.error || 'The last audit failed' : '';
  }

  async run(): Promise<void> {
    if (this.starting) return;
    this.starting = true;
    try {
      await this.svc.run(this.slug);
    } catch (e) {
      this.toast.show({ variant: 'error', message: `The audit did not start: ${(e as Error).message}` });
    } finally {
      this.starting = false;
    }
  }

  tooltip(a: AuditSummary): string {
    if (isOutdated(a)) return `${a.esq} out of 100, but the prototype changed after the audit`;
    const serious = seriousIssues(a.issues);
    return `${auditBand(a.esq, a.issues).label}: ${a.esq} out of 100${serious && ', ' + serious}. Open the report`;
  }
}
