import { Component, inject } from '@angular/core';
import { NgIf } from '@angular/common';
import { ToastHostComponent, ToastService } from '../../shared/ds';
import { HolidayBannerComponent } from './holiday-banner.component';
import { HolidayBannerCompactComponent } from './holiday-banner-compact.component';

/**
 * Usage example + every state on one page (handy for QA and screenshots).
 * The unwrap flow here is a stub: in the product, `opened` flips after the claim request succeeds.
 */
@Component({
  selector: 'fvdr-holiday-banners-demo',
  standalone: true,
  imports: [NgIf, HolidayBannerComponent, HolidayBannerCompactComponent, ToastHostComponent],
  template: `
    <div class="demo">
      <h3>Large · interactive</h3>
      <fvdr-holiday-banner *ngIf="bigVisible" [opened]="opened" (unwrap)="onUnwrap()" (closed)="bigVisible = false"></fvdr-holiday-banner>

      <h3>Large · opened</h3>
      <fvdr-holiday-banner [opened]="true"></fvdr-holiday-banner>

      <h3>Compact · collapsed (hover it) / expanded / opened</h3>
      <div class="row">
        <fvdr-holiday-banner-compact *ngIf="miniVisible" [opened]="opened" (unwrap)="onUnwrap()" (closed)="miniVisible = false"></fvdr-holiday-banner-compact>
        <div class="slot"><fvdr-holiday-banner-compact [expanded]="true"></fvdr-holiday-banner-compact></div>
        <div class="slot"><fvdr-holiday-banner-compact [expanded]="true" [opened]="true"></fvdr-holiday-banner-compact></div>
      </div>
      <fvdr-toast-host></fvdr-toast-host>
    </div>
  `,
  styles: [`
    .demo { display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-6); font-family: var(--font-family); }
    h3 { margin: var(--space-4) 0 0; font-size: var(--font-size-base); color: var(--color-text-secondary); font-weight: var(--font-weight-semi); }
    .row { display: flex; gap: var(--space-6); align-items: flex-start; }
    .slot { height: 164px; }
    .row { padding-bottom: 130px; }
  `],
})
export class HolidayBannersDemoComponent {
  private toast = inject(ToastService);
  opened = false;
  bigVisible = true;
  miniVisible = true;

  onUnwrap(): void {
    if (this.opened) return;
    // TODO(product): call the claim endpoint; flip `opened` and show the toast only on success.
    this.opened = true;
    this.toast.show({ variant: 'success', title: 'You got there first', message: 'A complimentary Advisory session is waiting in your rewards.' });
  }
}
