import { Injectable, signal } from '@angular/core';
import { PROTO_HASHES } from '../proto-hashes.generated';
import type { BadgeVariant } from '../shared/ds';

export type AuditSeverity = 'S1' | 'S2' | 'S3' | 'S4';

/** Latest audit of a prototype — api/audits.js */
export interface AuditSummary {
  slug: string;
  esq: number;
  source_hash: string;
  created_at: string;
  /** Number of findings per severity (S4 = blocks the task) */
  issues?: Partial<Record<AuditSeverity, number>>;
}

/** An audit going on in the cloud, or the last one that failed */
export interface AuditRun {
  slug: string;
  status: 'running' | 'failed';
  reason: 'manual' | 'new-version';
  started_at: string;
  error?: string | null;
}

const POLL_MS = 30_000;

export interface AuditItem {
  id: string;
  result: 'yes' | 'no' | 'na';
  severity?: AuditSeverity;
  issue?: string;
  impact?: string;
  fix?: string;
}

export interface AuditReport extends AuditSummary {
  created_by?: string | null;
  report: {
    persona: string;
    scope: string;
    summary: string;
    recommendations: string[];
    /** ESQ per heuristic H1–H10; null = nothing applies */
    heuristics: (number | null)[];
    issues: Record<AuditSeverity, number>;
    items: AuditItem[];
  };
}

/** ESQ bands from the usability-audit skill, best first */
export const ESQ_BANDS: { min: number; range: string; label: string; variant: BadgeVariant }[] = [
  { min: 90, range: '90–100', label: 'Excellent', variant: 'green' },
  { min: 75, range: '75–89', label: 'Good', variant: 'lime' },
  { min: 60, range: '60–74', label: 'Fair', variant: 'yellow' },
  { min: 40, range: '40–59', label: 'Poor', variant: 'orange' },
  { min: 0, range: '0–39', label: 'Critical', variant: 'red' },
];

export function esqBand(esq: number) {
  return ESQ_BANDS.find(b => esq >= b.min) ?? ESQ_BANDS[ESQ_BANDS.length - 1];
}

/** Badge of a whole audit: follows the score; only an S4 (users can't finish the task) overrides it */
export function auditBand(esq: number, issues: AuditSummary['issues']): { label: string; variant: BadgeVariant } {
  return issues?.S4 ? { label: 'Task blocked', variant: 'red' } : esqBand(esq);
}

/** "1 serious issue" / "3 serious issues" (S3 + S4), or '' */
export function seriousIssues(issues: AuditSummary['issues']): string {
  const n = (issues?.S3 ?? 0) + (issues?.S4 ?? 0);
  return n ? `${n} serious issue${n === 1 ? '' : 's'}` : '';
}

/** true when the prototype's code changed after the audit */
export function isOutdated(audit: AuditSummary): boolean {
  const current = PROTO_HASHES[audit.slug];
  return !!current && current !== audit.source_hash;
}

/** Usability audits. Read through the site's API; ng serve has none, so lists come back empty there. */
@Injectable({ providedIn: 'root' })
export class AuditService {
  /** slug → latest audit; null until loaded or when audits can't be read (ng serve) */
  readonly audits = signal<Map<string, AuditSummary> | null>(null);
  readonly runs = signal<Map<string, AuditRun>>(new Map());
  /** The cloud task is set up, so the run buttons can be shown */
  readonly canRun = signal(false);
  private timer?: ReturnType<typeof setTimeout>;

  /** Loads scores and running audits; keeps checking while something is running */
  async load(): Promise<void> {
    clearTimeout(this.timer);
    try {
      const { status, data } = await this.request('/api/audits');
      if (status === 200) {
        this.audits.set(new Map((data.audits as AuditSummary[]).map(a => [a.slug, a])));
        this.runs.set(new Map(((data.runs ?? []) as AuditRun[]).map(r => [r.slug, r])));
        this.canRun.set(!!data.canRun);
      }
    } catch { /* keep what is shown */ }
    if ([...this.runs().values()].some(r => r.status === 'running')) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.load(), POLL_MS);
    }
  }

  /** Starts an audit in the cloud (or joins the one already running) */
  async run(slug: string): Promise<void> {
    const { status, data } = await this.request('/api/audits', { action: 'run', slug });
    await this.load();
    if (status >= 400) throw new Error(data?.error || 'try again later');
  }

  /** Full report, or null when the prototype has no audit yet. Throws when it can't be read. */
  async report(slug: string): Promise<AuditReport | null> {
    const { status, data } = await this.request(`/api/audits?slug=${encodeURIComponent(slug)}`);
    if (status === 404 && data) return null;
    if (status !== 200) throw new Error(data?.error || 'Could not load the report.');
    return data.audit as AuditReport;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async request(url: string, body?: object): Promise<{ status: number; data: any }> {
    const res = await fetch(url, {
      credentials: 'same-origin',
      ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    // ng serve answers /api/* with the SPA's index.html
    if (!(res.headers.get('content-type') || '').includes('application/json')) {
      throw new Error('Audit reports work only on the deployed site.');
    }
    return { status: res.status, data: await res.json() };
  }
}
