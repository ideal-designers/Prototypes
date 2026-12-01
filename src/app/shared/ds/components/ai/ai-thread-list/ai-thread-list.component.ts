import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FvdrIconComponent } from '../../../icons/icon.component';
import { TooltipDirective } from '../../tooltip/tooltip.directive';
import { DroplistComponent, DroplistItem } from '../../droplist/droplist.component';
import { AiThread } from '../ai.models';

interface ThreadGroup {
  label: string;
  threads: AiThread[];
}

/**
 * Chat history — Figma AI-Assistant approved chat, "Flyout - Chats V1" (2735:58325),
 * as used in V0 → V1.1 (e.g. 2741:151417).
 *
 *   Header      "Chats" (Label M) + collapse (sidepanel icon) — optional
 *   New         chat-add icon · "New" · ⌘N
 *   Groups      "Pinned" and "Recents" (Caption 2, secondary) — each collapses with its chevron
 *   Rows        40px · 24px sides · Body 3, one line with ellipsis · active row primary-50
 *               hover: stone fill + Pin / Unpin and "…" (Rename · Delete)
 *
 * In a VDR a thread is also a record of what was asked about the room, so deletion
 * should be confirmed by the host, and pinning matters for long deals.
 */
@Component({
  selector: 'fvdr-ai-thread-list',
  standalone: true,
  imports: [CommonModule, FvdrIconComponent, TooltipDirective, DroplistComponent],
  template: `
    <nav class="threads" aria-label="Chats">
      <header class="threads__head" *ngIf="title">
        <span class="threads__heading">{{ title }}</span>
        <button *ngIf="collapsible" type="button" class="threads__icon-btn" fvdrTooltip="Close sidebar" aria-label="Close sidebar"
                (click)="collapsed.emit()"><fvdr-icon name="sidepanel-left"></fvdr-icon></button>
      </header>

      <button *ngIf="showNew" type="button" class="threads__new" (click)="newChat.emit()">
        <span class="threads__new-icon"><fvdr-icon name="chat-add"></fvdr-icon></span>
        <span class="threads__new-label">New</span>
        <span class="threads__shortcut" *ngIf="newShortcut">{{ newShortcut }}</span>
      </button>

      <p class="threads__empty" *ngIf="!threads.length">No chats yet.</p>

      <section class="threads__group" *ngFor="let group of groups">
        <button type="button" class="threads__label" *ngIf="group.label"
                [attr.aria-expanded]="!closedGroups.has(group.label)" (click)="toggleGroup(group.label)">
          {{ group.label }}
          <fvdr-icon [name]="closedGroups.has(group.label) ? 'chevron-right' : 'chevron-down'"></fvdr-icon>
        </button>

        <ng-container *ngIf="!closedGroups.has(group.label)">
          <div class="threads__row" *ngFor="let t of group.threads"
               [class.threads__row--active]="t.id === activeId" [class.threads__row--menu]="menuFor === t.id">
            <button type="button" class="threads__main" [attr.aria-current]="t.id === activeId ? 'page' : null"
                    [attr.title]="t.title" (click)="opened.emit(t)">{{ t.title }}</button>

            <span class="threads__actions">
              <button type="button" class="threads__icon-btn threads__icon-btn--s" [fvdrTooltip]="t.pinned ? 'Unpin' : 'Pin'"
                      [attr.aria-label]="t.pinned ? 'Unpin' : 'Pin'" (click)="pinned.emit(t)">
                <fvdr-icon name="pin"></fvdr-icon>
              </button>
              <button type="button" class="threads__icon-btn threads__icon-btn--s" fvdrTooltip="More" aria-label="More actions"
                      [attr.aria-expanded]="menuFor === t.id" (click)="toggleMenu(t, $event)">
                <fvdr-icon name="more"></fvdr-icon>
              </button>
            </span>

            <fvdr-droplist *ngIf="menuFor === t.id" class="threads__menu" [items]="menuItems" [minWidth]="160"
                           (click)="$event.stopPropagation()" (itemClick)="onMenu($event, t)"></fvdr-droplist>
          </div>
        </ng-container>
      </section>
    </nav>
  `,
  styles: [`
    :host { display: block; font-family: var(--font-family); }

    .threads { display: flex; flex-direction: column; gap: var(--space-1); padding: var(--space-2) 0; }

    .threads__head { display: flex; align-items: center; justify-content: space-between; padding: 0 var(--space-3) 0 var(--space-6); }
    .threads__heading {
      min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      font-size: var(--text-label-m-size); line-height: var(--text-label-m-lh); font-weight: var(--text-label-m-weight);
      color: var(--color-text-primary);
    }

    .threads__icon-btn {
      flex: none; display: inline-flex; align-items: center; justify-content: center;
      width: var(--space-10); height: var(--space-10); padding: 0;
      border: none; background: transparent; border-radius: var(--radius-sm); cursor: pointer;
      font-size: var(--space-4); color: var(--color-text-secondary);
    }
    .threads__icon-btn:hover { background: var(--color-hover-bg); color: var(--color-text-primary); }
    .threads__icon-btn--s { width: var(--space-6); height: var(--space-6); }

    /* New — 40 high, icon in a 40px zone, ⌘N on the right */
    .threads__new {
      display: flex; align-items: center; width: 100%; height: var(--space-10);
      padding: 0 var(--space-6) 0 var(--space-3); margin-bottom: var(--space-2); box-sizing: border-box;
      border: none; background: transparent; cursor: pointer; text-align: left;
      font-family: var(--font-family); font-size: var(--text-body3-size); line-height: var(--text-body3-lh);
      color: var(--color-text-primary);
    }
    .threads__new:hover { background: var(--color-stone-200); }
    .threads__new-icon { display: inline-flex; align-items: center; justify-content: center; width: var(--space-10); height: var(--space-10); font-size: var(--space-4); color: var(--color-text-secondary); }
    .threads__new-label { flex: 1; }
    .threads__shortcut { color: var(--color-text-placeholder); }

    .threads__empty { margin: 0; padding: var(--space-2) var(--space-6); font-size: var(--text-body3-size); color: var(--color-text-secondary); }

    .threads__group { display: flex; flex-direction: column; }
    .threads__group + .threads__group { margin-top: var(--space-3); }

    /* Group title — Caption 2, secondary, collapses with its chevron */
    .threads__label {
      display: inline-flex; align-items: center; gap: var(--space-1); align-self: stretch;
      height: var(--space-8); padding: 0 var(--space-2) 0 var(--space-6);
      border: none; background: transparent; cursor: pointer; text-align: left;
      font-family: var(--font-family); font-size: var(--text-caption2-size); line-height: var(--text-caption2-lh); font-weight: var(--text-caption2-weight);
      color: var(--color-text-secondary);
    }
    .threads__label fvdr-icon { font-size: var(--font-size-base); }
    .threads__label:hover { color: var(--color-text-primary); }

    /* Rows — 40 high, 24 sides, Body 3, active primary-50 */
    .threads__row { position: relative; display: flex; align-items: center; gap: var(--space-1); height: var(--space-10); padding: 0 var(--space-2) 0 0; }
    .threads__row:hover, .threads__row--menu { background: var(--color-stone-200); }
    .threads__row--active, .threads__row--active:hover { background: var(--color-primary-50); }
    .threads__main {
      flex: 1; min-width: 0; height: 100%; padding: 0 var(--space-2) 0 var(--space-6);
      border: none; background: transparent; cursor: pointer; text-align: left;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      font-family: var(--font-family); font-size: var(--text-body3-size); line-height: var(--text-body3-lh);
      color: var(--color-text-primary);
    }
    .threads__actions { display: none; align-items: center; gap: var(--space-1); flex: none; }
    .threads__row:hover .threads__actions, .threads__row--menu .threads__actions, .threads__row:focus-within .threads__actions { display: inline-flex; }

    .threads__menu { position: absolute; top: calc(100% - var(--space-1)); right: var(--space-2); z-index: var(--z-dropdown); }
  `],
})
export class AiThreadListComponent {
  private _threads: AiThread[] = [];
  groups: ThreadGroup[] = [];
  closedGroups = new Set<string>();
  menuFor: string | null = null;

