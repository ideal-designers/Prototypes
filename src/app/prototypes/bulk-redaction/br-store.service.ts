import { Injectable, inject } from '@angular/core';
import {
  DocStatus, Mark, MarkKind, NODES, PII_CATEGORIES, CATEGORY_LABEL, PdfItem, RuleSet, RuleTemplate, SEED_TEMPLATES, StView, TODAY,
  cloneRules, detectMarks, emptyRules, filesUnder, newId, nodeById,
} from './bulk-redaction.data';
import { BrPdfService } from './br-pdf.service';

export type ExistingMarksMode = 'merge' | 'keep' | 'replace';
/** Statuses a person can pick by hand (Draft only resets). */
export type ManualStatus = 'draft' | 'ready' | 'reviewed';

interface DocState { status: DocStatus; marks: Mark[] }

/** One detection run — what the "Templates history" drawer lists (rules as they were at that moment). */
export interface Run {
  id: string; seq: number; ts: number;
  files: string[]; templateId: string | null; templateName: string; rules: RuleSet; at: string; user: string;
}
export interface MarkWord { key: string; kind: MarkKind; text: string; draft: number; applied: number; fresh: number; docs: string[]; added: string }
export interface MarkCat { kind: MarkKind; label: string; draft: number; applied: number; fresh: number; docs: string[]; words: MarkWord[]; added: string }

const USER = 'Nikita Tonkonozhenko';
const clock = (): string => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const seedTemplates = (): RuleTemplate[] => SEED_TEMPLATES.map(t => ({ ...cloneRules(t), id: t.id, name: t.name, updatedOn: t.updatedOn, changedSeq: t.changedSeq }));

/**
 * Single source of truth for the Redaction section, the Documents entry point and the viewer —
 * detection, statuses, marks, rules, templates and run history are literally the same objects everywhere.
 */
@Injectable()
export class BrStore {
  private pdf = inject(BrPdfService);
  private docs = new Map<string, DocState>();
  templates: RuleTemplate[] = seedTemplates();

  /** Rules the current batch was created with — the viewer's Templates tool edits these. */
  batchRules: RuleSet = emptyRules();
  /** Top-level items added to the Redaction page (table roots). */
  roots: string[] = [];
  /** Last started batch, used by the progress tray. */
  batch: { ids: string[]; startedAt: number } | null = null;
  runs: Run[] = [];
  /** Folders with the "detect marks in all new files" toggle on. */
  autoDetect = new Set<string>();
  /** Set by the Documents page ("Redact"): the Redactions page opens the wizard on step 2 for these nodes. */
  wizardSeed: string[] | null = null;
  private applying = new Set<string>();
  private seq = 0;
  private visits = 0;
  /** New-findings flow: marks found by auto-detect while the person was away. */
  private freshPending = false;
  private freshSeen = false;

  private timers: ReturnType<typeof setTimeout>[] = [];
  private epoch = 0;

  reset(withTemplates: boolean): void {
    this.epoch++;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.docs.clear();
    this.roots = [];
    this.batch = null;
    this.runs = [];
    this.autoDetect = new Set();
    this.wizardSeed = null;
    this.applying.clear();
    this.seq = 0; this.visits = 0; this.freshPending = false; this.freshSeen = false;
    this.batchRules = emptyRules();
    this.templates = withTemplates ? seedTemplates() : [];
  }

  // ── Reads ────────────────────────────────────────────────────────────────
  status(id: string): DocStatus { return this.docs.get(id)?.status ?? 'none'; }
  marks(id: string): Mark[] { return this.docs.get(id)?.marks ?? []; }
  inRedaction(id: string): boolean { return this.docs.has(id); }
  hasMarks(id: string): boolean { return this.marks(id).length > 0; }
  count(id: string, state: 'draft' | 'applied'): number { return this.marks(id).filter(m => m.state === state).length; }
  pdfItems(): Promise<PdfItem[]> { return this.pdf.items(); }
  isApplying(id: string): boolean { return this.applying.has(id); }

  /** Files (not folders) under any of the given node ids. */
  files(ids: string[]): string[] {
    return [...new Set(ids.flatMap(i => filesUnder(i).map(n => n.id)))];
  }
  tracked(id: string): string[] { return filesUnder(id).map(n => n.id).filter(i => this.inRedaction(i)); }

