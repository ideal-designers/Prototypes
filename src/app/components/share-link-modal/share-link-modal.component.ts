import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DS_COMPONENTS, ToastService } from '../../shared/ds';
import type { SegmentItem } from '../../shared/ds';

/** One row of api/share-links.js */
interface ShareLink {
  id: string;
  url: string;
  path: string;
  title: string;
  created_at: string;
  expires_at: string;
  created_by?: string | null;
}

/**
 * "Share for testing" — creates a time-limited link that opens one prototype
 * without the team password (see middleware.js), lists the live links and
 * lets anyone on the team deactivate them.
 */
@Component({
  selector: 'fvdr-share-link-modal',
  standalone: true,
  imports: [CommonModule, ...DS_COMPONENTS],
  template: `
    <fvdr-modal [visible]="!!slug" title="Share for testing" [subtitle]="title" size="m"
                [confirmLabel]="creating ? 'Creating…' : 'Create link'" cancelLabel="Close" cancelVariant="secondary"
                [confirmDisabled]="creating"
                (confirmed)="create()" (cancelled)="close()" (closed)="close()">
      <div class="share">
        <p class="share__text">
          People with the link can open only this prototype, without the team password.
          The link stops working when it expires or when you deactivate it.
        </p>

        <div class="share__field">
          <span class="share__label">Link works for</span>
          <fvdr-segment [items]="durations" [activeId]="days" (activeIdChange)="days = $event" />
        </div>

        <fvdr-inline-message *ngIf="error" variant="error" [message]="error" />

        <section class="share__list" aria-live="polite">
          <h3 class="share__heading">Active links</h3>
          <p *ngIf="loading" class="share__muted">Loading…</p>
          <p *ngIf="!loading && !links.length" class="share__muted">No active links yet.</p>
          <ul *ngIf="!loading && links.length" class="links">
            <li *ngFor="let link of links; trackBy: trackById" class="links__row"
                [class.links__row--new]="link.id === justCreated">
              <div class="links__main">
                <code class="links__url">{{ link.url }}</code>
                <span class="links__meta">Expires {{ link.expires_at | date: 'd MMM, HH:mm' }}<ng-container
                  *ngIf="link.created_by && link.created_by !== 'team-password'"> · {{ link.created_by }}</ng-container></span>
              </div>
              <fvdr-btn variant="ghost" size="s" iconName="copy" [iconOnly]="true"
                        ariaLabel="Copy link" (clicked)="copy(link)" />
              <fvdr-btn variant="secondary" size="s" label="Deactivate"
                        [disabled]="revoking === link.id" (clicked)="revoke(link)" />
            </li>
          </ul>
        </section>
      </div>
    </fvdr-modal>
  `,
  styles: [`
    .share { display: flex; flex-direction: column; gap: var(--space-5); }
    .share__text { margin: 0; font-size: var(--text-body2-size); color: var(--color-text-secondary); }
    .share__field { display: flex; flex-direction: column; gap: var(--space-2); }
    .share__label, .share__heading {
      margin: 0; font-size: var(--text-caption1-size); font-weight: 600; color: var(--color-text-primary);
    }
    .share__list { display: flex; flex-direction: column; gap: var(--space-2); }
    .share__muted { margin: 0; font-size: var(--text-body2-size); color: var(--color-text-secondary); }
    .links { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
    .links__row {
      display: flex; align-items: center; gap: var(--space-2);
      padding: var(--space-2) 0;
    }
    .links__row + .links__row { border-top: 1px solid var(--color-divider); }
    .links__main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--space-1); }
    .links__url {
      font-family: var(--font-family-mono); font-size: var(--text-caption1-size); color: var(--color-text-primary);
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .links__row--new .links__url { color: var(--color-primary-600); }
    .links__meta { font-size: var(--text-caption1-size); color: var(--color-text-secondary); }
  `],
})
export class ShareLinkModalComponent implements OnChanges {
  /** Prototype slug; null closes the modal */
  @Input() slug: string | null = null;
  @Input() title = '';
  @Output() closed = new EventEmitter<void>();

  private readonly toast = inject(ToastService);

  readonly durations: SegmentItem[] = [
    { id: '1', label: '1 day' },
    { id: '3', label: '3 days' },
    { id: '7', label: '7 days' },
    { id: '14', label: '14 days' },
    { id: '30', label: '30 days' },
  ];
  days = '7';
  links: ShareLink[] = [];
  loading = false;
  creating = false;
  revoking: string | null = null;
  justCreated: string | null = null;
  error = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['slug'] && this.slug) {
      this.days = '7';
      this.error = '';
      this.justCreated = null;
      this.load();
    }
  }

  trackById = (_: number, link: ShareLink) => link.id;

  private get path(): string { return `/${this.slug}`; }

  async load(): Promise<void> {
    this.loading = true;
    try {
      const data = await this.call(`/api/share-links?path=${encodeURIComponent(this.path)}`);
      this.links = data.links ?? [];
    } catch (e) {
      this.links = [];
      this.error = (e as Error).message;
    } finally {
      this.loading = false;
    }
  }

  async create(): Promise<void> {
    if (this.creating) return;
    this.creating = true;
    this.error = '';
    try {
      const data = await this.call('/api/share-links', {
        method: 'POST',
        body: JSON.stringify({ path: this.path, title: this.title, days: Number(this.days) }),
      });
      const link: ShareLink = data.link;
      this.links = [link, ...this.links];
      this.justCreated = link.id;
      await this.copy(link, 'Link created and copied');
    } catch (e) {
      this.error = (e as Error).message;
    } finally {
      this.creating = false;
    }
  }

  async revoke(link: ShareLink): Promise<void> {
    this.revoking = link.id;
    this.error = '';
    try {
      await this.call(`/api/share-links?id=${link.id}`, { method: 'DELETE' });
      this.links = this.links.filter(l => l.id !== link.id);
      this.toast.show({ variant: 'success', message: 'Link deactivated' });
    } catch (e) {
      this.error = (e as Error).message;
    } finally {
      this.revoking = null;
    }
  }

  async copy(link: ShareLink, message = 'Link copied'): Promise<void> {
    try {
      await navigator.clipboard.writeText(link.url);
      this.toast.show({ variant: 'success', message });
    } catch {
      this.toast.show({ variant: 'error', message: 'Could not access the clipboard' });
    }
  }

  close(): void {
    this.closed.emit();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async call(url: string, init: RequestInit = {}): Promise<any> {
    const res = await fetch(url, {
      ...init,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
    });
    const isJson = (res.headers.get('content-type') || '').includes('application/json');
    // ng serve answers /api/* with the SPA's index.html
    if (!isJson || res.status === 404) throw new Error('Test links work only on the deployed site.');
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
    return data;
  }
}