  readonly menuItems: DroplistItem[] = [
    { id: 'rename', label: 'Rename', icon: 'edit' },
    { id: 'delete', label: 'Delete', icon: 'trash', variant: 'danger' },
  ];

  @Input()
  set threads(value: AiThread[]) {
    this._threads = value ?? [];
    this.groups = this.buildGroups();
  }
  get threads(): AiThread[] { return this._threads; }

  @Input() activeId?: string;

  /** Header title — "Chats". Empty hides the header. */
  @Input() title = 'Chats';
  /** Show the collapse (sidepanel) button in the header. */
  @Input() collapsible = true;
  @Input() showNew = true;
  @Input() newShortcut = '⌘N';

  /**
   * false (default, approved design) — "Pinned" and "Recents".
   * true — one group per `updatedAt` label after Pinned.
   */
  @Input()
  set groupByDay(value: boolean) {
    this._groupByDay = value;
    this.groups = this.buildGroups();
  }
  get groupByDay(): boolean { return this._groupByDay; }
  private _groupByDay = false;

  @Output() opened = new EventEmitter<AiThread>();
  @Output() renamed = new EventEmitter<AiThread>();
  @Output() pinned = new EventEmitter<AiThread>();
  @Output() deleted = new EventEmitter<AiThread>();
  @Output() newChat = new EventEmitter<void>();
  @Output() collapsed = new EventEmitter<void>();

  toggleGroup(label: string): void {
    this.closedGroups.has(label) ? this.closedGroups.delete(label) : this.closedGroups.add(label);
  }

  toggleMenu(t: AiThread, e: Event): void {
    e.stopPropagation();
    this.menuFor = this.menuFor === t.id ? null : t.id;
  }

  onMenu(item: DroplistItem, t: AiThread): void {
    this.menuFor = null;
    if (item.id === 'rename') this.renamed.emit(t);
    if (item.id === 'delete') this.deleted.emit(t);
  }

  @HostListener('document:click')
  closeMenu(): void { this.menuFor = null; }

  /** Pinned first, then Recents — or one group per `updatedAt` label. */
  private buildGroups(): ThreadGroup[] {
    const pinned = this._threads.filter(t => t.pinned);
    const rest = this._threads.filter(t => !t.pinned);
    const groups: ThreadGroup[] = [];

    if (pinned.length) groups.push({ label: 'Pinned', threads: pinned });

    if (!this._groupByDay) {
      if (rest.length) groups.push({ label: 'Recents', threads: rest });
      return groups;
    }

    for (const thread of rest) {
      const last = groups.at(-1);
      if (last && last.label === thread.updatedAt) last.threads.push(thread);
      else groups.push({ label: thread.updatedAt, threads: [thread] });
    }
    return groups;
  }
}
