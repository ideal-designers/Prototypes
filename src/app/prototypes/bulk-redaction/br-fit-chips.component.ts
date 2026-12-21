import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, Input, NgZone, OnChanges, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DS_COMPONENTS } from '../../shared/ds';

/**
 * A row of chips that adapts to the width of its cell: the chips that do not fit collapse into a "+N" counter.
 * Many chips → "A  B  +3"; narrower → "A  +4"; nothing fits → "5 categories". The exceptions chip always stays.
 * Double click on a column resize handle asks for `brHugWidth()` to get the width of the fully expanded row.
 */
@Component({
  selector: 'fvdr-br-fit-chips',
  standalone: true,
  imports: [CommonModule, ...DS_COMPONENTS],
  template: `
    <div class="row">
      <ng-container *ngIf="summary; else list"><fvdr-chip [label]="summary" variant="indigo" size="m"></fvdr-chip></ng-container>
      <ng-template #list>
        <fvdr-chip *ngFor="let c of shown" [label]="c" variant="indigo" size="m"></fvdr-chip>
        <fvdr-chip *ngIf="plus > 0" [label]="'+' + plus" variant="indigo" size="m"></fvdr-chip>
      </ng-template>
      <fvdr-chip *ngIf="excLabel" [label]="excLabel" variant="orange" size="m"></fvdr-chip>
    </div>
    <!-- invisible probes used to measure every chip -->
    <div class="probe" #probe aria-hidden="true">
      <fvdr-chip *ngFor="let c of labels" class="p-cat" [label]="c" variant="indigo" size="m"></fvdr-chip>
      <fvdr-chip *ngFor="let k of plusProbes" class="p-plus" [label]="'+' + k" variant="indigo" size="m"></fvdr-chip>
      <fvdr-chip class="p-sum" [label]="summaryLabel" variant="indigo" size="m"></fvdr-chip>
      <fvdr-chip *ngIf="excLabel" class="p-exc" [label]="excLabel" variant="orange" size="m"></fvdr-chip>
    </div>
  `,
  styles: [`
    :host { display: block; position: relative; min-width: 0; }
    .row { display: flex; align-items: center; gap: var(--space-1); flex-wrap: nowrap; overflow: hidden; }
    .row > * { flex: 0 0 auto; }
    .probe { position: absolute; left: 0; top: 0; visibility: hidden; pointer-events: none; display: flex; gap: var(--space-1); width: max-content; height: 0; overflow: hidden; }
  `],
})
export class BrFitChipsComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() labels: string[] = [];
  @Input() exceptions = 0;
  @ViewChild('probe') probe!: ElementRef<HTMLElement>;

  shown: string[] = [];
  plus = 0;
  summary = '';
  private ro?: ResizeObserver;
  private raf = 0;

  constructor(private host: ElementRef<HTMLElement>, private cd: ChangeDetectorRef, private zone: NgZone) {
    (host.nativeElement as any).brHugWidth = () => this.fullWidth();
    host.nativeElement.setAttribute('data-brc-hug', '');
  }

  get excLabel(): string { return this.exceptions ? this.exceptions + (this.exceptions === 1 ? ' exception' : ' exceptions') : ''; }
  get summaryLabel(): string { return this.labels.length === 1 ? this.labels[0] : this.labels.length + ' categories'; }
  get plusProbes(): number[] { return Array.from({ length: Math.max(0, this.labels.length - 1) }, (_, i) => i + 1); }

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.ro = new ResizeObserver(() => this.queue());
      this.ro.observe(this.host.nativeElement);
    });
    this.queue();
  }
  private sig = '';
  ngOnChanges(): void {
    const sig = this.labels.join('|') + '#' + this.exceptions;
    if (sig === this.sig) return;                // the parent may hand over a fresh array with the same content
    this.sig = sig;
    if (this.probe) this.queue();
  }
  ngOnDestroy(): void { this.ro?.disconnect(); cancelAnimationFrame(this.raf); }

  private queue(): void {
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => this.fit());
  }

  private widths(sel: string): number[] {
    return Array.from(this.probe.nativeElement.querySelectorAll<HTMLElement>(sel)).map(e => e.getBoundingClientRect().width);
  }
  private gap(): number { return parseFloat(getComputedStyle(this.probe.nativeElement).columnGap || '4') || 4; }

  /** Width of the row with every chip visible. */
  fullWidth(): number {
    if (!this.probe) return 0;
    const w = [...this.widths('.p-cat'), ...this.widths('.p-exc')];
    return w.reduce((a, b) => a + b, 0) + this.gap() * Math.max(0, w.length - 1);
  }

  private fit(): void {
    if (!this.probe) return;
    const avail = this.host.nativeElement.clientWidth;
    const cats = this.widths('.p-cat'), plus = this.widths('.p-plus'), sum = this.widths('.p-sum')[0] || 0, exc = this.widths('.p-exc')[0] || 0;
    const g = this.gap(); const n = cats.length;
    let m = n;
    for (; m >= 1; m--) {
      const parts = cats.slice(0, m).concat(m < n ? [plus[n - m - 1] || 0] : [], exc ? [exc] : []);
      const total = parts.reduce((a, b) => a + b, 0) + g * (parts.length - 1);
      if (total <= avail) break;
    }
    let next: { shown: string[]; plus: number; summary: string };
    if (m >= 1) next = { shown: this.labels.slice(0, m), plus: n - m, summary: '' };
    else next = { shown: [], plus: 0, summary: n ? this.summaryLabel : '' };
    void sum;
    if (next.plus !== this.plus || next.summary !== this.summary || next.shown.length !== this.shown.length) {
      this.zone.run(() => { this.shown = next.shown; this.plus = next.plus; this.summary = next.summary; this.cd.detectChanges(); });
    }
  }
}
