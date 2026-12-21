import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DS_COMPONENTS } from '../../shared/ds';
import type { StatusChipPick } from '../../shared/ds';
import type { StView } from './bulk-redaction.data';

/**
 * The document-status chip used by the Redactions table, the Documents list and the viewer header:
 * no mark counts inside, "Applied + Draft" shows two chips, and only the not-yet-applied part has the dropdown arrow.
 */
@Component({
  selector: 'fvdr-br-status',
  standalone: true,
  imports: [CommonModule, ...DS_COMPONENTS],
  template: `
    <ng-container [ngSwitch]="v.kind">
      <span *ngSwitchCase="'none'" class="dash">—</span>
      <fvdr-status-chip *ngSwitchCase="'detecting'" status="detecting"></fvdr-status-chip>
      <fvdr-status-chip *ngSwitchCase="'applying'" status="detecting" label="Applying..."></fvdr-status-chip>
      <fvdr-status-chip *ngSwitchCase="'mixed'" status="draft" label="Mixed"></fvdr-status-chip>
      <fvdr-status-chip *ngSwitchCase="'applied'" status="applied"></fvdr-status-chip>
      <span *ngSwitchCase="'combo'" class="combo">
        <fvdr-status-chip status="applied"></fvdr-status-chip>
        <fvdr-status-chip [status]="$any(v.rest)" [menu]="v.menu && !readonly" (picked)="picked.emit($event)"></fvdr-status-chip>
      </span>
      <fvdr-status-chip *ngSwitchDefault [status]="$any(v.kind)" [menu]="v.menu && !readonly" (picked)="picked.emit($event)"></fvdr-status-chip>
    </ng-container>
  `,
  styles: [`
    :host { display: inline-flex; align-items: center; min-width: 0; }
    .combo { display: inline-flex; align-items: center; gap: var(--space-2); }
    .dash { color: var(--color-text-secondary); }
  `],
})
export class BrStatusComponent {
  @Input() v: StView = { kind: 'none', menu: false };
  /** Show the status only (no dropdown), e.g. inside a drawer. */
  @Input() readonly = false;
  @Output() picked = new EventEmitter<StatusChipPick>();
}
