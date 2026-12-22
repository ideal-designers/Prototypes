import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { DS_COMPONENTS } from '../../shared/ds';
import type { HeaderNavItem } from '../../shared/ds';

type PortalSection = 'prototypes' | 'ds' | 'docs' | 'stats';

const SECTION_ROUTES: Record<PortalSection, string> = {
  prototypes: '/',
  ds: '/ds',
  docs: '/docs',
  stats: '/stats',
};

/**
 * Shared shell for the prototype platform's own pages — dashboard (/),
 * design system (/ds, /ds/:id), session guide (/docs) and statistics (/stats).
 * One DS header with section nav; pages render below it.
 * Pages read `--portal-header-h` to offset sticky / full-height layouts.
 */
@Component({
  selector: 'fvdr-portal-shell',
  standalone: true,
  imports: [RouterOutlet, ...DS_COMPONENTS],
  template: `
    <div class="portal">
      <fvdr-header class="portal__header" appName="FVDR Prototypes"
                   [navItems]="navItems" [activeNavId]="active()"
                   (navClick)="go($any($event))" (logoClick)="go('prototypes')">
        @if (account(); as acc) {
          <div header-actions class="account">
            @if (acc.email) { <span class="account__name">{{ acc.email }}</span> }
            <fvdr-btn variant="secondary" size="s" label="Log out" (clicked)="logout()" />
          </div>
        }
      </fvdr-header>
      <main class="portal__content">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .portal {
      --portal-header-h: var(--space-16);
      min-height: 100vh;
      background: var(--color-stone-0);
      font-family: var(--font-family);
    }
    .account { display: flex; align-items: center; gap: var(--space-3); }
    .account__name {
      font-size: var(--text-body2-size); color: var(--color-text-secondary);
      max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    @media (max-width: 767px) { .account__name { display: none; } }
    /* Phones: no room for the name next to Log out; the Prototypes icon leads to the same page */
    @media (max-width: 479px) { .portal__header ::ng-deep .header__logo { display: none; } }
    .portal__header {
      display: block;
      position: sticky; top: 0;
      z-index: var(--z-sticky);
    }
  `],
})
export class PortalShellComponent {
  private readonly router = inject(Router);

  readonly navItems: HeaderNavItem[] = [
    { id: 'prototypes', label: 'Prototypes',     icon: 'nav-projects', activeIcon: 'nav-projects-active' },
    { id: 'ds',         label: 'Design system',  icon: 'grid-view' },
    { id: 'docs',       label: 'Session guide',  icon: 'documents', activeIcon: 'documents-active' },
    { id: 'stats',      label: 'Statistics',     icon: 'nav-reports', activeIcon: 'nav-reports-active' },
  ];

  readonly active = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => sectionOf(e.urlAfterRedirects)),
    ),
    { initialValue: sectionOf(this.router.url) },
  );

  /** Signed-in account from middleware.js; stays null on ng serve (no middleware there) */
  readonly account = signal<{ email: string | null } | null>(null);

  constructor() {
    fetch('/auth/me', { credentials: 'same-origin' })
      .then(r => (r.ok && (r.headers.get('content-type') || '').includes('application/json') ? r.json() : null))
      .then(data => data && this.account.set({ email: data.email ?? null }))
      .catch(() => {});
  }

  /** Clears the session cookie on the server, which then shows the sign-in screen */
  logout(): void {
    location.href = '/auth/logout';
  }

  go(section: PortalSection): void {
    this.router.navigateByUrl(SECTION_ROUTES[section]);
  }
}

function sectionOf(url: string): PortalSection {
  const path = url.split(/[?#]/)[0];
  if (path === '/ds' || path.startsWith('/ds/')) return 'ds';
  if (path.startsWith('/docs')) return 'docs';
  if (path.startsWith('/stats')) return 'stats';
  return 'prototypes';
}
