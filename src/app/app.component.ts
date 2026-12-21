import { Component, computed, inject } from '@angular/core';
import { NavigationEnd, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { HeatmapComponent } from './components/heatmap/heatmap.component';
import { AnnotateComponent } from './components/annotate/annotate.component';
import { ProtoToolsService } from './services/proto-tools.service';

@Component({
  selector: 'fvdr-root',
  standalone: true,
  imports: [RouterOutlet, HeatmapComponent, AnnotateComponent],
  template: `
    <router-outlet />
    @if (showTools()) {
      <fvdr-heatmap />
      <fvdr-annotate />
    }
  `,
  styles: [`
    :host { display: block; }
  `],
})
export class AppComponent {
  private router = inject(Router);
  private tools = inject(ProtoToolsService);

  private slug = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => slugOf(e.urlAfterRedirects)),
    ),
    // Read the address bar up front so a hidden prototype never flashes the FABs on load
    { initialValue: slugOf(typeof location !== 'undefined' ? location.pathname : '') },
  );

  /** Heatmap + comments FABs, unless the prototype's dashboard toggle turned them off */
  readonly showTools = computed(() => !this.tools.hidden().has(this.slug()));

  constructor() {
    this.tools.load();
    this.keepShareVisitorsInScope();
  }

  /**
   * A visitor who came through a test link (/s/<token>, see middleware.js) may open
   * only that prototype. The server enforces it on page loads; this covers in-app
   * links, which never reach the server.
   */
  private keepShareVisitorsInScope(): void {
    const scope = shareScope();
    if (!scope) return;
    this.router.events
      .pipe(filter((e): e is NavigationStart => e instanceof NavigationStart))
      .subscribe(e => {
        const path = e.url.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
        if (path !== scope && !path.startsWith(scope + '/')) {
          this.router.navigateByUrl(scope, { replaceUrl: true });
        }
      });
  }
}

/** Route a test link was opened for, from the cookie middleware.js sets */
function shareScope(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)proto_scope=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function slugOf(url: string): string {
  return url.replace(/^\//, '').split(/[/?#]/)[0];
}
