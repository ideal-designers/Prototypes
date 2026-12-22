import { Injectable } from '@angular/core';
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

/** ESQ bands from the usability-audit skill */
export function esqBand(esq: number): { label: string; variant: BadgeVariant } {
  if (esq >= 90) return { label: 'Excellent', variant: 'green' };
  if (esq >= 75) return { label: 'Good', variant: 'green' };
  if (esq >= 60) return { label: 'Fair', variant: 'yellow' };
  if (esq >= 40) return { label: 'Poor', variant: 'red' };
  return { label: 'Critical', variant: 'red' };
}

/** Badge colour: a high average must not hide a serious problem, so S4 is red and S3 at least yellow */
export function auditVariant(esq: number, issues: AuditSummary['issues']): BadgeVariant {
  if (issues?.S4) return 'red';
  const { variant } = esqBand(esq);
  return issues?.S3 && variant === 'green' ? 'yellow' : variant;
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
  /** slug → latest audit; null when audits can't be read (ng serve, table not created yet) */
  async list(): Promise<Map<string, AuditSummary> | null> {
    try {
      const { status, data } = await this.get('/api/audits');
      if (status !== 200) return null;
      return new Map((data.audits as AuditSummary[]).map(a => [a.slug, a]));
    } catch {
      return null;
    }
  }

  /** Full report, or null when the prototype has no audit yet. Throws when it can't be read. */
  async report(slug: string): Promise<AuditReport | null> {
    const { status, data } = await this.get(`/api/audits?slug=${encodeURIComponent(slug)}`);
    if (status === 404 && data) return null;
    if (status !== 200) throw new Error(data?.error || 'Could not load the report.');
    return data.audit as AuditReport;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async get(url: string): Promise<{ status: number; data: any }> {
    const res = await fetch(url, { credentials: 'same-origin' });
    // ng serve answers /api/* with the SPA's index.html
    if (!(res.headers.get('content-type') || '').includes('application/json')) {
      throw new Error('Audit reports work only on the deployed site.');
    }
    return { status: res.status, data: await res.json() };
  }
}