  /** Aggregate for a folder row: counts + the least-advanced status of its tracked files. */
  aggregate(id: string): { applied: number; draft: number; status: DocStatus; tracked: number } {
    const tracked = this.tracked(id);
    const applied = tracked.reduce((n, i) => n + this.count(i, 'applied'), 0);
    const draft = tracked.reduce((n, i) => n + this.count(i, 'draft'), 0);
    const order: DocStatus[] = ['detecting', 'draft', 'ready', 'reviewed', 'applied', 'none'];
    const status = tracked.map(i => this.status(i)).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0] ?? 'none';
    return { applied, draft, status, tracked: tracked.length };
  }

  /** What the chip of one document shows. Only the not-yet-applied part can be changed by hand. */
  docView(id: string): StView {
    const d = this.docs.get(id);
    if (!d) return { kind: 'none', menu: false };
    if (this.applying.has(id)) return { kind: 'applying', menu: false };
    if (d.status === 'detecting') return { kind: 'detecting', menu: false };
    const applied = this.count(id, 'applied'), draft = this.count(id, 'draft');
    if (!applied && !draft) return { kind: 'none', menu: false };
    const rest = (['draft', 'ready', 'reviewed'] as const).find(s => s === d.status) ?? 'draft';
    if (applied && draft) return { kind: 'combo', rest, menu: true };
    if (applied) return { kind: 'applied', menu: false };
    return { kind: rest, menu: true };
  }
  /** A folder shows the common view of the files inside it, or "Mixed" when they differ. */
  nodeView(id: string): StView {
    if (nodeById(id).kind === 'file') return this.docView(id);
    const views = this.tracked(id).map(i => this.docView(i));
    if (!views.length) return { kind: 'none', menu: false };
    const key = (v: StView) => v.kind + (v.rest ?? '');
    if (views.every(v => key(v) === key(views[0]))) return { ...views[0], menu: views.some(v => v.menu) };
    return { kind: 'mixed', menu: false };
  }
  /** Total / new marks of a row (file or folder). */
  marksOf(id: string): { total: number; fresh: number } {
    const f = this.tracked(id);
    return { total: f.reduce((n, i) => n + this.marks(i).length, 0), fresh: f.reduce((n, i) => n + this.marks(i).filter(m => m.isNew).length, 0) };
  }
  /** Number of marks in Draft across the project — the badge next to Redactions in the menu. */
  draftTotal(): number { let n = 0; this.docs.forEach((_, id) => (n += this.count(id, 'draft'))); return n; }

  // ── History ──────────────────────────────────────────────────────────────
  runsFor(id: string): Run[] {
    const files = new Set(filesUnder(id).map(f => f.id));
    return this.runs.filter(r => r.files.some(f => files.has(f))).sort((a, b) => b.seq - a.seq);
  }
  templatesFor(id: string): string[] { return [...new Set(this.runsFor(id).map(r => r.templateName))]; }
  lastRun(id: string): string {
    const r = this.runsFor(id)[0];
    if (!r) return '—';
    const d = new Date(r.ts);
    return `Today, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  /** The template of a run was edited after the run, so its rules differ from the saved template now. */
  templateChangedAfter(r: Run): string | null {
    const t = this.template(r.templateId);
    return t && t.changedSeq > r.seq ? t.changedOn ?? TODAY : null;
  }

  // ── Detection ────────────────────────────────────────────────────────────
  /** PRD #1: detection starts immediately when the settings are confirmed. */
  startDetection(nodeIds: string[], rules: RuleSet, mode: ExistingMarksMode, meta: { templateId: string | null; autoDetect: boolean }): string[] {
    this.batchRules = cloneRules(rules);
    nodeIds.forEach(i => { if (!this.roots.includes(i)) this.roots.push(i); });
    const ids = this.files(nodeIds);
    this.batch = { ids, startedAt: Date.now() };
    const tpl = this.template(meta.templateId);
    this.runs.push({ id: newId('run'), seq: ++this.seq, ts: Date.now(), files: ids, templateId: tpl?.id ?? null, templateName: tpl?.name ?? 'Custom rules',
      rules: cloneRules(rules), at: `${TODAY}, ${clock()}`, user: USER });
    if (meta.autoDetect) nodeIds.filter(i => nodeById(i).kind === 'folder').forEach(i => this.autoDetect.add(i));
    this.pdf.items(); // warm the cache while the "Drafting…" statuses are showing

    const epoch = this.epoch;
    let n = 0;
    for (const id of ids) {
      const had = this.hasMarks(id);
      if (!this.docs.has(id)) this.docs.set(id, { status: 'none', marks: [] });
      if (had && mode === 'keep') continue;
      this.docs.get(id)!.status = 'detecting';
      const delay = 1100 + n++ * 650;
      this.timers.push(setTimeout(async () => {
        const items = await this.pdf.items();
        if (epoch === this.epoch) this.finishDetection(id, rules, items, had ? mode : 'replace');
      }, delay));
    }
    return ids;
  }

  /** Viewer: "Mark for redaction" / "Templates" run detection on the open document. New finds put the unapplied part back to Draft. */
  async detectNow(id: string, rules: RuleSet): Promise<number> {
    const items = await this.pdf.items();
    if (!this.docs.has(id)) this.docs.set(id, { status: 'none', marks: [] });
    const added = this.merge(id, detectMarks(id, nodeById(id).content ?? 'plain', items, rules));
    const doc = this.docs.get(id)!;
    if (added && doc.marks.length) doc.status = 'draft';
    return added;
  }

  private finishDetection(id: string, rules: RuleSet, items: PdfItem[], mode: ExistingMarksMode): void {
    const doc = this.docs.get(id)!;
    const found = detectMarks(id, nodeById(id).content ?? 'plain', items, rules);
    if (mode === 'replace') doc.marks = found; else this.merge(id, found);
    doc.status = doc.marks.length ? 'draft' : 'none';
  }

  private merge(id: string, found: Mark[]): number {
    const doc = this.docs.get(id)!;
    let added = 0;
    for (const m of found) {
      const clash = doc.marks.some(o => o.page === m.page && Math.abs(o.y - m.y) < 2 && o.x < m.x + m.w && m.x < o.x + o.w);
      if (!clash) { doc.marks.push(m); added++; }
    }
    return added;
  }

  /**
   * Called every time the Redactions page opens. In the "New findings" flow the first visit shows the marks auto-detect
   * found while the person was away (under "New", the menu counter goes away); the visit after that clears them.
   */
  visit(): void {
    this.visits++;
    if (this.freshSeen) {
      this.docs.forEach(d => d.marks.forEach(m => delete m.isNew));
      this.freshSeen = false; this.freshPending = false;
    } else if (this.freshPending) this.freshSeen = true;
  }
  /** Green counter in the menu: new marks the person has not looked at yet (New findings flow only). */
  newBadge(): number | null {
    if (!this.freshPending || this.freshSeen) return null;
    let n = 0; this.docs.forEach(d => d.marks.forEach(m => { if (m.isNew) n++; }));
    return n || null;
  }

  /**
   * "New findings" flow: a project that was already redacted — folders have auto-detect on, most documents carry marks
   * in different statuses, and auto-detect has since found extra marks in a few of them.
   */
  async seedFindings(): Promise<void> {
    const epoch = this.epoch;
    const items = await this.pdf.items();
    if (epoch !== this.epoch) return;
    const tpl = (id: string) => this.templates.find(t => t.id === id)!;
    const plan: { ids: string[]; tpl: string; status: DocStatus; applied?: boolean }[] = [
      { ids: ['d7', 'f2'], tpl: 'tpl-ma', status: 'draft' },
      { ids: ['f3'], tpl: 'tpl-nda', status: 'draft' },
      { ids: ['f4'], tpl: 'tpl-ma', status: 'ready' },
      { ids: ['f5'], tpl: 'tpl-nda', status: 'reviewed' },
      { ids: ['d8', 'd9'], tpl: 'tpl-nda', status: 'draft', applied: true },
    ];
    for (const g of plan) {
      const t = tpl(g.tpl);
      const ids = this.files(g.ids);
      g.ids.forEach(i => { if (!this.roots.includes(i)) this.roots.push(i); if (nodeById(i).kind === 'folder') this.autoDetect.add(i); });
      this.runs.push({ id: newId('run'), seq: ++this.seq, ts: Date.now() - 3600_000 * (this.seq + 2), files: ids, templateId: t.id, templateName: t.name,
        rules: cloneRules(t), at: `${TODAY}, 09:${String(10 + this.seq).padStart(2, '0')}`, user: USER });
      for (const id of ids) {
        const marks = detectMarks(id, nodeById(id).content ?? 'plain', items, t);
        if (g.applied) marks.forEach(m => (m.state = 'applied'));
        this.docs.set(id, { status: g.applied ? 'applied' : g.status, marks });
      }
    }
    // auto-detect found more in a few Draft folders / files after the last visit
    ['d7', 'd2-1', 'd3-1'].forEach((id, k) => {
      const doc = this.docs.get(id);
      if (!doc || doc.marks.length < 3) return;
      doc.marks.push(...doc.marks.slice(0, [5, 5, 10][k]).map(m => ({ ...m, id: newId('m'), y: m.y + 16, isNew: true, state: 'draft' as const })));
      doc.status = 'draft';
    });
    this.freshPending = true; this.freshSeen = false;
  }

  // ── Statuses (PRD #9, #10 — manual only) ─────────────────────────────────
  canSetStatus(id: string): boolean {
    const s = this.status(id);
    return this.count(id, 'draft') > 0 && (s === 'draft' || s === 'ready' || s === 'reviewed') && !this.applying.has(id);
  }

  setStatus(ids: string[], status: ManualStatus): number {
    let n = 0;
    for (const id of ids) if (this.canSetStatus(id)) { this.docs.get(id)!.status = status; n++; }
    return n;
  }

  /** Applies the draft part. The document shows "Applying..." for a moment, then "Applied". */
  apply(ids: string[]): number {
    let n = 0;
    const epoch = this.epoch;
    for (const id of ids) {
      const doc = this.docs.get(id);
      if (!doc || !this.count(id, 'draft') || doc.status === 'detecting') continue;
      doc.marks.forEach(m => (m.state = 'applied'));
      doc.status = 'applied';
      this.applying.add(id);
      this.timers.push(setTimeout(() => { if (epoch === this.epoch) this.applying.delete(id); }, 1800));
      n++;
    }
    return n;
  }

  /** Takes applied redaction back to draft marks so it can be reviewed or changed again. */
  unredact(ids: string[]): number {
    let n = 0;
    for (const id of ids) {
      const doc = this.docs.get(id);
      if (!doc || !this.count(id, 'applied')) continue;
      doc.marks.forEach(m => (m.state = 'draft'));
      doc.status = 'draft';
      n++;
    }
    return n;
  }

  /** Removes every mark in the document with the same text as the given one ("Delete from all pages"). */
  removeSame(id: string, markId: string): number {
    const doc = this.docs.get(id);
    const m = doc?.marks.find(x => x.id === markId);
    if (!doc || !m) return 0;
    const before = doc.marks.length;
    doc.marks = doc.marks.filter(x => x.text.toLowerCase() !== m.text.toLowerCase() || x.kind !== m.kind);
    if (!doc.marks.length) doc.status = 'none';
    return before - doc.marks.length;
  }

  removeMark(id: string, markId: string): void {
    const doc = this.docs.get(id);
    if (!doc) return;
    doc.marks = doc.marks.filter(m => m.id !== markId);
    if (!doc.marks.length) doc.status = 'none';
  }

  // ── Marks across all documents (Marks tab) ───────────────────────────────
  /** Marks grouped by category, then by text. */
  markCategories(): MarkCat[] {
    const cats = new Map<string, MarkCat>();
    const order: string[] = [...PII_CATEGORIES.map(c => c.id as string), 'keyword', 'manual'];
    this.docs.forEach((d, docId) => d.marks.forEach(m => {
      let c = cats.get(m.kind);
      if (!c) { c = { kind: m.kind, label: m.kind === 'keyword' ? 'Custom terms' : CATEGORY_LABEL[m.kind], draft: 0, applied: 0, fresh: 0, docs: [], words: [], added: TODAY }; cats.set(m.kind, c); }
      const key = m.text.toLowerCase();
      let w = c.words.find(x => x.key === key);
      if (!w) { w = { key, kind: m.kind, text: m.text, draft: 0, applied: 0, fresh: 0, docs: [], added: TODAY }; c.words.push(w); }
      for (const t of [c, w]) {
        t[m.state === 'draft' ? 'draft' : 'applied']++;
        if (m.isNew) t.fresh++;
        if (!t.docs.includes(docId)) t.docs.push(docId);
      }
    }));
    return [...cats.values()].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
      .map(c => ({ ...c, words: c.words.sort((a, b) => (b.draft + b.applied) - (a.draft + a.applied)) }));
  }
  /** Per-document counts of one mark word (or of a whole category when text is null). */
  docsOfMark(kind: MarkKind, text: string | null): { docId: string; n: number }[] {
    const out: { docId: string; n: number }[] = [];
    this.docs.forEach((d, docId) => {
      const n = d.marks.filter(m => m.kind === kind && (text === null || m.text.toLowerCase() === text.toLowerCase())).length;
      if (n) out.push({ docId, n });
    });
    return out;
  }
  countMarks(kind: MarkKind, text: string | null): { marks: number; docs: number } {
    const d = this.docsOfMark(kind, text);
    return { marks: d.reduce((n, x) => n + x.n, 0), docs: d.length };
  }
  /** "Delete from all files": drops the mark (or the whole category) in every document. */
  deleteMarks(kind: MarkKind, text: string | null): { marks: number; docs: number } {
    const res = this.countMarks(kind, text);
    this.docs.forEach(d => {
      d.marks = d.marks.filter(m => !(m.kind === kind && (text === null || m.text.toLowerCase() === text.toLowerCase())));
      if (!d.marks.length && d.status !== 'detecting') d.status = 'none';
    });
    return res;
  }
  /** "Add to exceptions": the term(s) become exceptions of the chosen templates. */
  addExceptions(templateIds: string[], terms: string[]): void {
    this.templates = this.templates.map(t => {
      if (!templateIds.includes(t.id)) return t;
      const have = new Set(t.doNotRedact.map(x => x.toLowerCase()));
      const add = terms.filter(x => !have.has(x.toLowerCase()));
      return add.length ? { ...t, doNotRedact: [...t.doNotRedact, ...add], updatedOn: TODAY, changedOn: TODAY, changedSeq: ++this.seq } : t;
    });
  }

  // ── Templates (PRD #5, #6) ───────────────────────────────────────────────
  saveTemplate(name: string, rules: RuleSet): RuleTemplate {
    const t: RuleTemplate = { ...cloneRules(rules), id: newId('tpl'), name, updatedOn: TODAY, changedSeq: ++this.seq };
    this.templates = [...this.templates, t];
    return t;
  }
  updateTemplate(id: string, rules: RuleSet, name?: string): void {
    this.templates = this.templates.map(t => (t.id === id
      ? { ...t, ...cloneRules(rules), name: name ?? t.name, updatedOn: TODAY, changedOn: TODAY, changedSeq: ++this.seq } : t));
  }
  renameTemplate(id: string, name: string): void { this.templates = this.templates.map(t => (t.id === id ? { ...t, name, updatedOn: TODAY } : t)); }
  /** Returns the removed template and its position so the toast's Undo can put it back. */
  deleteTemplate(id: string): { t: RuleTemplate; index: number } | null {
    const index = this.templates.findIndex(t => t.id === id);
    if (index < 0) return null;
    const t = this.templates[index];
    this.templates = this.templates.filter(x => x.id !== id);
    return { t, index };
  }
  restoreTemplate(t: RuleTemplate, index: number): void {
    const next = [...this.templates];
    next.splice(Math.min(index, next.length), 0, t);
    this.templates = next;
  }
  template(id: string | null): RuleTemplate | undefined { return this.templates.find(t => t.id === id); }

  /** Everything in the project, used by "Apply all marks". */
  allTracked(): string[] { return NODES.filter(n => n.kind === 'file' && this.inRedaction(n.id)).map(n => n.id); }
}
