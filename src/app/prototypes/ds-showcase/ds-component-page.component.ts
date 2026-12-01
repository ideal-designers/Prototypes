import { Component, ElementRef, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import {
  DS_COMPONENTS, ToastService, ToastAction, FloatingPanelItem, FilterBtnColor, RedactionMarkPage,
  FvdrPlanName, FVDR_PLAN_NAMES, SidebarNavItem,
  AiStep, AiRating, AiDocRef, AiSummaryGroup, AiReportSection, AiChatMessage, AiThread, AiPanelMode, AiFeedback,
  SmartSearchResult, DocInfoField, AiStat, AiBarItem, AiPersonRow,
  BreadcrumbItem, HeaderNavItem, HeaderAction, StatusBtnVariant,
  BadgeVariant, EmptyStateStep, EMPTY_STATE_ILLUSTRATIONS, BADGE_COLORS,
  AiScopeNode, AiScopeSelection, AiSourceFolder, AiSourceQuestion,
} from '../../shared/ds';
import { DS_REGISTRY, DS_CATEGORIES, ComponentDocEntry, ComponentStatus, ComponentCategory } from './ds-registry';

interface SidebarGroup { category: (typeof DS_CATEGORIES)[number]; items: ComponentDocEntry[]; }

@Component({
  selector: 'app-ds-component-page',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, ...DS_COMPONENTS],
  template: `
<div class="doc-page">

  <!-- ── Sidebar ──────────────────────── -->
  <aside class="doc-sidebar">
    <a class="sidebar-item" routerLink="/ds">Overview</a>
    <div class="sidebar-search">
      <fvdr-search [(ngModel)]="searchQuery" placeholder="Search components" />
    </div>
    <nav class="sidebar-nav">
      <div class="sidebar-group" *ngFor="let group of groupedRegistry; trackBy: byCategory">
        <div class="sidebar-group__label">{{ group.category.label }}</div>
        <button
          *ngFor="let item of group.items; trackBy: byEntry"
          class="sidebar-item"
          [class.sidebar-item--active]="item.id === componentId"
          [class.sidebar-item--planned]="item.status === 'planned'"
          (click)="navigate(item.id)"
        >{{ item.name }}<span class="sidebar-item__flag" *ngIf="item.status === 'planned'">planned</span></button>
      </div>
    </nav>
  </aside>

  <!-- ── Main Content ─────────────────── -->
  <main class="doc-main" *ngIf="entry">

    <!-- 1. HERO -->
    <section class="doc-hero">
      <h1 class="doc-hero__title">{{ entry.name }}</h1>
      <div class="doc-hero__meta">
        <span class="doc-hero__tag doc-hero__selector">{{ entry.selector }}</span>
        <span class="doc-hero__tag doc-hero__status" [ngClass]="statusClass(entry.status)">{{ entry.status }}</span>
        <span class="doc-hero__tag doc-hero__category">{{ categoryLabel(entry.category) }}</span>
        <a *ngIf="entry.figmaNode" class="doc-hero__tag doc-hero__figma" [href]="figmaUrl(entry.figmaNode)" target="_blank">Figma ↗</a>
      </div>
      <p class="doc-hero__desc">{{ entry.description }}</p>

      <!-- Planned = spec published, code not written yet -->
      <div class="planned-note" *ngIf="entry.status === 'planned'">
        <fvdr-icon class="planned-note__icon" name="info"></fvdr-icon>
        <span class="planned-note__body">
          <span class="planned-note__title">Planned — not built yet</span>
          <span class="planned-note__text">
            This is the agreed spec for an AI-chat component we have not implemented.
            The API sketch and the Claude prompt below are the build brief: hand them over as-is,
            then flip the status once the component lands in <code>components/ai/</code>.
          </span>
        </span>
      </div>
    </section>

    <!-- 2. OVERVIEW -->
    <section class="doc-section" *ngIf="entry.whenToUse.length || entry.whenNotToUse.length">
      <h2 class="doc-section__title">Overview</h2>
      <div class="overview-grid">
        <div class="overview-col" *ngIf="entry.whenToUse.length">
          <p class="overview-label overview-label--do">When to use</p>
          <ul class="overview-list">
            <li *ngFor="let item of entry.whenToUse">{{ item }}</li>
          </ul>
        </div>
        <div class="overview-col" *ngIf="entry.whenNotToUse.length">
          <p class="overview-label overview-label--dont">When not to use</p>
          <ul class="overview-list">
            <li *ngFor="let item of entry.whenNotToUse">{{ item }}</li>
          </ul>
        </div>
      </div>
    </section>

    <!-- 3. ANATOMY -->
    <section class="doc-section" *ngIf="entry.anatomy.length">
      <h2 class="doc-section__title">Anatomy</h2>
      <div class="anatomy-preview">
        <ng-container [ngSwitch]="componentId">

          <ng-container *ngSwitchCase="'button'">
            <div class="anatomy-wrap anatomy-wrap--button">
              <fvdr-btn label="Button" iconName="check" size="m" variant="primary"></fvdr-btn>
              <!-- Part labels -->
              <div class="anatomy-label anatomy-label--top" style="top:-42px;left:-14px">icon</div>
              <div class="anatomy-label anatomy-label--top" style="top:-42px;right:-14px">label</div>
              <div class="anatomy-label anatomy-label--left" style="left:-72px;top:50%;transform:translateY(-50%)">root</div>
              <!-- Dimensions -->
              <div class="dim-v" style="right:-48px;top:0;height:36px">36px</div>
              <div class="dim-v dim-v--left" style="left:-22px;top:0;height:8px">8</div>
              <div class="dim-v dim-v--left" style="left:-22px;bottom:0;height:8px">8</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:16px">16</div>
              <div class="dim-h" style="bottom:-28px;right:0;width:16px">16</div>
            </div>
          </ng-container>

          <ng-container *ngSwitchCase="'badge'">
            <div class="anatomy-wrap">
              <fvdr-badge label="To review" variant="yellow" icon="clock" size="m"></fvdr-badge>
              <div class="anatomy-label anatomy-label--top" style="top:-42px;left:4px">icon</div>
              <div class="anatomy-label anatomy-label--top" style="top:-42px;right:8px">label</div>
              <div class="dim-v" style="right:-44px;top:0;height:24px">24px</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:8px">8</div>
              <div class="dim-h" style="bottom:-28px;right:0;width:8px">8</div>
            </div>
          </ng-container>

          <ng-container *ngSwitchCase="'avatar'">
            <div class="anatomy-wrap">
              <fvdr-avatar initials="JS" size="lg"></fvdr-avatar>
              <!-- Part labels -->
              <div class="anatomy-label anatomy-label--top" style="top:-42px;left:50%;transform:translateX(-50%)">root</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:50%;transform:translateX(-50%)">initials</div>
              <!-- Dimensions: avatar lg = 48×48 -->
              <div class="dim-v" style="right:-44px;top:0;height:48px">48px</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:48px">48px</div>
            </div>
          </ng-container>

          <ng-container *ngSwitchCase="'input'">
            <div class="anatomy-wrap anatomy-wrap--input">
              <fvdr-input label="Email" placeholder="Enter email" iconLeft="search" helperText="We'll send a confirmation"></fvdr-input>
              <!-- Part labels -->
              <div class="anatomy-label anatomy-label--left" style="left:-68px;top:4px">label</div>
              <div class="anatomy-label anatomy-label--left" style="left:-68px;top:42px">root</div>
              <div class="anatomy-label anatomy-label--top" style="top:-42px;left:18px">icon</div>
              <div class="anatomy-label anatomy-label--top" style="top:-42px;right:24px">input</div>
              <div class="anatomy-label anatomy-label--left" style="left:-68px;bottom:2px">helper</div>
              <!-- Dimensions: field = 40px, label 20px, helper 18px, pad 8/12 -->
              <div class="dim-v" style="right:-48px;top:20px;height:40px">40px</div>
              <div class="dim-v" style="right:-48px;top:0;height:20px">20</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:12px">12</div>
              <div class="dim-h" style="bottom:-28px;right:0;width:12px">12</div>
              <div class="dim-v dim-v--left" style="left:-22px;top:20px;height:8px">8</div>
              <div class="dim-v dim-v--left" style="left:-22px;bottom:18px;height:8px">8</div>
            </div>
          </ng-container>

          <ng-container *ngSwitchCase="'modal'">
            <div class="anatomy-wrap anatomy-wrap--modal-preview">
              <div class="mock-modal">
                <div class="mock-modal__header">Confirm action</div>
                <div class="mock-modal__body">Are you sure you want to proceed?</div>
                <div class="mock-modal__footer">
                  <fvdr-btn label="Cancel" variant="secondary" size="s"></fvdr-btn>
                  <fvdr-btn label="Confirm" variant="primary" size="s"></fvdr-btn>
                </div>
              </div>
              <!-- Part labels -->
              <div class="anatomy-label anatomy-label--top" style="top:-42px;left:50%;transform:translateX(-50%)">overlay</div>
              <div class="anatomy-label anatomy-label--right" style="right:-76px;top:16px">header</div>
              <div class="anatomy-label anatomy-label--right" style="right:-76px;top:50%;transform:translateY(-50%)">body</div>
              <div class="anatomy-label anatomy-label--right" style="right:-76px;bottom:16px">actions</div>
              <!-- Dimensions: pad 24px, header ~48px, footer ~52px, radius 8px -->
              <div class="dim-v dim-v--left" style="left:-44px;top:0;height:48px">48px</div>
              <div class="dim-v dim-v--left" style="left:-44px;bottom:0;height:52px">52px</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:24px">24</div>
              <div class="dim-h" style="bottom:-28px;right:0;width:24px">24</div>
            </div>
          </ng-container>

          <!-- SIDEBAR NAV -->
          <ng-container *ngSwitchCase="'sidebar-nav'">
            <div class="anatomy-wrap anatomy-wrap--sidebar-nav">
              <div class="mock-sidebar">
                <div class="mock-sidebar__account">
                  <span class="mock-sidebar__badge">PA</span>
                  <span class="mock-sidebar__name">Project Alpha</span>
                </div>
                <div class="mock-sidebar__item mock-sidebar__item--active">
                  <span class="mock-sidebar__icon">◫</span>
                  <span class="mock-sidebar__label">Dashboard</span>
                </div>
                <div class="mock-sidebar__item">
                  <span class="mock-sidebar__icon">◳</span>
                  <span class="mock-sidebar__label">Documents</span>
                </div>
                <div class="mock-sidebar__item">
                  <span class="mock-sidebar__icon">◑</span>
                  <span class="mock-sidebar__label">Participants</span>
                </div>
                <div class="mock-sidebar__footer">
                  <span class="mock-sidebar__logo">ideals.</span>
                </div>
              </div>
              <!-- Part labels -->
              <div class="anatomy-label anatomy-label--right" style="right:-136px;top:20px">account switcher</div>
              <div class="anatomy-label anatomy-label--right" style="right:-144px;top:68px">nav item (active)</div>
              <div class="anatomy-label anatomy-label--right" style="right:-76px;top:108px">nav item</div>
              <div class="anatomy-label anatomy-label--right" style="right:-76px;bottom:16px">bottom bar</div>
              <!-- Dimensions -->
              <div class="dim-v dim-v--left" style="left:-40px;top:0;height:64px">64px</div>
              <div class="dim-v dim-v--left" style="left:-40px;top:64px;height:40px">40px</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:280px">280px</div>
            </div>
          </ng-container>

          <!-- QUICK ACCESS MENU -->
          <ng-container *ngSwitchCase="'quick-access-menu'">
            <div class="anatomy-wrap anatomy-wrap--qa-menu">
              <div class="mock-qa-menu">
                <div class="mock-qa-menu__header">
                  <span class="mock-qa-menu__title">Quick access</span>
                  <span class="mock-qa-menu__actions">⟨⟨ ‹</span>
                </div>
                <div class="mock-qa-menu__item mock-qa-menu__item--active">
                  <span class="mock-qa-menu__icon">⏱</span>
                  <span class="mock-qa-menu__label">Recent</span>
                </div>
                <div class="mock-qa-menu__item">
                  <span class="mock-qa-menu__icon">★</span>
                  <span class="mock-qa-menu__label">Favorites</span>
                </div>
                <div class="mock-qa-menu__item">
                  <span class="mock-qa-menu__icon">↑</span>
                  <span class="mock-qa-menu__label">New</span>
                </div>
                <div class="mock-qa-menu__item">
                  <span class="mock-qa-menu__icon">≡</span>
                  <span class="mock-qa-menu__label">Notes</span>
                </div>
              </div>
              <!-- Part labels -->
              <div class="anatomy-label anatomy-label--right" style="right:-72px;top:14px">header</div>
              <div class="anatomy-label anatomy-label--right" style="right:-116px;top:60px">item (active)</div>
              <div class="anatomy-label anatomy-label--right" style="right:-56px;top:100px">item</div>
              <!-- Dimensions -->
              <div class="dim-v dim-v--left" style="left:-40px;top:0;height:48px">48px</div>
              <div class="dim-v dim-v--left" style="left:-40px;top:48px;height:40px">40px</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:340px">340px</div>
            </div>
          </ng-container>

          <!-- DROPDOWN -->
          <ng-container *ngSwitchCase="'dropdown'">
            <div class="anatomy-wrap anatomy-wrap--dropdown">
              <!-- Trigger (closed) -->
              <div class="mock-dropdown">
                <div class="mock-dropdown__trigger">
                  <span class="mock-dropdown__value">Select option</span>
                  <fvdr-icon name="chevron-down" style="font-size:var(--font-size-base, 14px);color:var(--color-text-secondary)"></fvdr-icon>
                </div>
                <!-- Floating panel -->
                <div class="mock-dropdown__panel">
                  <div class="mock-dropdown__option">Option A</div>
                  <div class="mock-dropdown__option mock-dropdown__option--selected">
                    Option B
                    <fvdr-icon name="check" style="font-size:var(--font-size-base, 14px);color:var(--color-primary-500);margin-left:auto"></fvdr-icon>
                  </div>
                  <div class="mock-dropdown__option">Option C</div>
                </div>
              </div>
              <!-- Labels -->
              <div class="anatomy-label anatomy-label--left"  style="left:-136px;top:10px">trigger</div>
              <div class="anatomy-label anatomy-label--right" style="right:-64px;top:10px">chevron</div>
              <div class="anatomy-label anatomy-label--right" style="right:-56px;top:70px">panel</div>
              <div class="anatomy-label anatomy-label--right" style="right:-72px;top:104px">selected</div>
              <!-- Dimensions -->
              <div class="dim-v dim-v--left" style="left:-22px;top:0;height:40px">40px</div>
              <div class="dim-v dim-v--left" style="left:-22px;top:52px;height:36px">36px</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:12px">12</div>
              <div class="dim-h" style="bottom:-28px;right:0;width:12px">12</div>
            </div>
          </ng-container>

          <!-- TOGGLE -->
          <ng-container *ngSwitchCase="'toggle'">
            <div class="anatomy-wrap anatomy-wrap--toggle">
              <div class="mock-toggle-group">
                <!-- OFF state -->
                <div class="mock-toggle-row">
                  <div class="mock-toggle mock-toggle--off">
                    <div class="mock-toggle__thumb"></div>
                  </div>
                  <span class="mock-toggle__label">Off</span>
                </div>
                <!-- ON state -->
                <div class="mock-toggle-row">
                  <div class="mock-toggle mock-toggle--on">
                    <div class="mock-toggle__thumb mock-toggle__thumb--on"></div>
                  </div>
                  <span class="mock-toggle__label">Enabled</span>
                </div>
              </div>
              <!-- Labels -->
              <div class="anatomy-label anatomy-label--top"  style="top:-42px;left:-24px">track</div>
              <div class="anatomy-label anatomy-label--top"  style="top:-42px;left:22px">thumb</div>
              <div class="anatomy-label anatomy-label--right" style="right:-56px;top:50%;transform:translateY(-50%)">label</div>
              <!-- Dimensions -->
              <div class="dim-h" style="bottom:-28px;left:0;width:36px">36px</div>
              <div class="dim-v dim-v--left" style="left:-40px;top:8px;height:20px">20px</div>
            </div>
          </ng-container>

          <!-- CHECKBOX -->
          <ng-container *ngSwitchCase="'checkbox'">
            <div class="anatomy-wrap anatomy-wrap--checkbox">
              <div class="mock-checkbox-group">
                <div class="mock-checkbox-row">
                  <div class="mock-checkbox mock-checkbox--unchecked"></div>
                  <span class="mock-checkbox-label">Unchecked</span>
                </div>
                <div class="mock-checkbox-row">
                  <div class="mock-checkbox mock-checkbox--checked">
                    <fvdr-icon name="check" style="font-size:var(--font-size-2xs, 11px);color:#fff"></fvdr-icon>
                  </div>
                  <span class="mock-checkbox-label">Checked</span>
                </div>
                <div class="mock-checkbox-row">
                  <div class="mock-checkbox mock-checkbox--indeterminate">
                    <fvdr-icon name="minus" style="font-size:var(--font-size-2xs, 11px);color:#fff"></fvdr-icon>
                  </div>
                  <span class="mock-checkbox-label">Indeterminate</span>
                </div>
              </div>
              <!-- Labels -->
              <div class="anatomy-label anatomy-label--left"  style="left:-48px;top:50%;transform:translateY(-50%)">box</div>
              <div class="anatomy-label anatomy-label--right" style="right:-56px;top:50%;transform:translateY(-50%)">label</div>
              <!-- Dimensions -->
              <div class="dim-v dim-v--left" style="left:-18px;top:8px;height:18px">18px</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:18px">18px</div>
              <div class="dim-h" style="bottom:-28px;left:26px;width:8px">8</div>
            </div>
          </ng-container>

          <!-- TABS -->
          <ng-container *ngSwitchCase="'tabs'">
            <div class="anatomy-wrap anatomy-wrap--tabs">
              <div class="mock-tabs">
                <div class="mock-tabs__bar">
                  <div class="mock-tab">General</div>
                  <div class="mock-tab mock-tab--active">Security</div>
                  <div class="mock-tab">Billing</div>
                </div>
                <div class="mock-tabs__indicator" style="left:88px;width:72px"></div>
                <div class="mock-tabs__content">
                  <div class="mock-tabs__body">Tab content goes here</div>
                </div>
              </div>
              <!-- Labels -->
              <div class="anatomy-label anatomy-label--top"  style="top:-42px;left:8px">container</div>
              <div class="anatomy-label anatomy-label--top"  style="top:-42px;right:8px">tab item</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-80px;top:36px">indicator</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:50%;transform:translateX(-50%)">content</div>
              <!-- Dimensions -->
              <div class="dim-v dim-v--left" style="left:-18px;top:0;height:40px">40px</div>
              <div class="dim-v" style="right:-64px;top:40px;height:80px">content</div>
              <div class="dim-h" style="bottom:-28px;left:88px;width:72px">active tab</div>
            </div>
          </ng-container>

          <!-- STATUS -->
          <ng-container *ngSwitchCase="'status'">
            <div class="anatomy-wrap anatomy-wrap--status">
              <div class="mock-status-group">
                <div class="mock-status-row">
                  <div class="mock-status-pill mock-status-pill--preparation">
                    <span class="mock-status-dot"></span> Preparation
                  </div>
                </div>
                <div class="mock-status-row">
                  <div class="mock-status-pill mock-status-pill--live">
                    <span class="mock-status-dot mock-status-dot--live"></span> Live
                  </div>
                </div>
                <div class="mock-status-row">
                  <div class="mock-status-pill mock-status-pill--locked">
                    <span class="mock-status-dot mock-status-dot--locked"></span> Locked
                  </div>
                </div>
                <div class="mock-status-row">
                  <div class="mock-status-pill mock-status-pill--archived">
                    <span class="mock-status-dot mock-status-dot--archived"></span> Archived
                  </div>
                </div>
              </div>
              <!-- Labels -->
              <div class="anatomy-label anatomy-label--left"  style="left:-48px;top:50%;transform:translateY(-50%)">dot</div>
              <div class="anatomy-label anatomy-label--right" style="right:-56px;top:50%;transform:translateY(-50%)">label</div>
              <!-- Dimensions -->
              <div class="dim-h" style="bottom:-28px;left:0;width:8px">8</div>
              <div class="dim-h" style="bottom:-28px;right:0;width:8px">8</div>
              <div class="dim-v dim-v--left" style="left:-18px;top:10px;height:24px">24px</div>
            </div>
          </ng-container>

          <!-- CHIP -->
          <ng-container *ngSwitchCase="'chip'">
            <div class="anatomy-wrap anatomy-wrap--chip">
              <fvdr-chip label="Category" variant="blue" size="m"></fvdr-chip>
              <!-- Part labels — top -->
              <div class="anatomy-label anatomy-label--top" style="top:-48px;left:50%;transform:translateX(-50%)">label</div>
              <!-- Height — right side bracket -->
              <div class="dim-v" style="right:-56px;top:0;height:28px">28px</div>
              <!-- Padding — bottom brackets, clearly separated -->
              <div class="dim-h" style="bottom:-40px;left:0;width:8px">8px</div>
              <div class="dim-h" style="bottom:-40px;right:0;width:8px">8px</div>
              <!-- Property note — left side -->
              <div class="anatomy-label anatomy-label--left" style="left:-108px;top:50%;transform:translateY(-50%)">bg · no border</div>
            </div>
          </ng-container>

          <!-- TIMEZONE DROPDOWN -->
          <ng-container *ngSwitchCase="'timezone-dropdown'">
            <div class="anatomy-wrap anatomy-wrap--tz">
              <!-- Trigger (auto-detected state) -->
              <div class="mock-dropdown">
                <div class="mock-dropdown__trigger mock-tz__trigger">
                  <span class="mock-tz__left">
                    <span class="mock-tz__city">Kyiv</span>
                    <span class="mock-tz__badge">Auto-detected</span>
                  </span>
                  <span class="mock-tz__right">
                    <span class="mock-tz__meta">UTC+2 (14:32)</span>
                    <fvdr-icon name="chevron-down" style="font-size:var(--font-size-base, 14px);color:var(--color-text-secondary)"></fvdr-icon>
                  </span>
                </div>
                <!-- Floating panel -->
                <div class="mock-dropdown__panel">
                  <div class="mock-tz__search">
                    <fvdr-icon name="search" style="font-size:var(--font-size-sm, 13px);color:var(--color-text-placeholder)"></fvdr-icon>
                    <span>Search by city or timezone…</span>
                  </div>
                  <div class="mock-tz__detect">
                    <span class="mock-tz__city">Kyiv</span>
                    <span class="mock-tz__badge">Auto-detected</span>
                    <span class="mock-tz__meta">UTC+2 (14:32)</span>
                  </div>
                  <div class="mock-tz__group">EUROPE</div>
                  <div class="mock-dropdown__option">
                    London <span class="mock-tz__meta">UTC±0 (12:32)</span>
                  </div>
                  <div class="mock-dropdown__option mock-dropdown__option--selected">
                    Kyiv <span class="mock-tz__meta">UTC+2 (14:32)</span>
                  </div>
                </div>
              </div>
              <!-- Labels -->
              <div class="anatomy-label anatomy-label--left"  style="left:-136px;top:10px">trigger</div>
              <div class="anatomy-label anatomy-label--right" style="right:-64px;top:10px">chevron</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-72px;top:64px">search</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-112px;top:104px">auto-detect row</div>
              <div class="anatomy-label anatomy-label--right" style="right:-64px;top:138px">group</div>
              <div class="anatomy-label anatomy-label--right" style="right:-72px;top:204px">selected</div>
              <!-- Dimensions -->
              <div class="dim-v dim-v--left" style="left:-22px;top:0;height:40px">40px</div>
            </div>
          </ng-container>

          <!-- PLAN ICON -->
          <ng-container *ngSwitchCase="'plan-icon'">
            <div class="anatomy-wrap anatomy-wrap--plan">
              <fvdr-plan-icon name="vault" size="l"></fvdr-plan-icon>
              <!-- Labels -->
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;left:50%;transform:translateX(-50%)">rounded square</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:50%;transform:translateX(-50%)">glyph</div>
              <!-- Dimensions -->
              <div class="dim-v dim-v--left" style="left:-30px;top:0;height:40px">40px</div>
              <div class="dim-h" style="bottom:-22px;left:0;width:40px">40px</div>
            </div>
          </ng-container>

          <!-- TEXTAREA -->
          <ng-container *ngSwitchCase="'textarea'">
            <div class="anatomy-wrap anatomy-wrap--textarea">
              <fvdr-textarea label="Description" placeholder="Enter notes…" [maxlength]="200" helperText="Add any relevant details"></fvdr-textarea>
              <div class="anatomy-label anatomy-label--left"  style="left:-60px;top:2px">label</div>
              <div class="anatomy-label anatomy-label--right" style="right:-76px;top:56px">textarea</div>
              <div class="anatomy-label anatomy-label--right" style="right:-72px;bottom:24px">counter</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-60px;bottom:2px">helper</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:12px">12</div>
              <div class="dim-h" style="bottom:-28px;right:0;width:12px">12</div>
            </div>
          </ng-container>

          <!-- SEARCH -->
          <ng-container *ngSwitchCase="'search'">
            <div class="anatomy-wrap anatomy-wrap--search">
              <fvdr-search placeholder="Search projects…" [(ngModel)]="demoSearchValue"></fvdr-search>
              <div class="anatomy-label anatomy-label--top"   style="top:-42px;left:20px">icon</div>
              <div class="anatomy-label anatomy-label--right" style="right:-60px;top:50%;transform:translateY(-50%)">input</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-56px;top:50%;transform:translateY(-50%)">field</div>
              <div class="dim-v" style="right:-100px;top:0;height:40px">40px</div>
            </div>
          </ng-container>

          <!-- SMART SEARCH -->
          <ng-container *ngSwitchCase="'smart-search'">
            <div class="anatomy-wrap" style="width:320px">
              <fvdr-smart-search [(ngModel)]="demoSmartAnatomy"></fvdr-smart-search>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;left:0">ai-search icon</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;right:0">filter</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:50%;transform:translateX(-50%)">field · 40px · menu opens on focus</div>
              <div class="dim-v dim-v--left" style="left:-24px;top:0;height:40px">40px</div>
            </div>
          </ng-container>

          <!-- PHONE INPUT -->
          <ng-container *ngSwitchCase="'phone-input'">
            <div class="anatomy-wrap anatomy-wrap--phone">
              <fvdr-phone-input label="Phone number"></fvdr-phone-input>
              <div class="anatomy-label anatomy-label--left"  style="left:-56px;top:2px">label</div>
              <div class="anatomy-label anatomy-label--top"   style="top:-42px;left:28px">country</div>
              <div class="anatomy-label anatomy-label--right" style="right:-84px;top:44px">number input</div>
              <div class="dim-v" style="right:-124px;top:24px;height:40px">40px</div>
            </div>
          </ng-container>

          <!-- RADIO -->
          <ng-container *ngSwitchCase="'radio'">
            <div class="anatomy-wrap anatomy-wrap--radio">
              <fvdr-radio [options]="demoRadioOptions" [value]="demoRadioValue"></fvdr-radio>
              <div class="anatomy-label anatomy-label--left"  style="left:-96px;top:9px">circle</div>
              <div class="anatomy-label anatomy-label--right" style="right:-56px;top:9px">label</div>
              <div class="anatomy-label anatomy-label--top"   style="top:-42px;left:-4px">dot</div>
              <div class="dim-v dim-v--left" style="left:-22px;top:0;height:18px">18</div>
            </div>
          </ng-container>

          <!-- SEGMENT -->
          <ng-container *ngSwitchCase="'segment'">
            <div class="anatomy-wrap anatomy-wrap--segment">
              <fvdr-segment [items]="demoSegmentItems" [activeId]="demoSegmentValue"></fvdr-segment>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;left:22px">active</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;right:22px">item</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:50%;transform:translateX(-50%)">track</div>
            </div>
          </ng-container>

          <!-- MULTISELECT -->
          <ng-container *ngSwitchCase="'multiselect'">
            <div class="anatomy-wrap anatomy-wrap--multiselect">
              <fvdr-multiselect label="Countries" [options]="demoMultiselectOptions" [values]="demoMultiselectPreselected" [showChips]="true"></fvdr-multiselect>
              <div class="anatomy-label anatomy-label--left"  style="left:-56px;top:2px">label</div>
              <div class="anatomy-label anatomy-label--top"   style="top:-42px;left:16px">chips</div>
              <div class="anatomy-label anatomy-label--right" style="right:-64px;top:44px">chevron</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-64px;top:44px">trigger</div>
            </div>
          </ng-container>

          <!-- DROPLIST -->
          <ng-container *ngSwitchCase="'droplist'">
            <div class="anatomy-wrap anatomy-wrap--droplist">
              <fvdr-droplist [items]="demoDroplistItems" activeId="copy"></fvdr-droplist>
              <div class="anatomy-label anatomy-label--left"  style="left:-56px;top:12px">panel</div>
              <div class="anatomy-label anatomy-label--right" style="right:-52px;top:12px">item</div>
              <div class="anatomy-label anatomy-label--right" style="right:-80px;top:52px">right text</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-48px;bottom:12px">icon</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:16px">16</div>
            </div>
          </ng-container>

          <!-- COUNTER -->
          <ng-container *ngSwitchCase="'counter'">
            <div class="anatomy-wrap anatomy-wrap--counter">
              <fvdr-counter [value]="5"></fvdr-counter>
              <fvdr-counter [value]="42" size="m" variant="primary"></fvdr-counter>
              <fvdr-counter [value]="120" size="m" variant="error"></fvdr-counter>
              <div class="anatomy-label anatomy-label--top" style="top:-42px;left:50%;transform:translateX(-50%)">pill · number</div>
              <div class="dim-v" style="right:-40px;top:0;height:20px">20px</div>
            </div>
          </ng-container>

          <!-- INLINE MESSAGE -->
          <ng-container *ngSwitchCase="'inline-message'">
            <div class="anatomy-wrap anatomy-wrap--inline-message">
              <fvdr-inline-message variant="warning" message="You have unsaved changes"></fvdr-inline-message>
              <div class="anatomy-label anatomy-label--top"   style="top:-42px;left:12px">icon</div>
              <div class="anatomy-label anatomy-label--right" style="right:-52px;top:50%;transform:translateY(-50%)">text</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-52px;top:50%;transform:translateY(-50%)">root</div>
            </div>
          </ng-container>

          <!-- INFO BANNER -->
          <ng-container *ngSwitchCase="'info-banner'">
            <div class="anatomy-wrap anatomy-wrap--info-banner">
              <fvdr-info-banner variant="info" message="Only corporate-level integrations can be enabled."></fvdr-info-banner>
              <div class="anatomy-label anatomy-label--top"   style="top:-42px;left:14px">icon</div>
              <div class="anatomy-label anatomy-label--right" style="right:-64px;top:50%;transform:translateY(-50%)">content</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-52px;top:50%;transform:translateY(-50%)">root</div>
            </div>
          </ng-container>

          <!-- TOAST -->
          <ng-container *ngSwitchCase="'toast'">
            <div class="anatomy-wrap anatomy-wrap--toast">
              <div class="mock-toast">
                <span class="mock-toast__bar"></span>
                <div class="mock-toast__inner">
                  <fvdr-icon name="check" class="mock-toast__icon"></fvdr-icon>
                  <div class="mock-toast__body">
                    <span class="mock-toast__title">Changes saved</span>
                    <span class="mock-toast__message">Your updates are now live.</span>
                  </div>
                  <fvdr-icon name="close" class="mock-toast__close"></fvdr-icon>
                </div>
              </div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:6px">accent bar</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;left:20px">icon</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;right:6px">body</div>
              <div class="anatomy-label anatomy-label--right"  style="right:-52px;top:14px">close</div>
              <div class="dim-label" style="bottom:-60px;left:0">4px</div>
            </div>
          </ng-container>

          <!-- DROP AREA -->
          <ng-container *ngSwitchCase="'drop-area'">
            <div class="anatomy-wrap anatomy-wrap--drop-area">
              <fvdr-drop-area title="Drag & drop files here" subtitle="or click to browse" accept=".pdf, .docx"></fvdr-drop-area>
              <div class="anatomy-label anatomy-label--top"   style="top:-42px;left:50%;transform:translateX(-50%)">icon</div>
              <div class="anatomy-label anatomy-label--right" style="right:-56px;top:50%;transform:translateY(-50%)">text</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-52px;top:50%;transform:translateY(-50%)">zone</div>
            </div>
          </ng-container>

          <!-- NUMBER STEPPER -->
          <ng-container *ngSwitchCase="'number-stepper'">
            <div class="anatomy-wrap anatomy-wrap--stepper">
              <fvdr-number-stepper [(ngModel)]="demoStepperVal"></fvdr-number-stepper>
              <div class="anatomy-label anatomy-label--left"  style="left:-76px;top:50%;transform:translateY(-50%)">decrement</div>
              <div class="anatomy-label anatomy-label--right" style="right:-64px;top:50%;transform:translateY(-50%)">increment</div>
              <div class="anatomy-label anatomy-label--top"   style="top:-42px;left:50%;transform:translateX(-50%)">value</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:36px">36</div>
            </div>
          </ng-container>

          <!-- RANGE -->
          <ng-container *ngSwitchCase="'range'">
            <div class="anatomy-wrap anatomy-wrap--range">
              <fvdr-range label="Budget" [(ngModel)]="demoRangeVal"></fvdr-range>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;right:6px">value</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:74px">thumb</div>
              <div class="anatomy-label anatomy-label--left"   style="left:-44px;bottom:6px">track</div>
            </div>
          </ng-container>

          <!-- PROGRESS -->
          <ng-container *ngSwitchCase="'progress'">
            <div class="anatomy-wrap anatomy-wrap--progress">
              <fvdr-progress [value]="60" [showValue]="true" label="Uploading"></fvdr-progress>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;left:6px">label</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;right:6px">value</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:2px">fill</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;right:2px">track</div>
            </div>
          </ng-container>

          <!-- FILE ICON -->
          <ng-container *ngSwitchCase="'file-icon'">
            <div class="anatomy-wrap anatomy-wrap--file-icon">
              <fvdr-file-icon type="pdf"></fvdr-file-icon>
              <fvdr-file-icon type="xls"></fvdr-file-icon>
              <fvdr-file-icon type="folder-colored"></fvdr-file-icon>
              <div class="anatomy-label anatomy-label--top" style="top:-42px;left:50%;transform:translateX(-50%)">icon glyph</div>
              <div class="dim-h" style="bottom:-26px;left:0;width:20px">20px</div>
            </div>
          </ng-container>

          <!-- DOC INFO CARD -->
          <ng-container *ngSwitchCase="'doc-info-card'">
            <div class="anatomy-wrap">
              <fvdr-doc-info-card name="5.5.3 Asset Purchase Agreement.pdf" type="pdf" [fields]="demoDocFields"></fvdr-doc-info-card>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;left:0">file icon · name</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;right:0">first-page thumb</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:50%;transform:translateX(-50%)">fields · label 80px + value</div>
              <div class="dim-h" style="bottom:-26px;left:0;width:320px">320px</div>
            </div>
          </ng-container>

          <!-- REDACTION MARK CARD -->
          <ng-container *ngSwitchCase="'redaction-mark-card'">
            <div class="anatomy-wrap anatomy-wrap--rmc">
              <fvdr-redaction-mark-card style="display:block;width:280px" type="personal-name" title="Andrew State" pageLabel="Page 1" status="draft" groupedBy="category"></fvdr-redaction-mark-card>
              <div class="anatomy-label anatomy-label--left"   style="left:-48px;top:50%;transform:translateY(-50%)">icon</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;left:44px">title</div>
              <div class="anatomy-label anatomy-label--right"  style="right:-56px;top:50%;transform:translateY(-50%)">status</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:44px">subtitle</div>
            </div>
          </ng-container>

          <!-- TABLE -->
          <ng-container *ngSwitchCase="'table'">
            <div class="anatomy-wrap anatomy-wrap--table">
              <fvdr-table [columns]="demoTableCols" [data]="demoTableData"></fvdr-table>
              <div class="anatomy-label anatomy-label--top"   style="top:-42px;left:24px">header</div>
              <div class="anatomy-label anatomy-label--top"   style="top:-42px;right:60px">sortable</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-44px;top:64px">row</div>
              <div class="anatomy-label anatomy-label--right" style="right:-48px;top:64px">cell</div>
            </div>
          </ng-container>

          <!-- TREE -->
          <ng-container *ngSwitchCase="'tree'">
            <div class="anatomy-wrap anatomy-wrap--tree">
              <div class="mock-tree">
                <div class="mock-tree__node">
                  <fvdr-icon name="chevron-down" class="mock-tree__chevron"></fvdr-icon>
                  <fvdr-icon name="folder" class="mock-tree__icon"></fvdr-icon>
                  <span class="mock-tree__label">Documents</span>
                </div>
                <div class="mock-tree__node" style="padding-left:36px">
                  <fvdr-icon name="chevron-right" class="mock-tree__chevron"></fvdr-icon>
                  <fvdr-icon name="folder" class="mock-tree__icon"></fvdr-icon>
                  <span class="mock-tree__label">Contracts</span>
                </div>
                <div class="mock-tree__node mock-tree__node--sel" style="padding-left:36px">
                  <span class="mock-tree__spacer"></span>
                  <fvdr-icon name="reports" class="mock-tree__icon"></fvdr-icon>
                  <span class="mock-tree__label">NDA_signed.pdf</span>
                </div>
              </div>
              <div class="anatomy-label anatomy-label--right" style="right:-64px;top:8px">node row</div>
              <div class="anatomy-label anatomy-label--top"   style="top:-42px;left:2px">chevron</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-64px;bottom:8px">selected</div>
              <div class="dim-h" style="bottom:-28px;left:0;width:36px">indent</div>
            </div>
          </ng-container>

          <!-- CALENDAR -->
          <ng-container *ngSwitchCase="'calendar'">
            <div class="anatomy-wrap anatomy-wrap--calendar">
              <fvdr-calendar></fvdr-calendar>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;left:50%;transform:translateX(-50%)">header</div>
              <div class="anatomy-label anatomy-label--left"   style="left:-72px;top:58px">weekdays</div>
              <div class="anatomy-label anatomy-label--right"  style="right:-64px;top:112px">day cell</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:50%;transform:translateX(-50%)">today · selected</div>
            </div>
          </ng-container>

          <!-- DATEPICKER -->
          <ng-container *ngSwitchCase="'datepicker'">
            <div class="anatomy-wrap anatomy-wrap--dp">
              <div class="mock-dropdown">
                <div class="mock-dropdown__trigger">
                  <span class="mock-dropdown__value" style="color:var(--color-text-primary)">15.01.2026</span>
                  <fvdr-icon name="calendar" style="font-size:var(--font-size-base, 14px);color:var(--color-text-secondary)"></fvdr-icon>
                </div>
                <div class="mock-dp__panel">
                  <fvdr-calendar></fvdr-calendar>
                </div>
              </div>
              <div class="anatomy-label anatomy-label--left"  style="left:-102px;top:12px">trigger</div>
              <div class="anatomy-label anatomy-label--right" style="right:-52px;top:12px">icon</div>
              <div class="anatomy-label anatomy-label--right" style="right:-52px;top:96px">panel</div>
              <div class="dim-v dim-v--left" style="left:-22px;top:0;height:40px">40px</div>
            </div>
          </ng-container>

          <!-- TIMEPICKER -->
          <ng-container *ngSwitchCase="'timepicker'">
            <div class="anatomy-wrap anatomy-wrap--tp">
              <div class="mock-dropdown">
                <div class="mock-dropdown__trigger">
                  <span class="mock-dropdown__value" style="color:var(--color-text-primary)">09:30</span>
                  <fvdr-icon name="clock" style="font-size:var(--font-size-base, 14px);color:var(--color-text-secondary)"></fvdr-icon>
                </div>
                <div class="mock-dropdown__panel">
                  <div class="mock-dropdown__option">09:00</div>
                  <div class="mock-dropdown__option">09:15</div>
                  <div class="mock-dropdown__option mock-dropdown__option--selected">09:30</div>
                  <div class="mock-dropdown__option">09:45</div>
                  <div class="mock-dropdown__option">10:00</div>
                </div>
              </div>
              <div class="anatomy-label anatomy-label--left"  style="left:-102px;top:12px">trigger</div>
              <div class="anatomy-label anatomy-label--right" style="right:-52px;top:12px">clock</div>
              <div class="anatomy-label anatomy-label--right" style="right:-64px;top:74px">options</div>
              <div class="anatomy-label anatomy-label--right" style="right:-72px;top:118px">selected</div>
              <div class="dim-v dim-v--left" style="left:-22px;top:0;height:40px">40px</div>
            </div>
          </ng-container>

          <!-- TEXT EDITOR -->
          <ng-container *ngSwitchCase="'text-editor'">
            <div class="anatomy-wrap anatomy-wrap--editor">
              <div class="mock-editor">
                <div class="mock-editor__toolbar">
                  <span class="mock-editor__tool" style="font-weight:700">B</span>
                  <span class="mock-editor__tool" style="font-style:italic">I</span>
                  <span class="mock-editor__tool" style="text-decoration:underline">U</span>
                  <span class="mock-editor__sep"></span>
                  <span class="mock-editor__tool">•</span>
                  <span class="mock-editor__tool">1.</span>
                  <span class="mock-editor__sep"></span>
                  <fvdr-icon name="link" class="mock-editor__tool"></fvdr-icon>
                </div>
                <div class="mock-editor__content">
                  <span class="mock-editor__line"></span>
                  <span class="mock-editor__line mock-editor__line--short"></span>
                  <span class="mock-editor__line"></span>
                </div>
              </div>
              <div class="anatomy-label anatomy-label--top"   style="top:-42px;left:50%;transform:translateX(-50%)">toolbar</div>
              <div class="anatomy-label anatomy-label--right" style="right:-60px;bottom:24px">content</div>
              <div class="anatomy-label anatomy-label--left"  style="left:-64px;top:50%;transform:translateY(-50%)">container</div>
            </div>
          </ng-container>

          <!-- GHOST BUTTON -->
          <ng-container *ngSwitchCase="'ghost-btn'">
            <div class="anatomy-wrap anatomy-wrap--ghost-btn">
              <fvdr-ghost-btn label="Invite viewers" shortcut="Shift"></fvdr-ghost-btn>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;left:6px">icon</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;left:64px">label</div>
              <div class="anatomy-label anatomy-label--right"  style="right:-64px;top:50%;transform:translateY(-50%)">shortcut</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:40px">container</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;right:44px">arrow</div>
              <div class="dim-v dim-v--left" style="left:-24px;top:0;height:40px">40px</div>
            </div>
          </ng-container>

          <!-- FLOATING PANEL -->
          <ng-container *ngSwitchCase="'floating-panel'">
            <div class="anatomy-wrap anatomy-wrap--floating-panel">
              <fvdr-floating-panel [items]="demoFloatingPanelItems" orientation="horizontal" size="big"></fvdr-floating-panel>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;left:50%;transform:translateX(-50%)">panel container</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:20px">ghost button</div>
              <div class="anatomy-label anatomy-label--right"  style="right:-44px;top:50%;transform:translateY(-50%)">icon</div>
            </div>
          </ng-container>

          <!-- FILTER BUTTON -->
          <ng-container *ngSwitchCase="'filter-btn'">
            <div class="anatomy-wrap anatomy-wrap--filter-btn">
              <fvdr-filter-btn label="Category" color="blue" [showIcon]="true" [showStatus]="true" [showCounter]="true" counter="10" [showArrow]="true"></fvdr-filter-btn>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;left:6px">icon</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;left:50px">label</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-42px;right:40px">counter</div>
              <div class="anatomy-label anatomy-label--right"  style="right:-52px;top:50%;transform:translateY(-50%)">arrow</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:50%;transform:translateX(-50%)">container · status dot</div>
              <div class="dim-v dim-v--left" style="left:-24px;top:0;height:40px">40px</div>
            </div>
          </ng-container>

          <!-- ASK IDEON -->
          <ng-container *ngSwitchCase="'ask-ideon'">
            <div class="anatomy-wrap anatomy-wrap--ask-ideon">
              <fvdr-ask-ideon></fvdr-ask-ideon>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;left:-46px">sparkle icon</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;right:-20px">label</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:50%;transform:translateX(-50%)">capsule · mesh gradient · glass layer</div>
              <div class="dim-v dim-v--left" style="left:-24px;top:0;height:36px">36px</div>
            </div>
          </ng-container>

          <!-- AI COMPOSER -->
          <ng-container *ngSwitchCase="'ai-composer'">
            <div class="anatomy-wrap" style="width:100%;max-width:520px">
              <fvdr-ai-composer></fvdr-ai-composer>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;left:0">textarea · auto-grow</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:0">add context</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;right:0">voice · send</div>
            </div>
          </ng-container>

          <!-- AI STEPS -->
          <ng-container *ngSwitchCase="'ai-steps'">
            <div class="anatomy-wrap" style="width:100%;max-width:520px">
              <fvdr-ai-steps [steps]="aiDemoSteps" [expanded]="true" [thoughtMs]="4200"></fvdr-ai-steps>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;left:0">summary row · "Thought for Ns"</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:0">step rows · label ▸ detail</div>
            </div>
          </ng-container>

          <!-- AI BUBBLE -->
          <ng-container *ngSwitchCase="'ai-bubble'">
            <div class="anatomy-wrap" style="width:100%;max-width:520px">
              <fvdr-ai-bubble role="user" text="Which contracts are unsigned?"></fvdr-ai-bubble>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;right:0">user bubble · max 70%</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:0">radius 12px · padding 12/16px</div>
            </div>
          </ng-container>

          <!-- AI CITATION -->
          <ng-container *ngSwitchCase="'ai-citation'">
            <div class="anatomy-wrap">
              <fvdr-ai-citation [index]="1" label="Master Services Agreement.pdf" [page]="12" fileType="pdf"></fvdr-ai-citation>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;left:-10px">index marker</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;right:-10px">page reference</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:50%;transform:translateX(-50%)">file icon · document name</div>
            </div>
          </ng-container>

          <!-- AI OVERVIEW -->
          <ng-container *ngSwitchCase="'ai-overview'">
            <div class="anatomy-wrap" style="width:100%;max-width:560px">
              <fvdr-ai-overview [followUps]="['Who signed it?', 'When does it expire?']">
                The NDA with Acme is in
                <fvdr-ai-citation variant="chip" label="5.1 NDA — Acme.pdf" fileType="pdf"></fvdr-ai-citation>
                and expires on 12 March 2025.
              </fvdr-ai-overview>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;left:0">gradient header · sparkle · title</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;right:0">collapse</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:0">answer · actions · "What next?"</div>
            </div>
          </ng-container>

          <!-- AI STAT LIST -->
          <ng-container *ngSwitchCase="'ai-stat-list'">
            <div class="anatomy-wrap" style="width:100%;max-width:560px">
              <fvdr-ai-stat-list
                title="Activity this week"
                [meta]="['Project Nova', 'Last 7 days']"
                [stats]="demoAiStats"
                footnote="Calculated from activity log · Updated 2 min ago"
              ></fvdr-ai-stat-list>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;left:0">title · meta</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;right:0">label | value rows</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:0">provenance footnote</div>
            </div>
          </ng-container>

          <!-- AI BAR LIST -->
          <ng-container *ngSwitchCase="'ai-bar-list'">
            <div class="anatomy-wrap" style="width:100%;max-width:632px">
              <fvdr-ai-bar-list
                title="Buyer engagement, this week"
                [meta]="['Project Nova', 'Last 7 days']"
                chartTitle="Time spent by bidder group"
                [items]="demoAiBars"
                footnote="Calculated from activity log · Updated 2 min ago"
              ></fvdr-ai-bar-list>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;left:0">title · meta</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;right:0">label · track · value</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:0">low bar (grey) · footnote</div>
            </div>
          </ng-container>

          <!-- AI PEOPLE TABLE -->
          <ng-container *ngSwitchCase="'ai-people-table'">
            <div class="anatomy-wrap" style="width:100%;max-width:660px">
              <fvdr-ai-people-table
                title="Who downloaded the SPA"
                [meta]="['Project Nova', 'Last 7 days']"
                [rows]="demoAiPeople.slice(0, 3)"
                [total]="23"
                noun="downloads"
                whenLabel="Downloaded"
              ></fvdr-ai-people-table>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;left:0">title · meta</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-52px;right:0">sticky header · sort</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:0">"Showing N of M" · report link · Share / Export</div>
            </div>
          </ng-container>

          <!-- AI ACTIONS -->
          <ng-container *ngSwitchCase="'ai-actions'">
            <div class="anatomy-wrap">
              <fvdr-ai-actions></fvdr-ai-actions>
              <div class="anatomy-label anatomy-label--top"    style="top:-76px;left:50%;transform:translateX(-50%)">regenerate · copy</div>
              <div class="anatomy-label anatomy-label--top"    style="top:-46px;left:50%;transform:translateX(-50%)">rating (toggle)</div>
              <div class="anatomy-label anatomy-label--bottom" style="bottom:-42px;left:50%;transform:translateX(-50%)">28×28 ghost buttons · gap 4px</div>
              <div class="dim-v dim-v--left" style="left:-24px;top:0;height:28px">28px</div>
            </div>
          </ng-container>

          <ng-container *ngSwitchDefault>
            <div class="anatomy-preview-empty">No annotated diagram for this component — parts and specs are listed below, live states under Examples.</div>
          </ng-container>

        </ng-container>
      </div>

      <ol class="anatomy-parts">
        <li class="anatomy-parts__row" *ngFor="let part of entry.anatomy">
          <span class="anatomy-parts__index">{{ part.index }}</span>
          <span class="anatomy-parts__name">{{ part.part }}</span>
          <span class="anatomy-parts__spec">{{ part.spec }}</span>
        </li>
      </ol>
    </section>

    <!-- 4–6. LIVE EXAMPLES (Sizes, States, Variants) -->
    <section class="doc-section" *ngIf="entry.status !== 'planned'">
      <h2 class="doc-section__title">Examples</h2>
      <ng-container [ngSwitch]="componentId">

        <!-- BUTTON -->
        <ng-container *ngSwitchCase="'button'">
          <div class="examples-group">
            <h3 class="examples-group__title">Sizes</h3>
            <div class="examples-row">
              <fvdr-btn label="Large"  size="l" variant="primary"></fvdr-btn>
              <fvdr-btn label="Medium" size="m" variant="primary"></fvdr-btn>
              <fvdr-btn label="Small"  size="s" variant="primary"></fvdr-btn>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Variants</h3>
            <div class="examples-row">
              <fvdr-btn label="Primary"   variant="primary"   size="m"></fvdr-btn>
              <fvdr-btn label="Secondary" variant="secondary" size="m"></fvdr-btn>
              <fvdr-btn label="Ghost"     variant="ghost"     size="m"></fvdr-btn>
              <fvdr-btn label="Danger"    variant="danger"    size="m"></fvdr-btn>
              <fvdr-btn label="Link"      variant="link"      size="m"></fvdr-btn>
              <fvdr-btn label="Text"      variant="text"      size="m"></fvdr-btn>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With Icon</h3>
            <div class="examples-row">
              <fvdr-btn label="Add item"  variant="primary"   size="m" iconName="plus"></fvdr-btn>
              <fvdr-btn label="Download"  variant="secondary" size="m" iconName="download"></fvdr-btn>
              <fvdr-btn label="Delete"    variant="danger"    size="m" iconName="trash"></fvdr-btn>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">States</h3>
            <div class="examples-row">
              <fvdr-btn label="Default"   variant="primary" size="m"></fvdr-btn>
              <fvdr-btn label="Loading…"  variant="primary" size="m" [loading]="true"></fvdr-btn>
              <fvdr-btn label="Disabled"  variant="primary" size="m" [disabled]="true"></fvdr-btn>
              <fvdr-btn label="Secondary disabled" variant="secondary" size="m" [disabled]="true"></fvdr-btn>
            </div>
          </div>
        </ng-container>

        <!-- BADGE -->
        <ng-container *ngSwitchCase="'badge'">
          <div class="examples-group">
            <h3 class="examples-group__title">Styles — light (default)</h3>
            <div class="examples-row examples-row--wrap">
              <fvdr-badge *ngFor="let c of badgeColors" [label]="c | titlecase" [variant]="c"></fvdr-badge>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Styles — bold</h3>
            <div class="examples-row examples-row--wrap">
              <fvdr-badge *ngFor="let c of badgeColors" [label]="c | titlecase" [variant]="c" [bold]="true"></fvdr-badge>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Sizes — xs 16 · s 20 · m 24</h3>
            <div class="examples-row examples-row--wrap" style="align-items:center">
              <div class="example-labeled"><fvdr-badge label="Badge" variant="green" size="xs"></fvdr-badge><span>xs</span></div>
              <div class="example-labeled"><fvdr-badge label="Badge" variant="green" size="s"></fvdr-badge><span>s</span></div>
              <div class="example-labeled"><fvdr-badge label="Badge" variant="green" size="m"></fvdr-badge><span>m</span></div>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Rounded · icon · icon only</h3>
            <div class="examples-row examples-row--wrap" style="align-items:center">
              <fvdr-badge label="Rounded" variant="blue" [rounded]="true"></fvdr-badge>
              <fvdr-badge label="Rounded bold" variant="purple" [rounded]="true" [bold]="true"></fvdr-badge>
              <fvdr-badge label="Locked" variant="stone" icon="lock-close"></fvdr-badge>
              <fvdr-badge label="Due today" variant="orange" icon="clock" size="m"></fvdr-badge>
              <fvdr-badge variant="red" icon="attention" [bold]="true"></fvdr-badge>
              <fvdr-badge variant="green" icon="check" [rounded]="true"></fvdr-badge>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Semantic aliases — success · error · warning · info · neutral</h3>
            <div class="examples-row examples-row--wrap">
              <fvdr-badge label="Matched"   variant="success"></fvdr-badge>
              <fvdr-badge label="Gap"       variant="error"></fvdr-badge>
              <fvdr-badge label="To review" variant="warning"></fvdr-badge>
              <fvdr-badge label="Draft"     variant="info"></fvdr-badge>
              <fvdr-badge label="Archived"  variant="neutral"></fvdr-badge>
            </div>
          </div>
        </ng-container>

        <!-- AVATAR -->
        <ng-container *ngSwitchCase="'avatar'">
          <div class="examples-group">
            <h3 class="examples-group__title">Sizes</h3>
            <div class="examples-row examples-row--align-end">
              <div class="example-labeled"><fvdr-avatar initials="AB" size="xl"></fvdr-avatar><span>xl · 48px</span></div>
              <div class="example-labeled"><fvdr-avatar initials="AB" size="lg"></fvdr-avatar><span>lg · 40px</span></div>
              <div class="example-labeled"><fvdr-avatar initials="AB" size="md"></fvdr-avatar><span>md · 32px</span></div>
              <div class="example-labeled"><fvdr-avatar initials="AB" size="sm"></fvdr-avatar><span>sm · 24px</span></div>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Custom colors</h3>
            <div class="examples-row">
              <fvdr-avatar initials="JD" size="md" color="#4862D3" textColor="#ffffff"></fvdr-avatar>
              <fvdr-avatar initials="MK" size="md" color="#e54430" textColor="#ffffff"></fvdr-avatar>
              <fvdr-avatar initials="NP" size="md" color="#2c9c74" textColor="#ffffff"></fvdr-avatar>
              <fvdr-avatar initials="AR" size="md" color="#F4640C" textColor="#ffffff"></fvdr-avatar>
            </div>
          </div>
        </ng-container>

        <!-- INPUT -->
        <ng-container *ngSwitchCase="'input'">
          <div class="examples-group">
            <h3 class="examples-group__title">Sizes</h3>
            <div class="examples-col">
              <fvdr-input label="Large"  size="l" placeholder="Enter value…"></fvdr-input>
              <fvdr-input label="Medium" size="m" placeholder="Enter value…"></fvdr-input>
              <fvdr-input label="Small"  size="s" placeholder="Enter value…"></fvdr-input>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">States</h3>
            <div class="examples-col">
              <fvdr-input label="Default"  state="default"  placeholder="Enter email…"></fvdr-input>
              <fvdr-input label="Error"    state="error"    placeholder="Enter email…" errorText="Invalid email address"></fvdr-input>
              <fvdr-input label="Success"  state="success"  placeholder="Enter email…"></fvdr-input>
              <fvdr-input label="Disabled" state="disabled" placeholder="Enter email…"></fvdr-input>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With icons</h3>
            <div class="examples-col">
              <fvdr-input label="Search"   iconLeft="search"   placeholder="Search…"></fvdr-input>
              <fvdr-input label="Password" iconRight="lock-close" placeholder="Enter password…" type="password"></fvdr-input>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Read only — [readonly]="true" (label + value, no field box)</h3>
            <div class="examples-col">
              <fvdr-input label="Project name" size="l" [readonly]="true" [ngModel]="'Project Nova — acquisition of Acme Ltd'"></fvdr-input>
              <fvdr-input label="Project name" size="m" [readonly]="true" [ngModel]="'Project Nova — acquisition of Acme Ltd'"></fvdr-input>
              <fvdr-input label="Project name" size="s" [readonly]="true" [ngModel]="'Project Nova — acquisition of Acme Ltd'"></fvdr-input>
              <fvdr-input label="Empty value" [readonly]="true"></fvdr-input>
            </div>
          </div>
        </ng-container>

        <!-- DROPDOWN -->
        <ng-container *ngSwitchCase="'dropdown'">
          <div class="examples-group">
            <h3 class="examples-group__title">Sizes</h3>
            <div class="examples-col">
              <fvdr-dropdown label="Large"  size="l" [options]="demoOptions" placeholder="Select…"></fvdr-dropdown>
              <fvdr-dropdown label="Medium" size="m" [options]="demoOptions" placeholder="Select…"></fvdr-dropdown>
              <fvdr-dropdown label="Small"  size="s" [options]="demoOptions" placeholder="Select…"></fvdr-dropdown>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">States</h3>
            <div class="examples-col">
              <fvdr-dropdown label="Default" [options]="demoOptions" placeholder="Select…"></fvdr-dropdown>
              <fvdr-dropdown label="Pre-selected" [options]="demoOptions" value="opt2"></fvdr-dropdown>
              <fvdr-dropdown label="Error" [options]="demoOptions" placeholder="Select…" [error]="true" helperText="This field is required"></fvdr-dropdown>
              <fvdr-dropdown label="Disabled" [options]="demoOptions" placeholder="Not available" [disabled]="true"></fvdr-dropdown>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With hint text</h3>
            <div class="examples-col">
              <fvdr-dropdown label="Department" [options]="demoOptionsGrouped" placeholder="Choose a role…" helperText="Select the user's access level"></fvdr-dropdown>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Icon left</h3>
            <div class="examples-col">
              <fvdr-dropdown label="Filter by status" [options]="demoOptions" placeholder="All statuses" iconLeft="filter"></fvdr-dropdown>
              <fvdr-dropdown label="Sort by" [options]="demoOptions" placeholder="Choose order" iconLeft="sort" size="s"></fvdr-dropdown>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Searchable</h3>
            <fvdr-dropdown label="Country" [options]="demoOptionsLong" placeholder="Type to filter…" [searchable]="true"></fvdr-dropdown>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Grouped options</h3>
            <fvdr-dropdown label="Role" [options]="demoOptionsGrouped" placeholder="Choose a role…"></fvdr-dropdown>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Multi-select with chips</h3>
            <fvdr-dropdown label="Tags" [options]="demoOptions" [multi]="true" placeholder="Select multiple…" helperText="You can select several options"></fvdr-dropdown>
          </div>
        </ng-container>

        <!-- TIMEZONE DROPDOWN -->
        <ng-container *ngSwitchCase="'timezone-dropdown'">
          <div class="examples-group">
            <h3 class="examples-group__title">Timezone selector</h3>
            <fvdr-dropdown
              label="Time zone"
              [options]="demoTimezoneOptions"
              [(ngModel)]="selectedTimezone"
              [searchable]="true"
              searchPlaceholder="Search by city or timezone…"
              detectAutoLabel="Auto-detected"
              detectAutoSublabel="Kyiv"
              detectAutoOffset="UTC+2"
              detectAutoValue="Europe/Kyiv"
              [showCurrentTime]="true"
              [panelMaxHeight]="300"
              helperText="Determines when email notifications about documents and report subscriptions are sent out, and time displayed in data room"
              (autoDetected)="onTimezoneAutoDetected()"
            ></fvdr-dropdown>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Alias search</h3>
            <fvdr-dropdown
              label="Search aliases (try “Kiev”, “Pacific”, “CET”)"
              [options]="demoTimezoneOptions"
              [searchable]="true"
              searchPlaceholder="Type a city, region or alias…"
              [showCurrentTime]="true"
              [panelMaxHeight]="300"
              placeholder="Select a timezone…"
            ></fvdr-dropdown>
          </div>
        </ng-container>

        <!-- PLAN ICON -->
        <ng-container *ngSwitchCase="'plan-icon'">
          <div class="examples-group">
            <h3 class="examples-group__title">Sizes</h3>
            <div class="examples-row" style="align-items:flex-end;gap:24px">
              <div class="plan-demo-item"><fvdr-plan-icon name="vault" size="s"></fvdr-plan-icon><span>Small · 24</span></div>
              <div class="plan-demo-item"><fvdr-plan-icon name="vault" size="m"></fvdr-plan-icon><span>Medium · 32</span></div>
              <div class="plan-demo-item"><fvdr-plan-icon name="vault" size="l"></fvdr-plan-icon><span>Large · 40</span></div>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">All plans</h3>
            <div class="plan-grid">
              <div class="plan-demo-item" *ngFor="let p of planNames">
                <fvdr-plan-icon [name]="p" size="m"></fvdr-plan-icon>
                <span>{{ planLabel(p) }}</span>
              </div>
            </div>
          </div>
        </ng-container>

        <!-- TOGGLE -->
        <ng-container *ngSwitchCase="'toggle'">
          <div class="examples-group">
            <h3 class="examples-group__title">States</h3>
            <div class="examples-row">
              <div class="example-labeled"><fvdr-toggle></fvdr-toggle><span>Off</span></div>
              <div class="example-labeled"><fvdr-toggle [checked]="true"></fvdr-toggle><span>On</span></div>
              <div class="example-labeled"><fvdr-toggle [disabled]="true"></fvdr-toggle><span>Disabled off</span></div>
              <div class="example-labeled"><fvdr-toggle [checked]="true" [disabled]="true"></fvdr-toggle><span>Disabled on</span></div>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Sizes — L (36×20, 48 row) · M (36×20) · S (30×16)</h3>
            <div class="examples-row" style="align-items:center">
              <div class="example-labeled"><fvdr-toggle size="l" [checked]="true" label="Large"></fvdr-toggle><span>l</span></div>
              <div class="example-labeled"><fvdr-toggle size="m" [checked]="true" label="Medium"></fvdr-toggle><span>m</span></div>
              <div class="example-labeled"><fvdr-toggle size="s" [checked]="true" label="Small"></fvdr-toggle><span>s</span></div>
            </div>
          </div>
        </ng-container>

        <!-- CHECKBOX -->
        <ng-container *ngSwitchCase="'checkbox'">
          <div class="examples-group">
            <h3 class="examples-group__title">States</h3>
            <div class="examples-row">
              <div class="example-labeled"><fvdr-checkbox [ngModel]="false"></fvdr-checkbox><span>Unchecked</span></div>
              <div class="example-labeled"><fvdr-checkbox [ngModel]="true"></fvdr-checkbox><span>Checked</span></div>
              <div class="example-labeled"><fvdr-checkbox [ngModel]="false" [indeterminate]="true"></fvdr-checkbox><span>Indeterminate</span></div>
              <div class="example-labeled"><fvdr-checkbox [ngModel]="false" [disabled]="true"></fvdr-checkbox><span>Disabled</span></div>
            </div>
          </div>
        </ng-container>

        <!-- TABS -->
        <ng-container *ngSwitchCase="'tabs'">
          <div class="examples-group">
            <h3 class="examples-group__title">Basic tabs</h3>
            <fvdr-tabs [tabs]="demoTabs" [(activeId)]="activeTab"></fvdr-tabs>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With counters</h3>
            <fvdr-tabs [tabs]="demoTabsWithCounters" [(activeId)]="activeTabCounter"></fvdr-tabs>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">40px — drawers and side panels (size="s")</h3>
            <fvdr-tabs size="s" [tabs]="demoTabs" [(activeId)]="activeTab"></fvdr-tabs>
          </div>
        </ng-container>

        <!-- TOOLTIP -->
        <ng-container *ngSwitchCase="'tooltip'">
          <div class="examples-group">
            <h3 class="examples-group__title">Icon buttons — hover or focus</h3>
            <div class="examples-row">
              <fvdr-btn iconName="plus" [iconOnly]="true" ariaLabel="Zoom in" variant="secondary"></fvdr-btn>
              <fvdr-btn iconName="minus" [iconOnly]="true" ariaLabel="Zoom out" variant="secondary"></fvdr-btn>
              <fvdr-btn iconName="trash" [iconOnly]="true" ariaLabel="Delete" variant="ghost"></fvdr-btn>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Positions</h3>
            <div class="examples-row">
              <fvdr-btn label="Top" variant="secondary" fvdrTooltip="Tooltip on top"></fvdr-btn>
              <fvdr-btn label="Bottom" variant="secondary" fvdrTooltip="Tooltip below" tooltipPosition="bottom"></fvdr-btn>
              <fvdr-btn label="Left" variant="secondary" fvdrTooltip="Tooltip on the left" tooltipPosition="left"></fvdr-btn>
              <fvdr-btn label="Right" variant="secondary" fvdrTooltip="Tooltip on the right" tooltipPosition="right"></fvdr-btn>
            </div>
          </div>
        </ng-container>

        <!-- STATUS -->
        <ng-container *ngSwitchCase="'status'">
          <div class="examples-group">
            <h3 class="examples-group__title">Variants</h3>
            <div class="examples-row examples-row--wrap">
              <fvdr-status label="Active"   variant="active"></fvdr-status>
              <fvdr-status label="Pending"  variant="pending"></fvdr-status>
              <fvdr-status label="Error"    variant="error"></fvdr-status>
              <fvdr-status label="Inactive" variant="inactive"></fvdr-status>
              <fvdr-status label="Info"     variant="info"></fvdr-status>
            </div>
          </div>
        </ng-container>

        <!-- MODAL -->
        <ng-container *ngSwitchCase="'modal'">
          <div class="examples-group">
            <h3 class="examples-group__title">Basic modal</h3>
            <div class="examples-row">
              <fvdr-btn label="Open modal" variant="primary" size="m" (clicked)="modalOpen = true"></fvdr-btn>
            </div>
            <fvdr-modal
              [visible]="modalOpen"
              title="Confirm action"
              content="Are you sure you want to perform this action? This cannot be undone."
              confirmLabel="Confirm"
              cancelLabel="Cancel"
              (confirmed)="modalOpen = false"
              (cancelled)="modalOpen = false"
              (closed)="modalOpen = false"
            ></fvdr-modal>
          </div>
        </ng-container>

        <!-- SIDEBAR NAV -->
        <ng-container *ngSwitchCase="'sidebar-nav'">
          <div class="examples-group">
            <h3 class="examples-group__title">Expanded — VDR variant</h3>
            <div class="nav-example-frame" style="height:880px;">
              <fvdr-sidebar-nav
                variant="vdr"
                accountName="Project Alpha"
                [items]="demoNavItems"
                [collapsed]="false"
                style="height:880px;"
              ></fvdr-sidebar-nav>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Expanded — CA variant</h3>
            <div class="nav-example-frame" style="height:880px;">
              <fvdr-sidebar-nav
                variant="ca"
                accountName="ACME Corp"
                [items]="demoNavItems"
                [collapsed]="false"
                style="height:880px;"
              ></fvdr-sidebar-nav>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Collapsed (icon-only) — all variants</h3>
            <div class="nav-example-frame" style="height:880px;">
              <fvdr-sidebar-nav variant="vdr"      accountName="VDR Project"   [items]="demoNavItems" [collapsed]="true"  style="height:880px;"></fvdr-sidebar-nav>
              <fvdr-sidebar-nav variant="ca"       accountName="Corp Account"  [items]="demoNavItems" [collapsed]="true"  style="height:880px;"></fvdr-sidebar-nav>
              <fvdr-sidebar-nav variant="internal" accountName="Internal Tool" [items]="demoNavItems" [collapsed]="true"  style="height:880px;"></fvdr-sidebar-nav>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">
              FVDR left menu — full VDR set with nested sub-navigation (Figma 36673-1986)
            </h3>
            <p class="examples-group__note">
              Sub-navigation lives in the sidebar, not in page tabs: Documents, Reports and Settings
              are groups whose sub-items are indented, icon-less and bold when active. The chevron
              points up while a group is open. This is the same item tree the VDR product ships.
            </p>
            <div class="nav-example-frame" style="height:880px;">
              <fvdr-sidebar-nav
                variant="vdr"
                accountName="Nike"
                accountMark="NI"
                [items]="demoVdrNavItems"
                [collapsed]="false"
                style="height:880px;"
              ></fvdr-sidebar-nav>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">
              Same menu collapsed — 72px icon-only is this component's collapsed mode
            </h3>
            <div class="nav-example-frame" style="height:880px;">
              <fvdr-sidebar-nav
                variant="vdr"
                accountName="Nike"
                accountMark="NI"
                [items]="demoVdrNavItemsCollapsed"
                [collapsed]="true"
                style="height:880px;"
              ></fvdr-sidebar-nav>
            </div>
          </div>
        </ng-container>

        <!-- QUICK ACCESS MENU -->
        <ng-container *ngSwitchCase="'quick-access-menu'">
          <div class="examples-group">
            <h3 class="examples-group__title">Expanded (default)</h3>
            <div class="examples-row">
              <fvdr-quick-access-menu
                [items]="demoQaItems"
                [collapsed]="false"
              ></fvdr-quick-access-menu>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With active item</h3>
            <div class="examples-row">
              <fvdr-quick-access-menu [items]="demoQaItemsActive" [collapsed]="false"></fvdr-quick-access-menu>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Collapsed (icon-only row, same width)</h3>
            <div class="examples-row">
              <fvdr-quick-access-menu [items]="demoQaItems" [collapsed]="true"></fvdr-quick-access-menu>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With collapse-all control</h3>
            <div class="examples-row">
              <fvdr-quick-access-menu [items]="demoQaItems" [collapsed]="false" [showCollapseAll]="true"></fvdr-quick-access-menu>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Close button + project tree in the default slot</h3>
            <div class="examples-row">
              <fvdr-quick-access-menu [items]="demoQaItems" [collapsed]="false" [showClose]="true">
                <fvdr-tree [nodes]="demoProjectTree" selectedId="project"></fvdr-tree>
              </fvdr-quick-access-menu>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Count-only shortcuts (no icons)</h3>
            <div class="examples-row">
              <fvdr-quick-access-menu [items]="demoQaCounts" [collapsed]="false"></fvdr-quick-access-menu>
            </div>
          </div>
        </ng-container>

        <!-- TEXTAREA -->
        <ng-container *ngSwitchCase="'textarea'">
          <div class="examples-group">
            <h3 class="examples-group__title">States</h3>
            <div class="examples-col">
              <fvdr-textarea label="Default" placeholder="Enter description…"></fvdr-textarea>
              <fvdr-textarea label="Error" state="error" errorText="This field is required" placeholder="Enter description…"></fvdr-textarea>
              <fvdr-textarea label="Disabled" state="disabled" placeholder="Not available"></fvdr-textarea>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With character limit</h3>
            <fvdr-textarea label="Notes" [maxlength]="200" placeholder="Max 200 characters…" helperText="Enter up to 200 characters"></fvdr-textarea>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Sizes — S 14 (default) · M 15 · L 16</h3>
            <div class="examples-col">
              <fvdr-textarea label="Small"  size="s" [rows]="2" placeholder="Enter description…"></fvdr-textarea>
              <fvdr-textarea label="Medium" size="m" [rows]="2" placeholder="Enter description…"></fvdr-textarea>
              <fvdr-textarea label="Large"  size="l" [rows]="2" placeholder="Enter description…"></fvdr-textarea>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Read only — [readonly]="true" (label + full text, no box)</h3>
            <fvdr-textarea label="Request description" size="m" [readonly]="true" [ngModel]="demoReadonlyText"></fvdr-textarea>
          </div>
        </ng-container>

        <!-- SEARCH -->
        <ng-container *ngSwitchCase="'search'">
          <div class="examples-group">
            <h3 class="examples-group__title">Sizes</h3>
            <div class="examples-col">
              <fvdr-search label="Large" size="l" placeholder="Search…"></fvdr-search>
              <fvdr-search label="Medium" size="m" placeholder="Search…"></fvdr-search>
              <fvdr-search label="Small" size="s" placeholder="Search…"></fvdr-search>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">States</h3>
            <div class="examples-col">
              <fvdr-search label="Default" placeholder="Search…"></fvdr-search>
              <fvdr-search label="Error" placeholder="Search…" [error]="true" helperText="No results found"></fvdr-search>
              <fvdr-search label="Disabled" placeholder="Search unavailable" [disabled]="true"></fvdr-search>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With filter button</h3>
            <div class="examples-col">
              <fvdr-search label="No active filters" placeholder="Search…" [filter]="true" helperText="Click the filter icon to narrow results"></fvdr-search>
              <fvdr-search label="Active filters" placeholder="Search…" [filter]="true" [indicator]="true" helperText="3 filters applied"></fvdr-search>
            </div>
          </div>
        </ng-container>

        <!-- SMART SEARCH -->
        <ng-container *ngSwitchCase="'smart-search'">
          <div class="examples-group">
            <h3 class="examples-group__title">Interactive — focus for Recents + AI prompts, type for live matches</h3>
            <div class="examples-row examples-row--menu examples-row--end">
              <fvdr-smart-search
                style="width:380px"
                [(ngModel)]="demoSmartQuery"
                [recents]="demoSmartRecents"
                [aiSuggestions]="demoSmartPrompts"
                [results]="demoSmartMatches"
                (submitted)="onAiPrompt($event)"
                (resultPicked)="onSmartPick($event)"
                (showMore)="onAiPrompt('Show all results for: ' + $event)"
              ></fvdr-smart-search>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">No recents, no filter button, no trust note</h3>
            <div class="examples-row examples-row--menu examples-row--end">
              <fvdr-smart-search
                style="width:380px"
                [filter]="false"
                footerNote=""
                [aiSuggestions]="demoSmartPrompts"
                (submitted)="onAiPrompt($event)"
              ></fvdr-smart-search>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Disabled</h3>
            <div class="examples-row">
              <fvdr-smart-search style="width:380px" [disabled]="true"></fvdr-smart-search>
            </div>
          </div>
        </ng-container>

        <!-- CALENDAR -->
        <ng-container *ngSwitchCase="'calendar'">
          <div class="examples-group">
            <h3 class="examples-group__title">Single date</h3>
            <fvdr-calendar></fvdr-calendar>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Range mode</h3>
            <fvdr-calendar [rangeMode]="true"></fvdr-calendar>
          </div>
        </ng-container>

        <!-- DATEPICKER -->
        <ng-container *ngSwitchCase="'datepicker'">
          <div class="examples-group">
            <h3 class="examples-group__title">Single date</h3>
            <div class="examples-col">
              <fvdr-datepicker label="Due date" placeholder="Select date…"></fvdr-datepicker>
              <fvdr-datepicker label="Disabled" placeholder="Select date…" [disabled]="true"></fvdr-datepicker>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Range mode</h3>
            <fvdr-datepicker label="Date range" placeholder="Select range…" [rangeMode]="true"></fvdr-datepicker>
          </div>
        </ng-container>

        <!-- TIMEPICKER -->
        <ng-container *ngSwitchCase="'timepicker'">
          <div class="examples-group">
            <h3 class="examples-group__title">24h mode</h3>
            <div class="examples-col">
              <fvdr-timepicker label="Start time" mode="24h"></fvdr-timepicker>
              <fvdr-timepicker label="Disabled" mode="24h" [disabled]="true"></fvdr-timepicker>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">12h mode with UTC</h3>
            <fvdr-timepicker label="Meeting time" mode="12h" [showUtc]="true"></fvdr-timepicker>
          </div>
        </ng-container>

        <!-- PHONE INPUT -->
        <ng-container *ngSwitchCase="'phone-input'">
          <div class="examples-group">
            <h3 class="examples-group__title">Default</h3>
            <div class="examples-col">
              <fvdr-phone-input label="Phone number"></fvdr-phone-input>
              <fvdr-phone-input label="Disabled" [disabled]="true"></fvdr-phone-input>
              <fvdr-phone-input label="With error" errorText="Invalid phone number"></fvdr-phone-input>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Sizes — L 48 · M 40 (default) · S 32</h3>
            <div class="examples-col">
              <fvdr-phone-input label="Large"  size="l"></fvdr-phone-input>
              <fvdr-phone-input label="Medium" size="m"></fvdr-phone-input>
              <fvdr-phone-input label="Small"  size="s"></fvdr-phone-input>
            </div>
          </div>
        </ng-container>

        <!-- TEXT EDITOR -->
        <ng-container *ngSwitchCase="'text-editor'">
          <div class="examples-group">
            <h3 class="examples-group__title">Basic toolbar</h3>
            <fvdr-text-editor label="Description" toolbar="basic" [height]="240"></fvdr-text-editor>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Full toolbar</h3>
            <fvdr-text-editor label="Notes" toolbar="full" [height]="300"></fvdr-text-editor>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Disabled</h3>
            <fvdr-text-editor label="Readonly" [disabled]="true"></fvdr-text-editor>
          </div>
        </ng-container>

        <!-- RADIO -->
        <ng-container *ngSwitchCase="'radio'">
          <div class="examples-group">
            <h3 class="examples-group__title">Vertical (default)</h3>
            <fvdr-radio [options]="demoRadioOptions" [(value)]="demoRadioValue" layout="vertical"></fvdr-radio>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Horizontal</h3>
            <fvdr-radio [options]="demoRadioOptions" [(value)]="demoRadioValue" layout="horizontal"></fvdr-radio>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Sizes — S 14 (default) · M 15 · L 16</h3>
            <div class="examples-row" style="align-items:flex-start; gap:48px">
              <fvdr-radio [options]="demoRadioOptions" [(value)]="demoRadioValue" size="s"></fvdr-radio>
              <fvdr-radio [options]="demoRadioOptions" [(value)]="demoRadioValue" size="m"></fvdr-radio>
              <fvdr-radio [options]="demoRadioOptions" [(value)]="demoRadioValue" size="l"></fvdr-radio>
            </div>
          </div>
        </ng-container>

        <!-- SEGMENT -->
        <ng-container *ngSwitchCase="'segment'">

          <!-- ── Segment control (Primary) ── -->
          <div class="examples-group">
            <h3 class="examples-group__title">Segment control — 2 options</h3>
            <fvdr-segment [items]="demoSeg2" [(activeId)]="demoSeg2Value"></fvdr-segment>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Segment control — 3 options</h3>
            <fvdr-segment [items]="demoSegmentItems" [(activeId)]="demoSegmentValue"></fvdr-segment>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Segment control — 4 options</h3>
            <fvdr-segment [items]="demoSegmentItems4" [(activeId)]="demoSegmentValue4"></fvdr-segment>
          </div>

          <!-- ── Table segment control ── -->
          <div class="examples-group">
            <h3 class="examples-group__title">Table segment — S size 28px · Icon + Label</h3>
            <fvdr-segment variant="table" size="sm" [items]="demoTableSegIconLabel" [(activeId)]="demoTableSegValue"></fvdr-segment>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Table segment — S size 28px · Label only</h3>
            <fvdr-segment variant="table" size="sm" [items]="demoTableSegLabel" [(activeId)]="demoTableSegValue2"></fvdr-segment>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Table segment — S size 28px · Label + Counter</h3>
            <fvdr-segment variant="table" size="sm" [items]="demoTableSegCounter" [(activeId)]="demoTableSegValue3"></fvdr-segment>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Table segment — S size 28px · Icon only</h3>
            <fvdr-segment variant="table" size="sm" [items]="demoTableSegIconOnly" [(activeId)]="demoTableSegValue4"></fvdr-segment>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Table segment — M size 40px · Icon + Label</h3>
            <fvdr-segment variant="table" size="md" [items]="demoTableSegIconLabel" [(activeId)]="demoTableSegValue5"></fvdr-segment>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Table segment — M size 40px · Label + Counter</h3>
            <fvdr-segment variant="table" size="md" [items]="demoTableSegCounter" [(activeId)]="demoTableSegValue6"></fvdr-segment>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Table segment — Mobile 32px · Icon + Label</h3>
            <fvdr-segment variant="table" size="mobile" [items]="demoTableSegIconLabel" [(activeId)]="demoTableSegValue7"></fvdr-segment>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Table segment — Active middle item</h3>
            <fvdr-segment variant="table" size="sm" [items]="demoTableSegLabel" [(activeId)]="demoTableSegMiddle"></fvdr-segment>
          </div>

        </ng-container>

        <!-- CHIP -->
        <ng-container *ngSwitchCase="'chip'">

          <!-- ── Rect: sizes × colors ── -->
          <div class="examples-group">
            <h3 class="examples-group__title">Rect — all sizes × colors</h3>
            <div class="chip-matrix">
              <!-- header row -->
              <div class="chip-matrix__size-label"></div>
              <div class="chip-matrix__header-row">
                <span class="chip-matrix__col-label">default</span>
                <span class="chip-matrix__col-label">green</span>
                <span class="chip-matrix__col-label">yellow</span>
                <span class="chip-matrix__col-label">orange</span>
                <span class="chip-matrix__col-label">lime</span>
                <span class="chip-matrix__col-label">teal</span>
                <span class="chip-matrix__col-label">danger</span>
                <span class="chip-matrix__col-label">blue</span>
                <span class="chip-matrix__col-label">indigo</span>
                <span class="chip-matrix__col-label">purple</span>
                <span class="chip-matrix__col-label">magenta</span>
                <span class="chip-matrix__col-label">grey</span>
                <span class="chip-matrix__col-label">coffee</span>
              </div>
              <!-- xl -->
              <div class="chip-matrix__size-label">XL<span class="chip-matrix__px">36px</span></div>
              <div class="chip-matrix__row">
                <fvdr-chip label="Label" variant="default" size="xl"></fvdr-chip>
                <fvdr-chip label="Label" variant="green"   size="xl"></fvdr-chip>
                <fvdr-chip label="Label" variant="yellow"  size="xl"></fvdr-chip>
                <fvdr-chip label="Label" variant="orange"  size="xl"></fvdr-chip>
                <fvdr-chip label="Label" variant="lime"    size="xl"></fvdr-chip>
                <fvdr-chip label="Label" variant="teal"    size="xl"></fvdr-chip>
                <fvdr-chip label="Label" variant="danger"  size="xl"></fvdr-chip>
                <fvdr-chip label="Label" variant="blue"    size="xl"></fvdr-chip>
                <fvdr-chip label="Label" variant="indigo"  size="xl"></fvdr-chip>
                <fvdr-chip label="Label" variant="purple"  size="xl"></fvdr-chip>
                <fvdr-chip label="Label" variant="magenta" size="xl"></fvdr-chip>
                <fvdr-chip label="Label" variant="grey"    size="xl"></fvdr-chip>
                <fvdr-chip label="Label" variant="coffee"  size="xl"></fvdr-chip>
              </div>
              <!-- l -->
              <div class="chip-matrix__size-label">L<span class="chip-matrix__px">32px</span></div>
              <div class="chip-matrix__row">
                <fvdr-chip label="Label" variant="default" size="l"></fvdr-chip>
                <fvdr-chip label="Label" variant="green"   size="l"></fvdr-chip>
                <fvdr-chip label="Label" variant="yellow"  size="l"></fvdr-chip>
                <fvdr-chip label="Label" variant="orange"  size="l"></fvdr-chip>
                <fvdr-chip label="Label" variant="lime"    size="l"></fvdr-chip>
                <fvdr-chip label="Label" variant="teal"    size="l"></fvdr-chip>
                <fvdr-chip label="Label" variant="danger"  size="l"></fvdr-chip>
                <fvdr-chip label="Label" variant="blue"    size="l"></fvdr-chip>
                <fvdr-chip label="Label" variant="indigo"  size="l"></fvdr-chip>
                <fvdr-chip label="Label" variant="purple"  size="l"></fvdr-chip>
                <fvdr-chip label="Label" variant="magenta" size="l"></fvdr-chip>
                <fvdr-chip label="Label" variant="grey"    size="l"></fvdr-chip>
                <fvdr-chip label="Label" variant="coffee"  size="l"></fvdr-chip>
              </div>
              <!-- m -->
              <div class="chip-matrix__size-label">M<span class="chip-matrix__px">28px</span></div>
              <div class="chip-matrix__row">
                <fvdr-chip label="Label" variant="default" size="m"></fvdr-chip>
                <fvdr-chip label="Label" variant="green"   size="m"></fvdr-chip>
                <fvdr-chip label="Label" variant="yellow"  size="m"></fvdr-chip>
                <fvdr-chip label="Label" variant="orange"  size="m"></fvdr-chip>
                <fvdr-chip label="Label" variant="lime"    size="m"></fvdr-chip>
                <fvdr-chip label="Label" variant="teal"    size="m"></fvdr-chip>
                <fvdr-chip label="Label" variant="danger"  size="m"></fvdr-chip>
                <fvdr-chip label="Label" variant="blue"    size="m"></fvdr-chip>
                <fvdr-chip label="Label" variant="indigo"  size="m"></fvdr-chip>
                <fvdr-chip label="Label" variant="purple"  size="m"></fvdr-chip>
                <fvdr-chip label="Label" variant="magenta" size="m"></fvdr-chip>
                <fvdr-chip label="Label" variant="grey"    size="m"></fvdr-chip>
                <fvdr-chip label="Label" variant="coffee"  size="m"></fvdr-chip>
              </div>
              <!-- s -->
              <div class="chip-matrix__size-label">S<span class="chip-matrix__px">24px</span></div>
              <div class="chip-matrix__row">
                <fvdr-chip label="Label" variant="default" size="s"></fvdr-chip>
                <fvdr-chip label="Label" variant="green"   size="s"></fvdr-chip>
                <fvdr-chip label="Label" variant="yellow"  size="s"></fvdr-chip>
                <fvdr-chip label="Label" variant="orange"  size="s"></fvdr-chip>
                <fvdr-chip label="Label" variant="lime"    size="s"></fvdr-chip>
                <fvdr-chip label="Label" variant="teal"    size="s"></fvdr-chip>
                <fvdr-chip label="Label" variant="danger"  size="s"></fvdr-chip>
                <fvdr-chip label="Label" variant="blue"    size="s"></fvdr-chip>
                <fvdr-chip label="Label" variant="indigo"  size="s"></fvdr-chip>
                <fvdr-chip label="Label" variant="purple"  size="s"></fvdr-chip>
                <fvdr-chip label="Label" variant="magenta" size="s"></fvdr-chip>
                <fvdr-chip label="Label" variant="grey"    size="s"></fvdr-chip>
                <fvdr-chip label="Label" variant="coffee"  size="s"></fvdr-chip>
              </div>
              <!-- xs -->
              <div class="chip-matrix__size-label">XS<span class="chip-matrix__px">20px</span></div>
              <div class="chip-matrix__row">
                <fvdr-chip label="Label" variant="default" size="xs"></fvdr-chip>
                <fvdr-chip label="Label" variant="green"   size="xs"></fvdr-chip>
                <fvdr-chip label="Label" variant="yellow"  size="xs"></fvdr-chip>
                <fvdr-chip label="Label" variant="orange"  size="xs"></fvdr-chip>
                <fvdr-chip label="Label" variant="lime"    size="xs"></fvdr-chip>
                <fvdr-chip label="Label" variant="teal"    size="xs"></fvdr-chip>
                <fvdr-chip label="Label" variant="danger"  size="xs"></fvdr-chip>
                <fvdr-chip label="Label" variant="blue"    size="xs"></fvdr-chip>
                <fvdr-chip label="Label" variant="indigo"  size="xs"></fvdr-chip>
                <fvdr-chip label="Label" variant="purple"  size="xs"></fvdr-chip>
                <fvdr-chip label="Label" variant="magenta" size="xs"></fvdr-chip>
                <fvdr-chip label="Label" variant="grey"    size="xs"></fvdr-chip>
                <fvdr-chip label="Label" variant="coffee"  size="xs"></fvdr-chip>
              </div>
            </div>
          </div>

          <!-- ── Pill: sizes × colors ── -->
          <div class="examples-group">
            <h3 class="examples-group__title">Pill — all sizes × colors</h3>
            <div class="chip-matrix">
              <!-- header row -->
              <div class="chip-matrix__size-label"></div>
              <div class="chip-matrix__header-row">
                <span class="chip-matrix__col-label">default</span>
                <span class="chip-matrix__col-label">green</span>
                <span class="chip-matrix__col-label">yellow</span>
                <span class="chip-matrix__col-label">orange</span>
                <span class="chip-matrix__col-label">lime</span>
                <span class="chip-matrix__col-label">teal</span>
                <span class="chip-matrix__col-label">danger</span>
                <span class="chip-matrix__col-label">blue</span>
                <span class="chip-matrix__col-label">indigo</span>
                <span class="chip-matrix__col-label">purple</span>
                <span class="chip-matrix__col-label">magenta</span>
                <span class="chip-matrix__col-label">grey</span>
                <span class="chip-matrix__col-label">coffee</span>
              </div>
              <!-- xl -->
              <div class="chip-matrix__size-label">XL<span class="chip-matrix__px">36px</span></div>
              <div class="chip-matrix__row">
                <fvdr-chip label="Label" variant="default" size="xl" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="green"   size="xl" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="yellow"  size="xl" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="orange"  size="xl" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="lime"    size="xl" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="teal"    size="xl" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="danger"  size="xl" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="blue"    size="xl" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="indigo"  size="xl" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="purple"  size="xl" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="magenta" size="xl" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="grey"    size="xl" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="coffee"  size="xl" [rounded]="true"></fvdr-chip>
              </div>
              <!-- l -->
              <div class="chip-matrix__size-label">L<span class="chip-matrix__px">32px</span></div>
              <div class="chip-matrix__row">
                <fvdr-chip label="Label" variant="default" size="l" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="green"   size="l" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="yellow"  size="l" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="orange"  size="l" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="lime"    size="l" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="teal"    size="l" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="danger"  size="l" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="blue"    size="l" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="indigo"  size="l" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="purple"  size="l" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="magenta" size="l" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="grey"    size="l" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="coffee"  size="l" [rounded]="true"></fvdr-chip>
              </div>
              <!-- m -->
              <div class="chip-matrix__size-label">M<span class="chip-matrix__px">28px</span></div>
              <div class="chip-matrix__row">
                <fvdr-chip label="Label" variant="default" size="m" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="green"   size="m" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="yellow"  size="m" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="orange"  size="m" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="lime"    size="m" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="teal"    size="m" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="danger"  size="m" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="blue"    size="m" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="indigo"  size="m" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="purple"  size="m" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="magenta" size="m" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="grey"    size="m" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="coffee"  size="m" [rounded]="true"></fvdr-chip>
              </div>
              <!-- s -->
              <div class="chip-matrix__size-label">S<span class="chip-matrix__px">24px</span></div>
              <div class="chip-matrix__row">
                <fvdr-chip label="Label" variant="default" size="s" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="green"   size="s" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="yellow"  size="s" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="orange"  size="s" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="lime"    size="s" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="teal"    size="s" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="danger"  size="s" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="blue"    size="s" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="indigo"  size="s" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="purple"  size="s" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="magenta" size="s" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="grey"    size="s" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="coffee"  size="s" [rounded]="true"></fvdr-chip>
              </div>
              <!-- xs -->
              <div class="chip-matrix__size-label">XS<span class="chip-matrix__px">20px</span></div>
              <div class="chip-matrix__row">
                <fvdr-chip label="Label" variant="default" size="xs" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="green"   size="xs" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="yellow"  size="xs" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="orange"  size="xs" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="lime"    size="xs" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="teal"    size="xs" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="danger"  size="xs" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="blue"    size="xs" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="indigo"  size="xs" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="purple"  size="xs" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="magenta" size="xs" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="grey"    size="xs" [rounded]="true"></fvdr-chip>
                <fvdr-chip label="Label" variant="coffee"  size="xs" [rounded]="true"></fvdr-chip>
              </div>
            </div>
          </div>

          <!-- ── States ── -->
          <div class="examples-group">
            <h3 class="examples-group__title">States</h3>
            <div class="examples-row examples-row--wrap" style="align-items:center">
              <div class="example-labeled"><fvdr-chip label="Default"   variant="green"></fvdr-chip><span class="example-label">default</span></div>
              <div class="example-labeled"><fvdr-chip label="Selected"  variant="green" [selected]="true"></fvdr-chip><span class="example-label">selected</span></div>
              <div class="example-labeled"><fvdr-chip label="Removable" variant="green" [removable]="true"></fvdr-chip><span class="example-label">removable</span></div>
              <div class="example-labeled"><fvdr-chip label="Clickable" variant="green" [clickable]="true"></fvdr-chip><span class="example-label">clickable</span></div>
            </div>
          </div>

          <!-- ── Anatomy ── -->
          <div class="examples-group">
            <h3 class="examples-group__title">With icon &amp; counter</h3>
            <div class="examples-row examples-row--wrap" style="align-items:center">
              <div class="example-labeled"><fvdr-chip label="Reports" variant="indigo" icon="reports"></fvdr-chip><span class="example-label">icon left</span></div>
              <div class="example-labeled"><fvdr-chip label="Status"  variant="teal"   statusColor="#2C9C74"></fvdr-chip><span class="example-label">status dot</span></div>
              <div class="example-labeled"><fvdr-chip label="Alerts"  variant="danger"  [counter]="5"></fvdr-chip><span class="example-label">counter</span></div>
              <div class="example-labeled"><fvdr-chip label="Tag"     variant="purple"  icon="filter" [counter]="12" [removable]="true"></fvdr-chip><span class="example-label">icon + counter + remove</span></div>
            </div>
          </div>

          <!-- ── User chips (with avatar) ── -->
          <div class="examples-group">
            <h3 class="examples-group__title">With avatar — initials</h3>
            <div class="chip-matrix">
              <!-- header -->
              <div class="chip-matrix__size-label"></div>
              <div class="chip-matrix__header-row">
                <span class="chip-matrix__col-label">default</span>
                <span class="chip-matrix__col-label">danger</span>
                <span class="chip-matrix__col-label">yellow</span>
                <span class="chip-matrix__col-label">disabled</span>
              </div>
              <!-- xl = L 36px -->
              <div class="chip-matrix__size-label">L<span class="chip-matrix__px">36px</span></div>
              <div class="chip-matrix__row chip-matrix__row--user">
                <fvdr-chip label="Abner Sheldon" variant="default" size="xl" [rounded]="true" [removable]="true" avatarInitials="AS"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="danger"  size="xl" [rounded]="true" [removable]="true" avatarInitials="AS"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="yellow"  size="xl" [rounded]="true" [removable]="true" avatarInitials="AS"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="default" size="xl" [rounded]="true" [removable]="true" avatarInitials="AS" style="opacity:.4;pointer-events:none"></fvdr-chip>
              </div>
              <!-- l = M 32px -->
              <div class="chip-matrix__size-label">M<span class="chip-matrix__px">32px</span></div>
              <div class="chip-matrix__row chip-matrix__row--user">
                <fvdr-chip label="Abner Sheldon" variant="default" size="l" [rounded]="true" [removable]="true" avatarInitials="AS"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="danger"  size="l" [rounded]="true" [removable]="true" avatarInitials="AS"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="yellow"  size="l" [rounded]="true" [removable]="true" avatarInitials="AS"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="default" size="l" [rounded]="true" [removable]="true" avatarInitials="AS" style="opacity:.4;pointer-events:none"></fvdr-chip>
              </div>
              <!-- m = S 28px -->
              <div class="chip-matrix__size-label">S<span class="chip-matrix__px">28px</span></div>
              <div class="chip-matrix__row chip-matrix__row--user">
                <fvdr-chip label="Abner Sheldon" variant="default" size="m" [rounded]="true" [removable]="true" avatarInitials="AS"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="danger"  size="m" [rounded]="true" [removable]="true" avatarInitials="AS"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="yellow"  size="m" [rounded]="true" [removable]="true" avatarInitials="AS"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="default" size="m" [rounded]="true" [removable]="true" avatarInitials="AS" style="opacity:.4;pointer-events:none"></fvdr-chip>
              </div>
            </div>
          </div>

          <div class="examples-group">
            <h3 class="examples-group__title">With avatar — photo</h3>
            <div class="chip-matrix">
              <!-- header -->
              <div class="chip-matrix__size-label"></div>
              <div class="chip-matrix__header-row">
                <span class="chip-matrix__col-label">default</span>
                <span class="chip-matrix__col-label">danger</span>
                <span class="chip-matrix__col-label">yellow</span>
                <span class="chip-matrix__col-label">disabled</span>
              </div>
              <!-- xl = L 36px -->
              <div class="chip-matrix__size-label">L<span class="chip-matrix__px">36px</span></div>
              <div class="chip-matrix__row chip-matrix__row--user">
                <fvdr-chip label="Abner Sheldon" variant="default" size="xl" [rounded]="true" [removable]="true" avatarSrc="https://i.pravatar.cc/36?img=12"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="danger"  size="xl" [rounded]="true" [removable]="true" avatarSrc="https://i.pravatar.cc/36?img=12"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="yellow"  size="xl" [rounded]="true" [removable]="true" avatarSrc="https://i.pravatar.cc/36?img=12"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="default" size="xl" [rounded]="true" [removable]="true" avatarSrc="https://i.pravatar.cc/36?img=12" style="opacity:.4;pointer-events:none"></fvdr-chip>
              </div>
              <!-- l = M 32px -->
              <div class="chip-matrix__size-label">M<span class="chip-matrix__px">32px</span></div>
              <div class="chip-matrix__row chip-matrix__row--user">
                <fvdr-chip label="Abner Sheldon" variant="default" size="l" [rounded]="true" [removable]="true" avatarSrc="https://i.pravatar.cc/32?img=12"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="danger"  size="l" [rounded]="true" [removable]="true" avatarSrc="https://i.pravatar.cc/32?img=12"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="yellow"  size="l" [rounded]="true" [removable]="true" avatarSrc="https://i.pravatar.cc/32?img=12"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="default" size="l" [rounded]="true" [removable]="true" avatarSrc="https://i.pravatar.cc/32?img=12" style="opacity:.4;pointer-events:none"></fvdr-chip>
              </div>
              <!-- m = S 28px -->
              <div class="chip-matrix__size-label">S<span class="chip-matrix__px">28px</span></div>
              <div class="chip-matrix__row chip-matrix__row--user">
                <fvdr-chip label="Abner Sheldon" variant="default" size="m" [rounded]="true" [removable]="true" avatarSrc="https://i.pravatar.cc/28?img=12"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="danger"  size="m" [rounded]="true" [removable]="true" avatarSrc="https://i.pravatar.cc/28?img=12"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="yellow"  size="m" [rounded]="true" [removable]="true" avatarSrc="https://i.pravatar.cc/28?img=12"></fvdr-chip>
                <fvdr-chip label="Abner Sheldon" variant="default" size="m" [rounded]="true" [removable]="true" avatarSrc="https://i.pravatar.cc/28?img=12" style="opacity:.4;pointer-events:none"></fvdr-chip>
              </div>
            </div>
          </div>

        </ng-container>

        <!-- MULTISELECT -->
        <ng-container *ngSwitchCase="'multiselect'">
          <div class="examples-group">
            <h3 class="examples-group__title">Default</h3>
            <div class="examples-col">
              <fvdr-multiselect label="Countries" [options]="demoMultiselectOptions" placeholder="Select countries…" [(values)]="demoMultiselectValues"></fvdr-multiselect>
              <fvdr-multiselect label="Pre-selected" [options]="demoMultiselectOptions" [values]="demoMultiselectPreselected" placeholder="Select countries…"></fvdr-multiselect>
              <fvdr-multiselect label="Disabled" [options]="demoMultiselectOptions" placeholder="Not available" [disabled]="true"></fvdr-multiselect>
            </div>
          </div>
        </ng-container>

        <!-- DROPLIST -->
        <ng-container *ngSwitchCase="'droplist'">
          <div class="examples-group">
            <h3 class="examples-group__title">Context menu (icons + shortcuts)</h3>
            <div class="examples-row">
              <fvdr-droplist [items]="demoDroplistItems" activeId="edit"></fvdr-droplist>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Text only</h3>
            <div class="examples-row">
              <fvdr-droplist [items]="demoDroplistTextOnly"></fvdr-droplist>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With badges</h3>
            <div class="examples-row">
              <fvdr-droplist [items]="demoDroplistBadges"></fvdr-droplist>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Active / disabled / danger states</h3>
            <div class="examples-row">
              <fvdr-droplist [items]="demoDroplistStates" activeId="active-item"></fvdr-droplist>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Button / action menu</h3>
            <div class="examples-row">
              <fvdr-droplist [items]="demoDroplistActions"></fvdr-droplist>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With description</h3>
            <div class="examples-row">
              <fvdr-droplist [items]="demoDroplistDescriptions"></fvdr-droplist>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Checkbox multi-select</h3>
            <div class="examples-row">
              <fvdr-droplist
                [items]="demoDroplistCheckboxItems"
                [checkboxes]="true"
                [selectedIds]="demoDroplistChecked"
                (selectionChange)="demoDroplistChecked=$event"
              ></fvdr-droplist>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Cascade (hover to expand)</h3>
            <div class="examples-row">
              <fvdr-droplist [items]="demoDroplistCascade"></fvdr-droplist>
            </div>
          </div>
        </ng-container>

        <!-- COUNTER -->
        <ng-container *ngSwitchCase="'counter'">
          <div class="examples-group">
            <h3 class="examples-group__title">Small (s)</h3>
            <div class="examples-row examples-row--wrap">
              <div class="example-labeled"><fvdr-counter [value]="3"   variant="default" size="s"></fvdr-counter><span>default</span></div>
              <div class="example-labeled"><fvdr-counter [value]="12"  variant="primary" size="s"></fvdr-counter><span>primary</span></div>
              <div class="example-labeled"><fvdr-counter [value]="99"  variant="error"   size="s"></fvdr-counter><span>error</span></div>
              <div class="example-labeled"><fvdr-counter [value]="150" variant="warning" size="s"></fvdr-counter><span>warning (capped)</span></div>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Medium (m)</h3>
            <div class="examples-row examples-row--wrap">
              <div class="example-labeled"><fvdr-counter [value]="7"  variant="default" size="m"></fvdr-counter><span>default</span></div>
              <div class="example-labeled"><fvdr-counter [value]="42" variant="primary" size="m"></fvdr-counter><span>primary</span></div>
            </div>
          </div>
        </ng-container>

        <!-- INLINE MESSAGE -->
        <ng-container *ngSwitchCase="'inline-message'">
          <div class="examples-group">
            <h3 class="examples-group__title">Variants</h3>
            <div class="examples-col">
              <fvdr-inline-message variant="info"    text="Your changes will be auto-saved."></fvdr-inline-message>
              <fvdr-inline-message variant="success" text="Settings saved successfully."></fvdr-inline-message>
              <fvdr-inline-message variant="warning" text="You have unsaved changes."></fvdr-inline-message>
              <fvdr-inline-message variant="error"   text="Failed to connect. Please retry."></fvdr-inline-message>
            </div>
          </div>
        </ng-container>

        <!-- INFO BANNER -->
        <ng-container *ngSwitchCase="'info-banner'">
          <div class="examples-group">
            <h3 class="examples-group__title">Variants</h3>
            <div class="examples-col">
              <fvdr-info-banner variant="info"    title="Update available" message="A new version of this feature is ready."></fvdr-info-banner>
              <fvdr-info-banner variant="success" title="Import complete"  message="120 records were successfully imported."></fvdr-info-banner>
              <fvdr-info-banner variant="warning" title="Action required"  message="Please verify your email address."></fvdr-info-banner>
              <fvdr-info-banner variant="error"   title="Error"            message="Failed to load data. Please refresh."></fvdr-info-banner>
            </div>
          </div>
        </ng-container>

        <!-- TOAST -->
        <ng-container *ngSwitchCase="'toast'">
          <div class="examples-group">
            <h3 class="examples-group__title">Severities</h3>
            <div class="toast-preview">
              <fvdr-toast variant="success" message="Message Content" [duration]="0"></fvdr-toast>
              <fvdr-toast variant="warning" message="Message Content" [duration]="0"></fvdr-toast>
              <fvdr-toast variant="error"   message="Message Content" [duration]="0"></fvdr-toast>
              <fvdr-toast variant="info"    message="Message Content" [duration]="0"></fvdr-toast>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With title</h3>
            <div class="toast-preview">
              <fvdr-toast variant="success" title="Saved!"  message="Your changes were saved successfully." [duration]="0"></fvdr-toast>
              <fvdr-toast variant="error"   title="Error"   message="Something went wrong. Please try again." [duration]="0"></fvdr-toast>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With actions</h3>
            <div class="toast-preview">
              <fvdr-toast variant="success" message="Lorem ipsum dolor" [actions]="demoToastActions" [duration]="0"></fvdr-toast>
              <fvdr-toast variant="warning" message="Lorem ipsum dolor" [actions]="demoToastActions" [duration]="0"></fvdr-toast>
              <fvdr-toast variant="error"   message="Lorem ipsum dolor" [actions]="demoToastActions" [duration]="0"></fvdr-toast>
              <fvdr-toast variant="info"    message="Lorem ipsum dolor" [actions]="demoToastActions" [duration]="0"></fvdr-toast>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Trigger toasts</h3>
            <div class="examples-row examples-row--wrap">
              <fvdr-btn label="Success toast" variant="primary"   size="m" (clicked)="toastSvc.show({ variant: 'success', title: 'Saved!',   message: 'Your changes were saved.' })"></fvdr-btn>
              <fvdr-btn label="Error toast"   variant="danger"    size="m" (clicked)="toastSvc.show({ variant: 'error',   title: 'Error',     message: 'Something went wrong.' })"></fvdr-btn>
              <fvdr-btn label="Warning toast" variant="secondary" size="m" (clicked)="toastSvc.show({ variant: 'warning', title: 'Warning',   message: 'Unsaved changes detected.' })"></fvdr-btn>
              <fvdr-btn label="Info toast"    variant="ghost"     size="m" (clicked)="toastSvc.show({ variant: 'info',    title: 'Info',      message: 'New update available.' })"></fvdr-btn>
              <fvdr-btn label="Toast with actions" variant="secondary" size="m" (clicked)="toastSvc.show({ variant: 'info', message: 'A file was deleted.', duration: 0, actions: [{ label: 'Undo', onClick: undoAction }, { label: 'Dismiss' }] })"></fvdr-btn>
            </div>
          </div>
        </ng-container>

        <!-- TABLE -->
        <ng-container *ngSwitchCase="'table'">
          <div class="examples-group">
            <h3 class="examples-group__title">Basic table</h3>
            <fvdr-table [columns]="demoTableCols" [data]="demoTableData"></fvdr-table>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Selectable + bordered</h3>
            <fvdr-table [columns]="demoTableCols" [data]="demoTableData" [selectable]="true" [bordered]="true"></fvdr-table>
          </div>
        </ng-container>

        <!-- TREE -->
        <ng-container *ngSwitchCase="'tree'">
          <div class="examples-group">
            <h3 class="examples-group__title">File tree</h3>
            <fvdr-tree [nodes]="demoTreeNodes"></fvdr-tree>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Project tree — root mark, open on first render</h3>
            <fvdr-tree [nodes]="demoProjectTree" selectedId="project"></fvdr-tree>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With checkboxes (group / permission tree)</h3>
            <fvdr-tree [nodes]="demoGroupTree" [checkboxes]="true"></fvdr-tree>
          </div>
        </ng-container>

        <!-- DROP AREA -->
        <ng-container *ngSwitchCase="'drop-area'">
          <div class="examples-group">
            <h3 class="examples-group__title">Default</h3>
            <fvdr-drop-area title="Drag &amp; drop files here" subtitle="or click to browse"></fvdr-drop-area>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Disabled</h3>
            <fvdr-drop-area title="Upload not available" subtitle="Contact admin" [disabled]="true"></fvdr-drop-area>
          </div>
        </ng-container>

        <!-- FILE ICON -->
        <ng-container *ngSwitchCase="'file-icon'">
          <div class="examples-group">
            <h3 class="examples-group__title">Folders</h3>
            <div class="examples-row examples-row--wrap">
              <div class="example-labeled"><fvdr-file-icon type="folder"></fvdr-file-icon><span>folder</span></div>
              <div class="example-labeled"><fvdr-file-icon type="folder-colored"></fvdr-file-icon><span>colored</span></div>
              <div class="example-labeled"><fvdr-file-icon type="folder-open"></fvdr-file-icon><span>open</span></div>
              <div class="example-labeled"><fvdr-file-icon type="folder-locked"></fvdr-file-icon><span>locked</span></div>
              <div class="example-labeled"><fvdr-file-icon type="folder-files"></fvdr-file-icon><span>files</span></div>
              <div class="example-labeled"><fvdr-file-icon type="folder-requests"></fvdr-file-icon><span>requests</span></div>
              <div class="example-labeled"><fvdr-file-icon type="folder-recycle"></fvdr-file-icon><span>recycle</span></div>
              <div class="example-labeled"><fvdr-file-icon type="folder-qa"></fvdr-file-icon><span>qa</span></div>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Documents</h3>
            <div class="examples-row examples-row--wrap">
              <div class="example-labeled"><fvdr-file-icon type="doc"></fvdr-file-icon><span>doc</span></div>
              <div class="example-labeled"><fvdr-file-icon type="pdf"></fvdr-file-icon><span>pdf</span></div>
              <div class="example-labeled"><fvdr-file-icon type="ppt"></fvdr-file-icon><span>ppt</span></div>
              <div class="example-labeled"><fvdr-file-icon type="xls"></fvdr-file-icon><span>xls</span></div>
              <div class="example-labeled"><fvdr-file-icon type="image"></fvdr-file-icon><span>image</span></div>
              <div class="example-labeled"><fvdr-file-icon type="video"></fvdr-file-icon><span>video</span></div>
              <div class="example-labeled"><fvdr-file-icon type="zip"></fvdr-file-icon><span>zip</span></div>
              <div class="example-labeled"><fvdr-file-icon type="txt"></fvdr-file-icon><span>txt</span></div>
              <div class="example-labeled"><fvdr-file-icon type="code"></fvdr-file-icon><span>code</span></div>
              <div class="example-labeled"><fvdr-file-icon type="eml"></fvdr-file-icon><span>eml</span></div>
            </div>
          </div>
        </ng-container>

        <!-- DOC INFO CARD -->
        <ng-container *ngSwitchCase="'doc-info-card'">
          <div class="examples-group">
            <h3 class="examples-group__title">Default — page placeholder + key facts</h3>
            <div class="examples-row">
              <fvdr-doc-info-card name="5.5.3 Asset Purchase Agreement.pdf" type="pdf" [fields]="demoDocFields"></fvdr-doc-info-card>
              <fvdr-doc-info-card name="FY23 Audit — consolidated statements and notes.xlsx" type="xls" [fields]="demoDocFieldsXls"></fvdr-doc-info-card>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">No fields</h3>
            <div class="examples-row">
              <fvdr-doc-info-card name="Board Minutes 2023-11.doc" type="doc"></fvdr-doc-info-card>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">In context — hover a citation chip</h3>
            <div class="examples-row examples-row--menu">
              <span>The purchase price is set in</span>
              <span class="dic-host" (mouseenter)="demoDocHover = true" (mouseleave)="demoDocHover = false">
                <fvdr-ai-citation variant="chip" label="5.5.3 Asset Purchase Agreement.pdf" fileType="pdf" [page]="4"></fvdr-ai-citation>
                <fvdr-doc-info-card *ngIf="demoDocHover" class="dic-host__card"
                  name="5.5.3 Asset Purchase Agreement.pdf" type="pdf" [fields]="demoDocFields"></fvdr-doc-info-card>
              </span>
            </div>
          </div>
        </ng-container>

        <!-- REDACTION MARK CARD -->
        <ng-container *ngSwitchCase="'redaction-mark-card'">
          <div class="examples-group">
            <h3 class="examples-group__title">Data types</h3>
            <div class="examples-col" style="max-width: 320px;">
              <fvdr-redaction-mark-card type="personal-name" title="Andrew State" status="applied"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="address" title="221B Baker Street" status="applied"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="date-time" title="14 Mar 2026, 09:30" status="applied"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="email" title="andrew@example.com" status="applied"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="phone" title="+44 20 7946 0958" status="applied"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="iban" title="GB29 NWBK 6016 1331 9268 19" status="applied"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="ssn" title="078-05-1120" status="applied"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="passport" title="X12345678" status="applied"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="text-mark" title="Confidential clause" status="applied"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="redacted-area" title="Redacted area" status="applied"></fvdr-redaction-mark-card>
            </div>
          </div>

          <div class="examples-group">
            <h3 class="examples-group__title">Status</h3>
            <div class="examples-col" style="max-width: 320px;">
              <fvdr-redaction-mark-card type="personal-name" title="Andrew State" status="draft"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="personal-name" title="Andrew State" status="applied"></fvdr-redaction-mark-card>
            </div>
          </div>

          <div class="examples-group">
            <h3 class="examples-group__title">Grouped by page (subtitle = type)</h3>
            <div class="examples-col" style="max-width: 320px;">
              <fvdr-redaction-mark-card type="personal-name" title="Andrew State" groupedBy="page" status="applied"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="email" title="andrew@example.com" groupedBy="page" status="draft"></fvdr-redaction-mark-card>
            </div>
          </div>

          <div class="examples-group">
            <h3 class="examples-group__title">Grouped by category (subtitle = page)</h3>
            <div class="examples-col" style="max-width: 320px;">
              <fvdr-redaction-mark-card type="personal-name" title="Andrew State" pageLabel="Page 1" groupedBy="category" status="applied"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="email" title="andrew@example.com" pageLabel="Page 3" groupedBy="category" status="draft"></fvdr-redaction-mark-card>
            </div>
          </div>

          <div class="examples-group">
            <h3 class="examples-group__title">Selected (active mark)</h3>
            <div class="examples-col" style="max-width: 320px;">
              <fvdr-redaction-mark-card type="iban" title="GB29 NWBK 6016 1331 9268 19" pageLabel="Page 2" groupedBy="category" status="draft" [selected]="true"></fvdr-redaction-mark-card>
            </div>
          </div>
        </ng-container>

        <!-- NUMBER STEPPER -->
        <ng-container *ngSwitchCase="'number-stepper'">
          <div class="examples-group">
            <h3 class="examples-group__title">Default</h3>
            <div class="examples-col">
              <fvdr-number-stepper label="Quantity" [min]="0" [max]="10" [(ngModel)]="demoStepperVal"></fvdr-number-stepper>
              <fvdr-number-stepper label="Disabled" [min]="0" [max]="10" [disabled]="true" [(ngModel)]="demoStepperVal"></fvdr-number-stepper>
            </div>
          </div>
        </ng-container>

        <!-- RANGE -->
        <ng-container *ngSwitchCase="'range'">
          <div class="examples-group">
            <h3 class="examples-group__title">Default</h3>
            <div class="examples-col">
              <fvdr-range label="Opacity" [showValue]="true" [(ngModel)]="demoRangeVal"></fvdr-range>
              <fvdr-range label="No value label" [(ngModel)]="demoRangeVal"></fvdr-range>
              <fvdr-range label="Disabled" [disabled]="true" [(ngModel)]="demoRangeVal"></fvdr-range>
            </div>
          </div>
        </ng-container>

        <!-- PROGRESS -->
        <ng-container *ngSwitchCase="'progress'">
          <div class="examples-group">
            <h3 class="examples-group__title">Variants</h3>
            <div class="examples-col">
              <fvdr-progress label="Default"  [value]="65"  variant="default"  [showValue]="true"></fvdr-progress>
              <fvdr-progress label="Success"  [value]="100" variant="success"  [showValue]="true"></fvdr-progress>
              <fvdr-progress label="Warning"  [value]="45"  variant="warning"  [showValue]="true"></fvdr-progress>
              <fvdr-progress label="Error"    [value]="20"  variant="error"    [showValue]="true"></fvdr-progress>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Without label</h3>
            <fvdr-progress [value]="72" variant="default"></fvdr-progress>
          </div>
        </ng-container>

        <!-- GHOST BTN -->
        <ng-container *ngSwitchCase="'ghost-btn'">
          <div class="examples-group">
            <h3 class="examples-group__title">DS icons ([icon] + [tooltip]) — table and card-header chrome</h3>
            <div class="examples-row" style="gap:24px; align-items:center; flex-wrap:wrap">
              <div class="example-labeled">
                <fvdr-ghost-btn size="small" icon="table-view" tooltip="Customize columns"></fvdr-ghost-btn>
                <span>Customize columns</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="small" icon="chart-bar" tooltip="Bar chart" [selected]="true"></fvdr-ghost-btn>
                <span>Toggle — on</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="small" icon="chart-line" tooltip="Line chart"></fvdr-ghost-btn>
                <span>Toggle — off</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="small" icon="close" tooltip="Close"></fvdr-ghost-btn>
                <span>Close</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="big" icon="new-session" tooltip="New chat"></fvdr-ghost-btn>
                <span>Big</span>
              </div>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Icon only</h3>
            <div class="examples-row" style="gap:24px; align-items:center; flex-wrap:wrap">
              <div class="example-labeled">
                <fvdr-ghost-btn size="big"></fvdr-ghost-btn>
                <span>Big / Default</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="big" [selected]="true"></fvdr-ghost-btn>
                <span>Big / Selected</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="small"></fvdr-ghost-btn>
                <span>Small / Default</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="small" [selected]="true"></fvdr-ghost-btn>
                <span>Small / Selected</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="big" [disabled]="true"></fvdr-ghost-btn>
                <span>Disabled</span>
              </div>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With label — Big (40px)</h3>
            <div class="examples-row" style="gap:24px; align-items:center; flex-wrap:wrap">
              <div class="example-labeled">
                <fvdr-ghost-btn size="big" label="Invite viewers"></fvdr-ghost-btn>
                <span>Default</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="big" label="Invite viewers" shortcut="Shift"></fvdr-ghost-btn>
                <span>With shortcut</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="big" label="Invite viewers" shortcut="Shift" [selected]="true"></fvdr-ghost-btn>
                <span>Selected</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="big" label="Invite viewers" [disabled]="true"></fvdr-ghost-btn>
                <span>Disabled</span>
              </div>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With label — Small (32px)</h3>
            <div class="examples-row" style="gap:24px; align-items:center; flex-wrap:wrap">
              <div class="example-labeled">
                <fvdr-ghost-btn size="small" label="Invite viewers"></fvdr-ghost-btn>
                <span>Default</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="small" label="Invite viewers" shortcut="Shift"></fvdr-ghost-btn>
                <span>With shortcut</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="small" label="Invite viewers" shortcut="Shift" [selected]="true"></fvdr-ghost-btn>
                <span>Selected</span>
              </div>
              <div class="example-labeled">
                <fvdr-ghost-btn size="small" label="Invite viewers" [disabled]="true"></fvdr-ghost-btn>
                <span>Disabled</span>
              </div>
            </div>
          </div>
        </ng-container>

        <!-- FLOATING PANEL -->
        <ng-container *ngSwitchCase="'floating-panel'">
          <div class="examples-group">
            <h3 class="examples-group__title">Vertical</h3>
            <div class="examples-row" style="gap:32px; align-items:flex-start; flex-wrap:wrap">
              <div class="example-labeled">
                <fvdr-floating-panel
                  [items]="demoFloatingPanelItems"
                  orientation="vertical"
                  size="big"
                  (itemClicked)="onFpItemClick($event)">
                </fvdr-floating-panel>
                <span>Big (8px padding, 4px gap)</span>
              </div>
              <div class="example-labeled">
                <fvdr-floating-panel
                  [items]="demoFloatingPanelItems"
                  orientation="vertical"
                  size="small"
                  (itemClicked)="onFpItemClick($event)">
                </fvdr-floating-panel>
                <span>Small (4px padding, no gap)</span>
              </div>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Horizontal</h3>
            <div class="examples-row" style="gap:32px; align-items:flex-start; flex-wrap:wrap">
              <div class="example-labeled">
                <fvdr-floating-panel
                  [items]="demoFloatingPanelItems"
                  orientation="horizontal"
                  size="big"
                  (itemClicked)="onFpItemClick($event)">
                </fvdr-floating-panel>
                <span>Big (8px padding, 4px gap)</span>
              </div>
              <div class="example-labeled">
                <fvdr-floating-panel
                  [items]="demoFloatingPanelItems"
                  orientation="horizontal"
                  size="small"
                  (itemClicked)="onFpItemClick($event)">
                </fvdr-floating-panel>
                <span>Small (4px padding, no gap)</span>
              </div>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Interactive — клікни на кнопку (toggle selected)</h3>
            <div class="examples-row" style="gap:32px; align-items:flex-start">
              <fvdr-floating-panel
                [items]="demoFloatingPanelItems"
                orientation="vertical"
                size="big"
                (itemClicked)="onFpItemClick($event)">
              </fvdr-floating-panel>
              <fvdr-floating-panel
                [items]="demoFloatingPanelItems"
                orientation="horizontal"
                size="big"
                (itemClicked)="onFpItemClick($event)">
              </fvdr-floating-panel>
            </div>
          </div>
        </ng-container>

        <!-- ═══ ASK IDEON ═══ -->
        <ng-container *ngSwitchCase="'ask-ideon'">

          <div class="example-block">
            <p class="example-label">Default</p>
            <div class="example-row">
              <fvdr-ask-ideon (clicked)="onAskIdeon()"></fvdr-ask-ideon>
            </div>
          </div>

          <div class="example-block">
            <p class="example-label">Custom label</p>
            <div class="example-row">
              <fvdr-ask-ideon label="Ask Ideon about this file" (clicked)="onAskIdeon()"></fvdr-ask-ideon>
            </div>
          </div>

          <div class="example-block">
            <p class="example-label">Disabled</p>
            <div class="example-row">
              <fvdr-ask-ideon [disabled]="true"></fvdr-ask-ideon>
            </div>
          </div>

          <div class="example-block">
            <p class="example-label">In an app header</p>
            <div class="example-row" style="display:block">
              <fvdr-header [breadcrumbs]="demoHeaderBreadcrumbs" [actions]="demoHeaderActions" userName="DT">
                <fvdr-ask-ideon header-actions (clicked)="onAskIdeon()"></fvdr-ask-ideon>
              </fvdr-header>
            </div>
          </div>
        </ng-container>

        <!-- ═══ AI ORB ═══ -->
        <ng-container *ngSwitchCase="'ai-orb'">
          <div class="example-block">
            <p class="example-label">variant="hero" — chat empty state (Figma 622:72586)</p>
            <div class="example-row" style="padding:56px 0; justify-content:center"><fvdr-ai-orb variant="hero"></fvdr-ai-orb></div>
          </div>
          <div class="example-block">
            <p class="example-label">Inline — thinking, live step, suggestion</p>
            <div class="example-row" style="flex-wrap:wrap; gap:24px">
              <fvdr-ai-orb [thinking]="true" label="Thinking..."></fvdr-ai-orb>
              <fvdr-ai-orb [thinking]="true" label="Selected folders..."></fvdr-ai-orb>
              <fvdr-ai-orb label="Draft the request list for the seller?"></fvdr-ai-orb>
              <fvdr-ai-orb [size]="16" [showLabel]="false"></fvdr-ai-orb>
            </div>
          </div>
        </ng-container>

        <!-- ═══ STATUS CHIP ═══ -->
        <ng-container *ngSwitchCase="'status-chip'">
          <div class="example-block">
            <p class="example-label">All states</p>
            <div class="example-row" style="flex-wrap:wrap; gap:16px; align-items:center">
              <fvdr-status-chip status="none"></fvdr-status-chip>
              <fvdr-status-chip status="detecting"></fvdr-status-chip>
              <fvdr-status-chip status="draft"></fvdr-status-chip>
              <fvdr-status-chip status="ready"></fvdr-status-chip>
              <fvdr-status-chip status="reviewed"></fvdr-status-chip>
              <fvdr-status-chip status="applied"></fvdr-status-chip>
            </div>
          </div>
          <div class="example-block">
            <p class="example-label">Changeable — [menu]="true" (arrow + dropdown)</p>
            <div class="example-row" style="flex-wrap:wrap; gap:16px; align-items:flex-start; min-height:140px">
              <fvdr-status-chip [status]="statusChipValue" [menu]="true" (picked)="statusChipValue = $event"></fvdr-status-chip>
              <fvdr-status-chip status="draft" [menu]="true"></fvdr-status-chip>
              <fvdr-status-chip status="ready" [menu]="true"></fvdr-status-chip>
              <fvdr-status-chip status="reviewed" [menu]="true"></fvdr-status-chip>
            </div>
          </div>
          <div class="example-block">
            <p class="example-label">With label override + counter</p>
            <div class="example-row" style="flex-wrap:wrap; gap:16px; align-items:center">
              <fvdr-status-chip status="draft" label="Draft marks" [counter]="10" [menu]="true"></fvdr-status-chip>
              <fvdr-status-chip status="ready" [counter]="10" [menu]="true"></fvdr-status-chip>
              <fvdr-status-chip status="reviewed" label="Reviewed marks" [counter]="10" [menu]="true"></fvdr-status-chip>
              <fvdr-status-chip status="applied" label="Applied" [counter]="4"></fvdr-status-chip>
            </div>
          </div>
        </ng-container>

        <!-- ═══ FILTER BUTTON ═══ -->
        <ng-container *ngSwitchCase="'filter-btn'">

          <!-- DS icon + clearable -->
          <div class="example-block">
            <p class="example-label">DS icon ([icon]) + clearable — an applied filter</p>
            <div class="example-row" style="flex-wrap:wrap; gap:16px">
              <fvdr-filter-btn size="S" icon="calendar" label="Aug 14, 2026 – Aug 20, 2026" [clearable]="true"></fvdr-filter-btn>
              <fvdr-filter-btn size="S" icon="filter" label="Clear all"></fvdr-filter-btn>
              <fvdr-filter-btn size="M" icon="calendar" label="Period" [clearable]="true" [selected]="true"></fvdr-filter-btn>
            </div>
          </div>

          <!-- All 12 colors — default state -->
          <div class="example-block">
            <p class="example-label">Colors — Default state (M)</p>
            <div class="example-row" style="flex-wrap:wrap; gap:16px">
              <fvdr-filter-btn *ngFor="let c of filterBtnColors" [color]="c" [label]="c | titlecase"></fvdr-filter-btn>
            </div>
          </div>

          <!-- All 12 colors — selected state -->
          <div class="example-block">
            <p class="example-label">Colors — Selected state (M)</p>
            <div class="example-row" style="flex-wrap:wrap; gap:16px">
              <fvdr-filter-btn *ngFor="let c of filterBtnColors" [color]="c" [label]="c | titlecase" [selected]="true"></fvdr-filter-btn>
            </div>
          </div>

          <!-- S size -->
          <div class="example-block">
            <p class="example-label">Size S — Default + Selected</p>
            <div class="example-row" style="flex-wrap:wrap; gap:16px">
              <fvdr-filter-btn size="S" label="Filter" color="default"></fvdr-filter-btn>
              <fvdr-filter-btn size="S" label="Selected" color="default" [selected]="true"></fvdr-filter-btn>
              <fvdr-filter-btn size="S" label="Blue" color="blue" [selected]="true"></fvdr-filter-btn>
              <fvdr-filter-btn size="S" label="Danger" color="danger" [selected]="true"></fvdr-filter-btn>
            </div>
          </div>

          <!-- Optional parts -->
          <div class="example-block">
            <p class="example-label">With counter · status dot · arrow</p>
            <div class="example-row" style="flex-wrap:wrap; gap:16px">
              <fvdr-filter-btn label="Email" color="blue" [selected]="true" [showCounter]="true" counter="12"></fvdr-filter-btn>
              <fvdr-filter-btn label="Danger" color="danger" [selected]="true" [showStatus]="true" [showCounter]="true" counter="3"></fvdr-filter-btn>
              <fvdr-filter-btn label="Category" color="yellow" [showArrow]="true"></fvdr-filter-btn>
              <fvdr-filter-btn label="All filters" [showArrow]="true" [showCounter]="true" counter="5"></fvdr-filter-btn>
            </div>
          </div>

          <!-- Disabled -->
          <div class="example-block">
            <p class="example-label">Disabled</p>
            <div class="example-row" style="gap:16px">
              <fvdr-filter-btn label="Disabled" [disabled]="true"></fvdr-filter-btn>
              <fvdr-filter-btn label="Disabled" color="blue" [selected]="true" [disabled]="true"></fvdr-filter-btn>
              <fvdr-filter-btn size="S" label="Disabled S" [disabled]="true"></fvdr-filter-btn>
            </div>
          </div>

        </ng-container>

        <!-- ══ REDACTION MARK CARD ══ -->
        <ng-container *ngSwitchCase="'redaction-mark-card'">

          <!-- Single cards — all types, draft -->
          <div class="example-block">
            <p class="example-label">Single card — all types, draft</p>
            <div style="display:flex; flex-direction:column; gap:4px; max-width:320px">
              <fvdr-redaction-mark-card type="personal-name" title="Andrew State"       pageLabel="Page 1" status="draft"   groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="address"       title="123 Main St"        pageLabel="Page 2" status="draft"   groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="date-time"     title="12 Jan 2024"        pageLabel="Page 1" status="draft"   groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="email"         title="user@example.com"   pageLabel="Page 3" status="draft"   groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="phone"         title="+380 50 123 4567"   pageLabel="Page 1" status="draft"   groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="iban"          title="UA21 3996 2200"     pageLabel="Page 4" status="draft"   groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="ssn"          title="123-45-6789"         pageLabel="Page 2" status="draft"   groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="passport"      title="AB 123456"          pageLabel="Page 5" status="draft"   groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="text-mark"     title="confidential"       pageLabel="Page 1" status="draft"   groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="redacted-area"                            pageLabel="Page 3" status="draft"   groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
            </div>
          </div>

          <!-- Applied status -->
          <div class="example-block">
            <p class="example-label">Single card — applied status</p>
            <div style="display:flex; flex-direction:column; gap:4px; max-width:320px">
              <fvdr-redaction-mark-card type="personal-name" title="Andrew State"     pageLabel="Page 1" status="applied" groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="email"         title="user@example.com" pageLabel="Page 3" status="applied" groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="phone"         title="+380 50 123 4567" pageLabel="Page 1" status="applied" groupedBy="category" style="display:block"></fvdr-redaction-mark-card>
            </div>
          </div>

          <!-- Selected states -->
          <div class="example-block">
            <p class="example-label">Selected states — marked vs applied</p>
            <div style="display:flex; flex-direction:column; gap:4px; max-width:320px">
              <fvdr-redaction-mark-card type="personal-name" title="Andrew State"     pageLabel="Page 1" status="draft"   groupedBy="category" [selected]="true" style="display:block"></fvdr-redaction-mark-card>
              <fvdr-redaction-mark-card type="email"         title="user@example.com" pageLabel="Page 3" status="applied" groupedBy="category" [selected]="true" style="display:block"></fvdr-redaction-mark-card>
            </div>
          </div>

          <!-- Group card — draft + applied -->
          <div class="example-block">
            <p class="example-label">Group card — draft (expanded)</p>
            <div style="max-width:320px">
              <fvdr-redaction-mark-card
                type="email" title="Email"
                [pages]="demoRmcPagesDraft"
                [expanded]="true"
                style="display:block">
              </fvdr-redaction-mark-card>
            </div>
          </div>

          <div class="example-block">
            <p class="example-label">Group card — applied (collapsed)</p>
            <div style="max-width:320px">
              <fvdr-redaction-mark-card
                type="personal-name" title="Personal name"
                [pages]="demoRmcPagesApplied"
                [expanded]="false"
                style="display:block">
              </fvdr-redaction-mark-card>
            </div>
          </div>

        </ng-container>

        <!-- AI COMPOSER -->
        <ng-container *ngSwitchCase="'ai-composer'">
          <div class="examples-group">
            <h3 class="examples-group__title">Default</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-composer style="max-width:640px;width:100%" (submitted)="onAiPrompt($event)"></fvdr-ai-composer>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Busy — a response is streaming</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-composer style="max-width:640px;width:100%" [busy]="true" [value]="'Summarize the FY23 financials'"></fvdr-ai-composer>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Minimal — no add-context, no voice</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-composer
                style="max-width:640px;width:100%"
                placeholder="Ask about this document…"
                [showAddContext]="false"
                [showVoice]="false"
                (submitted)="onAiPrompt($event)"
              ></fvdr-ai-composer>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Disabled — AI unavailable</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-composer
                style="max-width:640px;width:100%"
                [disabled]="true"
                placeholder="AI assistant is disabled for this data room"
              ></fvdr-ai-composer>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Inline layout — one-row follow-up embedded in a page</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-composer
                style="max-width:640px;width:100%"
                layout="inline"
                placeholder="Write a message..."
                [showAddContext]="false"
                (submitted)="onAiPrompt($event)"
              ></fvdr-ai-composer>
            </div>
          </div>
        </ng-container>

        <!-- AI STEPS -->
        <ng-container *ngSwitchCase="'ai-steps'">
          <div class="examples-group">
            <h3 class="examples-group__title">Streaming</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-steps [steps]="aiDemoSteps" [streaming]="true"></fvdr-ai-steps>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Collapsed — click to audit the trail</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-steps
                [steps]="aiDemoSteps"
                [thoughtMs]="4200"
                [expanded]="aiStepsExpanded"
                (toggled)="aiStepsExpanded = !aiStepsExpanded"
              ></fvdr-ai-steps>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Cancelled</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-steps [steps]="aiDemoSteps" [cancelled]="true" [thoughtMs]="1800"></fvdr-ai-steps>
            </div>
          </div>
        </ng-container>

        <!-- AI BUBBLE -->
        <ng-container *ngSwitchCase="'ai-bubble'">
          <div class="examples-group">
            <h3 class="examples-group__title">A turn pair</h3>
            <div class="examples-row examples-row--stack examples-row--chat" style="max-width:640px">
              <fvdr-ai-bubble role="user" text="Which contracts are still missing signatures?"></fvdr-ai-bubble>
              <fvdr-ai-bubble role="assistant">
                <p style="margin:0">Three contracts in /Legal are unsigned. The oldest has been outstanding since March.</p>
              </fvdr-ai-bubble>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Multi-line user prompt</h3>
            <div class="examples-row examples-row--stack examples-row--chat" style="max-width:640px">
              <fvdr-ai-bubble
                role="user"
                text="Summarize the FY23 financials.&#10;Focus on revenue and any going-concern language."
              ></fvdr-ai-bubble>
            </div>
          </div>
        </ng-container>

        <!-- AI CITATION -->
        <ng-container *ngSwitchCase="'ai-citation'">
          <div class="examples-group">
            <h3 class="examples-group__title">Inline — with a page reference</h3>
            <div class="examples-row">
              <fvdr-ai-citation label="Master Services Agreement.pdf" [page]="12" fileType="pdf"></fvdr-ai-citation>
              <fvdr-ai-citation label="FY23 Audit.xlsx" fileType="xls"></fvdr-ai-citation>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Numbered — matching a source list</h3>
            <div class="examples-row">
              <fvdr-ai-citation [index]="1" label="Share Purchase Agreement.pdf" [page]="4" fileType="pdf"></fvdr-ai-citation>
              <fvdr-ai-citation [index]="2" label="Board Minutes 2023-11.doc" fileType="doc"></fvdr-ai-citation>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Pill — a row of sources under a paragraph</h3>
            <div class="examples-row">
              <fvdr-ai-citation variant="pill" label="Cap Table.xlsx" fileType="xls"></fvdr-ai-citation>
              <fvdr-ai-citation variant="pill" label="Employment Agreements" fileType="folder"></fvdr-ai-citation>
              <fvdr-ai-citation variant="pill" label="NDA — Acme.pdf" [page]="2" fileType="pdf"></fvdr-ai-citation>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Chip — mid-sentence in an AI Overview</h3>
            <div class="examples-row examples-row--chat">
              <p class="example-prose">
                The NDA with Acme is in
                <fvdr-ai-citation variant="chip" label="5.1 NDA — Acme.pdf" fileType="pdf" (opened)="onAiPrompt('Open 5.1 NDA — Acme.pdf')"></fvdr-ai-citation>
                and was countersigned in
                <fvdr-ai-citation variant="chip" label="Board Minutes 2023-11.doc" fileType="doc" [page]="3"></fvdr-ai-citation>.
              </p>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Keyword highlight — highlight="nda"</h3>
            <div class="examples-row">
              <fvdr-ai-citation variant="chip" label="5.1 NDA — Acme.pdf" fileType="pdf" highlight="nda"></fvdr-ai-citation>
              <fvdr-ai-citation variant="pill" label="Mutual NDA (Standalone).pdf" fileType="pdf" highlight="nda"></fvdr-ai-citation>
              <fvdr-ai-citation label="Addendum to the NDA.doc" fileType="doc" highlight="nda"></fvdr-ai-citation>
            </div>
          </div>
        </ng-container>

        <!-- AI OVERVIEW -->
        <ng-container *ngSwitchCase="'ai-overview'">
          <div class="examples-group">
            <h3 class="examples-group__title">V1 — collapsible, above the results table</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-overview
                [(collapsed)]="aiOverviewCollapsed"
                [rating]="aiOverviewRating"
                [followUps]="['Who signed it?', 'When does it expire?', 'Are there other NDAs?']"
                (rated)="aiOverviewRating = $event"
                (followUpChosen)="onAiPrompt($event)"
                (openInAssistant)="onAiPrompt('Continue in AI Assistant')"
              >
                The NDA with Acme is in
                <fvdr-ai-citation variant="chip" label="5.1 NDA — Acme.pdf" fileType="pdf"></fvdr-ai-citation>
                and expires on 12 March 2025. It was countersigned by the CFO, see
                <fvdr-ai-citation variant="chip" label="Board Minutes 2023-11.doc" fileType="doc" [page]="3"></fvdr-ai-citation>.
              </fvdr-ai-overview>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Loading</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-overview [loading]="true"></fvdr-ai-overview>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">V2 — dismiss header, inline follow-up composer</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-overview
                headerMode="dismiss"
                [showComposer]="true"
                [(composerValue)]="aiOverviewFollowUp"
                [followUps]="['Summarise the termination clause']"
                (promptSubmitted)="onAiPrompt($event)"
                (followUpChosen)="onAiPrompt($event)"
                (dismissed)="onAiPrompt('Close AI Overview')"
                (openInAssistant)="onAiPrompt('Open in AI Assistant')"
              >
                Three contracts in <b>4 ACME Inc.</b> are still unsigned — the oldest,
                <fvdr-ai-citation variant="chip" label="4.1 Master Services Agreement.pdf" fileType="pdf" [page]="12"></fvdr-ai-citation>,
                has been outstanding since March.
              </fvdr-ai-overview>
            </div>
          </div>
        </ng-container>

        <!-- AI STAT LIST -->
        <ng-container *ngSwitchCase="'ai-stat-list'">
          <div class="examples-group">
            <h3 class="examples-group__title">Default</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-stat-list
                title="Sign-ins this week"
                [meta]="['Project Nova', 'Last 7 days']"
                [stats]="[{ label: 'Total sign-ins', value: '63' }, { label: 'Unique users', value: '21' }]"
                footnote="Calculated from activity log · Updated 2 min ago"
              ></fvdr-ai-stat-list>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With notes — bold value + plain continuation</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-stat-list
                title="Activity this week"
                [meta]="['Project Nova', 'Last 7 days']"
                [stats]="demoAiStats"
                footnote="Calculated from activity log · Updated 2 min ago"
              ></fvdr-ai-stat-list>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Bare — no header (inside a running answer)</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-stat-list
                [stats]="[{ label: 'Open Q&A questions', value: '12', note: '4 overdue' }, { label: 'Avg. response time', value: '1.8 d' }]"
                footnote="From Q&A module · Updated just now"
              ></fvdr-ai-stat-list>
            </div>
          </div>
        </ng-container>

        <!-- AI BAR LIST -->
        <ng-container *ngSwitchCase="'ai-bar-list'">
          <div class="examples-group">
            <h3 class="examples-group__title">Default</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-bar-list
                title="Most viewed folders"
                [meta]="['Project Nova', 'Last 30 days']"
                chartTitle="Views by folder"
                [items]="[
                  { label: 'Financials', value: 412, display: '412 views' },
                  { label: 'Legal', value: 298, display: '298 views' },
                  { label: 'HR', value: 156, display: '156 views' },
                  { label: 'IP', value: 97, display: '97 views' }
                ]"
                footnote="Calculated from activity log · Updated 2 min ago"
              ></fvdr-ai-bar-list>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Low entry — under 10 % of the leader turns grey</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-bar-list
                title="Buyer engagement, this week"
                [meta]="['Project Nova', 'Last 7 days']"
                chartTitle="Time spent by bidder group"
                [items]="demoAiBars"
                footnote="Calculated from activity log · Updated 2 min ago"
              ></fvdr-ai-bar-list>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Custom threshold — lowShare = 0.5</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-bar-list
                chartTitle="Time spent by bidder group"
                [items]="demoAiBars"
                [lowShare]="0.5"
              ></fvdr-ai-bar-list>
            </div>
          </div>
        </ng-container>

        <!-- AI PEOPLE TABLE -->
        <ng-container *ngSwitchCase="'ai-people-table'">
          <div class="examples-group">
            <h3 class="examples-group__title">Default — rows fit, no scroll</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-people-table
                title="Who signed in today"
                [meta]="['Project Nova', 'Today']"
                [rows]="demoAiPeople.slice(0, 3)"
                noun="sign-ins"
                whenLabel="Signed in"
                (reportRequested)="onAiPrompt('View activity log')"
                (shared)="onAiPrompt('Share')"
                (exported)="onAiPrompt('Export list')"
              ></fvdr-ai-people-table>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Long list — scrolls under the sticky header, slice of a larger report</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-people-table
                title="Who downloaded the SPA"
                [meta]="['Project Nova', 'Last 7 days']"
                [rows]="demoAiPeople"
                [total]="23"
                noun="downloads"
                whenLabel="Downloaded"
                (reportRequested)="onAiPrompt('View activity log')"
                (shared)="onAiPrompt('Share')"
                (exported)="onAiPrompt('Export list')"
              ></fvdr-ai-people-table>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">No report link — reportLinkLabel=""</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-people-table
                [rows]="demoAiPeople.slice(0, 2)"
                noun="viewers"
                whenLabel="Last viewed"
                reportLinkLabel=""
              ></fvdr-ai-people-table>
            </div>
          </div>
        </ng-container>

        <!-- AI ACTIONS -->
        <ng-container *ngSwitchCase="'ai-actions'">
          <div class="examples-group">
            <h3 class="examples-group__title">Full row — copy confirms itself, thumbs toggle</h3>
            <div class="examples-row">
              <fvdr-ai-actions [rating]="aiRating" (rated)="aiRating = $event"></fvdr-ai-actions>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Copy only, plus a projected action</h3>
            <div class="examples-row">
              <fvdr-ai-actions [showRegenerate]="false" [showRating]="false">
                <fvdr-btn variant="link" size="s" label="Export report"></fvdr-btn>
              </fvdr-ai-actions>
            </div>
          </div>
        </ng-container>


        <!-- AI CONVERSATION -->
        <ng-container *ngSwitchCase="'ai-conversation'">
          <div class="examples-group">
            <h3 class="examples-group__title">Approved chat (Figma V1.1 · 2741:151412) — history · header · answer · prompt with scope</h3>
            <div class="ai-frame ai-app">
              <fvdr-ai-thread-list *ngIf="aiAppHistory" class="ai-app__rail" [threads]="aiAppThreads" [activeId]="aiAppActive"
                (opened)="aiAppActive = $event.id" (collapsed)="aiAppHistory = false" (newChat)="onAiPrompt('New chat')"></fvdr-ai-thread-list>
              <div class="ai-app__main">
                <fvdr-ai-chat-header title="What was our revenue growth in FY2025?" [showHistoryToggle]="!aiAppHistory" [showSources]="true"
                  (historyToggled)="aiAppHistory = true" (sourcesClicked)="onAiPrompt('Sources')"></fvdr-ai-chat-header>
                <fvdr-ai-conversation class="ai-app__conv" [messages]="aiAppMessages" [answerTemplate]="aiAppAnswer"
                  scopeLabel="Entire project" (scopeClicked)="onAiPrompt('Scope picker')"
                  (promptSubmitted)="onAiPrompt($event)"></fvdr-ai-conversation>
                <ng-template #aiAppAnswer let-m>
                  <p class="ai-app__answer">FY2025 revenue was <b>$448M</b>, up 12% from $400M in FY2024<fvdr-ai-citation variant="number" [index]="1" label="1.1 Audited financial statements FY2025.pdf" [page]="14"></fvdr-ai-citation><fvdr-ai-citation variant="number" [index]="2" label="1.3 Revenue by channel FY2025.xlsx"></fvdr-ai-citation>. Growth came mainly from direct-to-consumer sales (+21%) and price increases in Europe (+4%). Wholesale was flat.</p>
                </ng-template>
              </div>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Active transcript — steps, answer, sources, permission note, actions</h3>
            <div class="ai-frame ai-frame--tall">
              <fvdr-ai-conversation
                [messages]="aiTranscript"
                [suggestions]="['Draft a chase email', 'Show the signature history']"
                (docOpened)="onAiDoc($event)"
                (promptSubmitted)="onAiPrompt($event)"
              ></fvdr-ai-conversation>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Empty — the composer takes the middle</h3>
            <div class="ai-frame">
              <fvdr-ai-conversation
                [messages]="[]"
                [suggestions]="['Summarize this data room', 'Show all documents missing signatures']"
                (promptSubmitted)="onAiPrompt($event)"
              ></fvdr-ai-conversation>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Compact — sidebar and floating shells</h3>
            <div class="ai-frame ai-frame--narrow">
              <fvdr-ai-conversation
                [messages]="aiTranscript"
                [compact]="true"
                (docOpened)="onAiDoc($event)"
                (promptSubmitted)="onAiPrompt($event)"
              ></fvdr-ai-conversation>
            </div>
          </div>
        </ng-container>

        <!-- AI EMPTY STATE -->
        <ng-container *ngSwitchCase="'ai-empty-state'">
          <div class="examples-group">
            <h3 class="examples-group__title">Room scope</h3>
            <div class="ai-frame">
              <fvdr-ai-empty-state
                [suggestions]="['Summarize the documents in this data room', 'Show all documents missing signatures', 'Generate a due diligence report draft']"
                (promptSubmitted)="onAiPrompt($event)"
              ></fvdr-ai-empty-state>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Folder scope, compact — starters follow the scope</h3>
            <div class="ai-frame ai-frame--narrow">
              <fvdr-ai-empty-state
                greeting="Ask about 4 ACME Inc."
                subtitle="6 documents in this folder"
                [compact]="true"
                [suggestions]="['Summarize this folder', 'Which documents are unsigned?', 'List every party mentioned']"
                (promptSubmitted)="onAiPrompt($event)"
              ></fvdr-ai-empty-state>
            </div>
          </div>
        </ng-container>

        <!-- AI SUGGESTIONS -->
        <ng-container *ngSwitchCase="'ai-suggestions'">
          <div class="examples-group">
            <h3 class="examples-group__title">Select — pick several (Chat 1.1 · What next, multiple selection)</h3>
            <div class="examples-row examples-row--chat">
              <fvdr-ai-suggestions layout="select" title="What contract do you mean?"
                [items]="['Master Services Agreement — ACME Inc.', 'Supply agreement 2024 — Globex', 'NDA — Initech']"
                (submitted)="onAiPrompt($event.join(' + '))" (dismissed)="onAiPrompt('Dismissed')"></fvdr-ai-suggestions>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Wrap — default</h3>
            <div class="examples-row examples-row--chat">
              <fvdr-ai-suggestions
                [items]="['Summarize this folder', 'Show unsigned documents', 'Generate a DD report draft', 'List every counterparty']"
                (chosen)="onAiPrompt($event)"
              ></fvdr-ai-suggestions>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Stack — narrow shells</h3>
            <div class="examples-row examples-row--chat" style="max-width:320px">
              <fvdr-ai-suggestions
                layout="stack"
                [items]="['Summarize this folder', 'Show unsigned documents', 'Generate a DD report draft']"
                (chosen)="onAiPrompt($event)"
              ></fvdr-ai-suggestions>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Capped at 2 — anything past max is dropped</h3>
            <div class="examples-row examples-row--chat">
              <fvdr-ai-suggestions
                [max]="2"
                [items]="['Summarize this folder', 'Show unsigned documents', 'This one never renders', 'Nor this one']"
                (chosen)="onAiPrompt($event)"
              ></fvdr-ai-suggestions>
            </div>
          </div>
        </ng-container>

        <!-- AI MARKDOWN -->
        <ng-container *ngSwitchCase="'ai-markdown'">
          <div class="examples-group">
            <h3 class="examples-group__title">Full answer — headings, list, table, quote, inline code</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-markdown [source]="aiMarkdownSample"></fvdr-ai-markdown>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Streaming — caret after the last block, partial markup tolerated</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-markdown
                [streaming]="true"
                source="Three contracts in **/Legal** are unsigned.&#10;&#10;## What is missing&#10;&#10;1. Master Services Agreement&#10;2. Board resol"
              ></fvdr-ai-markdown>
            </div>
          </div>
        </ng-container>

        <!-- AI TOOL CALL -->
        <ng-container *ngSwitchCase="'ai-tool-call'">
          <div class="examples-group">
            <h3 class="examples-group__title">Running · done · error</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-tool-call icon="search" title="Searching documents" target="4 ACME Inc." status="running"></fvdr-ai-tool-call>
              <fvdr-ai-tool-call icon="search" title="Searched documents" target="whole data room" status="done" [resultCount]="6"></fvdr-ai-tool-call>
              <fvdr-ai-tool-call icon="documents" title="Read document" target="4.1 Master Services Agreement.pdf" status="error"></fvdr-ai-tool-call>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Expandable result</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-tool-call
                icon="documents"
                title="Read document"
                target="5.3 Cooperative bylaws.pdf"
                status="done"
                [expanded]="aiToolExpanded"
                (toggled)="aiToolExpanded = !aiToolExpanded"
              >
                <span>Pages 4–9 · membership, voting rights and the 15% holding cap.</span>
              </fvdr-ai-tool-call>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Needs confirm — every write stops here first</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-tool-call
                icon="add-folder"
                title="Create folder"
                target="6 Post-closing"
                status="needs-confirm"
                confirmLabel="Create"
              ></fvdr-ai-tool-call>
            </div>
          </div>
        </ng-container>

        <!-- AI ATTACHMENT -->
        <ng-container *ngSwitchCase="'ai-attachment'">
          <div class="examples-group">
            <h3 class="examples-group__title">States</h3>
            <div class="examples-row examples-row--chat">
              <fvdr-ai-attachment label="4.1 Master Services Agreement.pdf" fileType="pdf"></fvdr-ai-attachment>
              <fvdr-ai-attachment label="4 ACME Inc." fileType="folder" meta="6 docs"></fvdr-ai-attachment>
              <fvdr-ai-attachment label="FY23 Audit.xlsx" fileType="xls" state="indexing"></fvdr-ai-attachment>
              <fvdr-ai-attachment label="Scan 0042.jpg" fileType="image" state="error"></fvdr-ai-attachment>
              <fvdr-ai-attachment label="Pinned by this screen" fileType="pdf" [removable]="false"></fvdr-ai-attachment>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">In the composer</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <div style="display:flex;flex-wrap:wrap;gap:var(--space-1);margin-bottom:var(--space-2)">
                <fvdr-ai-attachment label="4.1 Master Services Agreement.pdf" fileType="pdf"></fvdr-ai-attachment>
                <fvdr-ai-attachment label="4 ACME Inc." fileType="folder" meta="6 docs"></fvdr-ai-attachment>
              </div>
              <fvdr-ai-composer placeholder="Ask about the attached documents…"></fvdr-ai-composer>
            </div>
          </div>
        </ng-container>

        <!-- AI ERROR -->
        <ng-container *ngSwitchCase="'ai-error'">
          <div class="examples-group">
            <h3 class="examples-group__title">Variants</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-error variant="timeout"></fvdr-ai-error>
              <fvdr-ai-error variant="rate-limit"></fvdr-ai-error>
              <fvdr-ai-error variant="unavailable"></fvdr-ai-error>
              <fvdr-ai-error variant="permission"></fvdr-ai-error>
              <fvdr-ai-error variant="generic"></fvdr-ai-error>
            </div>
          </div>
        </ng-container>

        <!-- AI ANSWER · DOCUMENT LIST -->
        <ng-container *ngSwitchCase="'ai-answer-doc-list'">
          <div class="examples-group">
            <h3 class="examples-group__title">Search result</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-answer-doc-list
                intro="I found 4 documents that mention a signature requirement:"
                [docs]="aiDocs"
                followUp="Open any of them to see who still needs to sign."
                (docOpened)="onAiDoc($event)"
                (folderOpened)="onAiFolder($event)"
              ></fvdr-ai-answer-doc-list>
            </div>
          </div>
        </ng-container>

        <!-- AI ANSWER · TABLE -->
        <ng-container *ngSwitchCase="'ai-answer-table'">
          <div class="examples-group">
            <h3 class="examples-group__title">Default — Name / Index / Size / Folder</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-answer-table
                summary="Here is the full list (4 total):"
                [docs]="aiDocs"
                (docOpened)="onAiDoc($event)"
                (folderOpened)="onAiFolder($event)"
              ></fvdr-ai-answer-table>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Signatures — the compliance sweep</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-answer-table
                summary="3 of 4 documents are still missing signatures:"
                variant="signatures"
                [docs]="aiDocs"
                (docOpened)="onAiDoc($event)"
                (folderOpened)="onAiFolder($event)"
              ></fvdr-ai-answer-table>
            </div>
          </div>
        </ng-container>

        <!-- AI ANSWER · SUMMARY -->
        <ng-container *ngSwitchCase="'ai-answer-summary'">
          <div class="examples-group">
            <h3 class="examples-group__title">Grouped by folder, every point cited</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-answer-summary
                scopeLabel="9 documents in 2 folders"
                overview="The two ACME entities share a services agreement that auto-renews, and both carry outstanding signatures."
                [groups]="aiSummaryGroups"
                followUp="Want this as a one-page brief?"
                (docOpened)="onAiDoc($event)"
                (folderOpened)="onAiFolder($event)"
                (exported)="onAiPrompt('Export summary')"
              ></fvdr-ai-answer-summary>
            </div>
          </div>
        </ng-container>

        <!-- AI ANSWER · REPORT -->
        <ng-container *ngSwitchCase="'ai-answer-report'">
          <div class="examples-group">
            <h3 class="examples-group__title">Draft with a severity legend</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-answer-report
                title="Due diligence report"
                subtitle="Project Nike · generated from 24 documents"
                [sections]="aiReportSections"
                [severityLegend]="true"
                (docOpened)="onAiDoc($event)"
                (exported)="onAiPrompt('Export report')"
                (savedToRoom)="onAiPrompt('Save report to the room')"
              ></fvdr-ai-answer-report>
            </div>
          </div>
        </ng-container>

        <!-- AI SOURCE LIST -->
        <ng-container *ngSwitchCase="'ai-source-list'">
          <div class="examples-group">
            <h3 class="examples-group__title">Collapsed by default — click to audit</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-source-list
                [sources]="aiDocs"
                [expanded]="aiSourcesExpanded"
                (toggled)="aiSourcesExpanded = !aiSourcesExpanded"
                (docOpened)="onAiDoc($event)"
              ></fvdr-ai-source-list>
            </div>
          </div>
        </ng-container>

        <!-- AI PERMISSION NOTE -->
        <ng-container *ngSwitchCase="'ai-permission-note'">
          <div class="examples-group">
            <h3 class="examples-group__title">Counted · uncounted · warning tone</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-permission-note [hiddenCount]="3"></fvdr-ai-permission-note>
              <fvdr-ai-permission-note></fvdr-ai-permission-note>
              <fvdr-ai-permission-note
                tone="warning"
                message="You are viewing as Bidder group B — this answer covers 12 of 40 documents."
              ></fvdr-ai-permission-note>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Under an answer, where it belongs</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-markdown source="Two counterparties have no NDA on file: Northwind Traders and Contoso Ltd."></fvdr-ai-markdown>
              <fvdr-ai-permission-note [hiddenCount]="2"></fvdr-ai-permission-note>
            </div>
          </div>
        </ng-container>

        <!-- AI SCOPE BAR -->
        <ng-container *ngSwitchCase="'ai-scope-bar'">
          <div class="examples-group">
            <h3 class="examples-group__title">Kinds</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-scope-bar kind="room" label="Project Nike" [docCount]="248" (changeRequested)="onAiPrompt('Change scope')"></fvdr-ai-scope-bar>
              <fvdr-ai-scope-bar kind="folder" label="4 ACME Inc." [docCount]="6" (changeRequested)="onAiPrompt('Change scope')"></fvdr-ai-scope-bar>
              <fvdr-ai-scope-bar kind="document" label="4.1 Master Services Agreement.pdf" (changeRequested)="onAiPrompt('Change scope')"></fvdr-ai-scope-bar>
              <fvdr-ai-scope-bar kind="selection" label="3 selected documents" [docCount]="3" (changeRequested)="onAiPrompt('Change scope')"></fvdr-ai-scope-bar>
              <fvdr-ai-scope-bar kind="document" label="Locked to this Q&amp;A thread" [editable]="false"></fvdr-ai-scope-bar>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Above the composer, where the user sees it before typing</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-scope-bar kind="folder" label="4 ACME Inc." [docCount]="6"></fvdr-ai-scope-bar>
              <fvdr-ai-composer placeholder="Ask about this folder…"></fvdr-ai-composer>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Banner — after a scope is applied (Chat 1.1)</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <div>
                <fvdr-ai-scope-bar variant="banner" changeLabel="Edit" label="Answers are limited to 1 folder and 2 files (5 documents)"
                  (changeRequested)="onAiPrompt('Edit scope')" (resetRequested)="onAiPrompt('Reset to all files')"></fvdr-ai-scope-bar>
                <fvdr-ai-composer placeholder="Ask AI assistant"></fvdr-ai-composer>
              </div>
            </div>
          </div>
        </ng-container>

        <!-- AI INLINE PROMPT -->
        <ng-container *ngSwitchCase="'ai-inline-prompt'">
          <div class="examples-group">
            <h3 class="examples-group__title">Idle — in the document viewer</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-inline-prompt
                scopeLabel="4.1 Master Services Agreement.pdf"
                [suggestions]="['Summarize', 'List obligations', 'Find key dates']"
                (promptSubmitted)="onAiPrompt($event)"
                (expandRequested)="onAiPrompt('Continue in assistant')"
              ></fvdr-ai-inline-prompt>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Answered</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-inline-prompt
                scopeLabel="4.1 Master Services Agreement.pdf"
                answer="The agreement runs for **12 months** from 1 April 2024 and auto-renews unless either party cancels 60 days ahead.&#10;&#10;- Termination for convenience: 90 days&#10;- Liability cap: 12 months of fees"
                (expandRequested)="onAiPrompt('Continue in assistant')"
              ></fvdr-ai-inline-prompt>
            </div>
          </div>
        </ng-container>

        <!-- AI PANEL -->
        <ng-container *ngSwitchCase="'ai-panel'">
          <div class="examples-group">
            <h3 class="examples-group__title">Switch modes with the header icons — the thread survives the switch</h3>
            <p class="ai-hint">Floating mode is <code>position: fixed</code>, so it docks to the viewport corner rather than staying inside this frame. That is the real behaviour.</p>
            <div class="ai-frame ai-frame--tall ai-frame--row">
              <div class="ai-frame__content" *ngIf="aiPanelMode !== 'fullscreen'">Data room content sits here. In side-panel mode it reflows instead of being covered.</div>
              <fvdr-ai-panel
                [(mode)]="aiPanelMode"
                title="AI assistant"
                [showHistory]="true"
                (newChat)="onAiPrompt('New chat')"
                (historyToggled)="onAiPrompt('Toggle history')"
              >
                <fvdr-ai-conversation
                  [messages]="aiTranscript"
                  [compact]="aiPanelMode !== 'fullscreen'"
                  (docOpened)="onAiDoc($event)"
                  (promptSubmitted)="onAiPrompt($event)"
                ></fvdr-ai-conversation>
              </fvdr-ai-panel>
            </div>
          </div>
        </ng-container>

        <!-- AI THREAD LIST -->
        <ng-container *ngSwitchCase="'ai-thread-list'">
          <div class="examples-group">
            <h3 class="examples-group__title">Approved rail — Chats · New · Pinned / Recents; hover a row for Pin and “…”</h3>
            <div class="ai-frame" style="width:280px; height:auto">
              <fvdr-ai-thread-list
                [threads]="aiThreads"
                [activeId]="aiThreadActive"
                (opened)="aiThreadActive = $event.id"
                (renamed)="onAiPrompt('Rename: ' + $event.title)"
                (pinned)="onAiPrompt('Pin: ' + $event.title)"
                (deleted)="onAiPrompt('Confirm delete: ' + $event.title)"
              ></fvdr-ai-thread-list>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Empty</h3>
            <div class="ai-frame" style="width:280px; height:auto">
              <fvdr-ai-thread-list [threads]="[]"></fvdr-ai-thread-list>
            </div>
          </div>
        </ng-container>

        <!-- AI FEEDBACK MODAL -->
        <ng-container *ngSwitchCase="'ai-feedback-modal'">
          <div class="examples-group">
            <h3 class="examples-group__title">Opens after a thumbs-down — pick the last reason to see the security path</h3>
            <div class="examples-row examples-row--chat">
              <fvdr-btn variant="secondary" size="m" label="Open feedback modal" (clicked)="aiFeedbackOpen = true"></fvdr-btn>
              <fvdr-ai-feedback-modal
                [visible]="aiFeedbackOpen"
                (submitted)="onAiFeedback($event)"
                (cancelled)="aiFeedbackOpen = false"
              ></fvdr-ai-feedback-modal>
            </div>
          </div>
        </ng-container>

        <!-- AI CONSENT BANNER -->
        <ng-container *ngSwitchCase="'ai-consent-banner'">
          <div class="examples-group">
            <h3 class="examples-group__title">First run</h3>
            <div class="ai-frame">
              <fvdr-ai-consent-banner
                [terms]="{ processing: 'The assistant reads only the documents you already have access to.', retention: 'Your prompts stay in this data room and are not used to train models.', docsUrl: 'https://ideals.com' }"
                (accepted)="onAiPrompt('Accepted')"
                (declined)="onAiPrompt('Declined')"
              ></fvdr-ai-consent-banner>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Turned off for this data room</h3>
            <div class="ai-frame ai-frame--short">
              <fvdr-ai-consent-banner variant="disabled"></fvdr-ai-consent-banner>
            </div>
          </div>
        </ng-container>

        <!-- AI USAGE METER -->
        <ng-container *ngSwitchCase="'ai-usage-meter'">
          <div class="examples-group">
            <h3 class="examples-group__title">OK · warning · spent</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-usage-meter [used]="240" [limit]="1000" (upgradeRequested)="onAiPrompt('Open billing')"></fvdr-ai-usage-meter>
              <fvdr-ai-usage-meter [used]="820" [limit]="1000" (upgradeRequested)="onAiPrompt('Open billing')"></fvdr-ai-usage-meter>
              <fvdr-ai-usage-meter [used]="1000" [limit]="1000" (upgradeRequested)="onAiPrompt('Open billing')"></fvdr-ai-usage-meter>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Compact — the assistant header</h3>
            <div class="examples-row examples-row--chat">
              <fvdr-ai-usage-meter [used]="940" [limit]="1000" [compact]="true" (upgradeRequested)="onAiPrompt('Open billing')"></fvdr-ai-usage-meter>
            </div>
          </div>
        </ng-container>

        <!-- ═══ AI CHAT HEADER ═══ -->
        <ng-container *ngSwitchCase="'ai-chat-header'">
          <div class="examples-group">
            <h3 class="examples-group__title">History rail closed — sidepanel · title ⌄ · sources</h3>
            <div class="ai-frame" style="height:auto">
              <fvdr-ai-chat-header title="What was our revenue growth in FY2025?" [showSources]="true"
                (historyToggled)="onAiPrompt('Open sidebar')" (titleClicked)="onAiPrompt('Chat menu')" (sourcesClicked)="onAiPrompt('Sources')"></fvdr-ai-chat-header>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Rail open — no sidepanel button</h3>
            <div class="ai-frame" style="height:auto">
              <fvdr-ai-chat-header title="Key Financial Highlights" [showHistoryToggle]="false"></fvdr-ai-chat-header>
            </div>
          </div>
        </ng-container>

        <!-- ═══ AI SCOPE PICKER ═══ -->
        <ng-container *ngSwitchCase="'ai-scope-picker'">
          <div class="examples-group">
            <h3 class="examples-group__title">Popover — opens above the composer</h3>
            <div class="examples-row examples-row--chat" style="flex-direction:column; align-items:flex-start; gap:12px">
              <fvdr-ai-scope-picker mode="popover" [open]="true" [nodes]="demoScopeTree" [selected]="demoScopeIds"
                (applied)="onDemoScope($event)" (closed)="onAiPrompt('Closed')"></fvdr-ai-scope-picker>
              <fvdr-ai-scope-bar variant="banner" changeLabel="Edit" [label]="demoScopeLabel"
                (changeRequested)="demoScopeDialog = true" (resetRequested)="onDemoScope({ ids: [], folders: 0, files: 0, documents: 0 })"></fvdr-ai-scope-bar>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Dialog — the full picker</h3>
            <fvdr-btn label="Open the dialog" variant="secondary" size="m" (clicked)="demoScopeDialog = true"></fvdr-btn>
            <fvdr-ai-scope-picker mode="dialog" [open]="demoScopeDialog" projectName="Project Atlas"
              [nodes]="demoScopeTree" [selected]="demoScopeIds"
              (applied)="onDemoScope($event)" (closed)="demoScopeDialog = false"></fvdr-ai-scope-picker>
          </div>
        </ng-container>

        <!-- ═══ AI SOURCES PANEL ═══ -->
        <ng-container *ngSwitchCase="'ai-sources-panel'">
          <div class="examples-group">
            <h3 class="examples-group__title">By file · By question — next to the conversation</h3>
            <div class="drawer-demo" style="height:620px">
              <div class="drawer-demo__list drawer-demo__list--blank" style="padding:24px">
                <fvdr-btn *ngIf="!demoSourcesOpen" label="11 sources" variant="secondary" size="s" iconName="link" (clicked)="demoSourcesOpen = true"></fvdr-btn>
              </div>
              <fvdr-ai-sources-panel *ngIf="demoSourcesOpen" mode="push" [folders]="demoSourceFolders" [questions]="demoSourceQuestions"
                (closed)="demoSourcesOpen = false" (docOpened)="onAiDoc($event)"
                (exportRequested)="onAiPrompt('Export list')" (useAsScope)="onAiPrompt('Use as chat scope')"></fvdr-ai-sources-panel>
            </div>
          </div>
        </ng-container>

        <!-- ═══ AI COVERAGE ═══ -->
        <ng-container *ngSwitchCase="'ai-coverage'">
          <div class="examples-group">
            <h3 class="examples-group__title">Full answer — in scope · narrowed scope</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-coverage state="complete" [used]="2" [inScope]="11" (scopeRequested)="onAiPrompt('View scope')"></fvdr-ai-coverage>
              <fvdr-ai-coverage state="narrowed" scopeLabel="1. Financial and 2 selected files" (scopeRequested)="onAiPrompt('Edit scope')"></fvdr-ai-coverage>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Partial answer · not found</h3>
            <div class="examples-row examples-row--stack examples-row--chat">
              <fvdr-ai-coverage state="partial" [used]="2" [inScope]="11"
                [missing]="['regional breakdown outside Europe', 'FY2026 forecast']"
                (expandScope)="onAiPrompt('Expand scope')" (searchAll)="onAiPrompt('Search all files')"></fvdr-ai-coverage>
              <fvdr-ai-coverage state="not-found"
                hint="Files outside this chat’s scope, for example in “1. Financial”, may contain this data."
                (expandScope)="onAiPrompt('Expand scope')" (searchAll)="onAiPrompt('Search all files')"></fvdr-ai-coverage>
            </div>
          </div>
        </ng-container>

        <!-- ═══ DRAWER ═══ -->
        <ng-container *ngSwitchCase="'drawer'">
          <div class="examples-group">
            <h3 class="examples-group__title">Item header — review requests one by one (push, 440)</h3>
            <div class="drawer-demo">
              <ul class="drawer-demo__list">
                <li *ngFor="let r of demoDrawerItems; let i = index"
                    class="drawer-demo__row" [class.drawer-demo__row--selected]="demoDrawerOpen && i === demoDrawerIndex"
                    (click)="demoDrawerIndex = i; demoDrawerOpen = true">
                  <span class="drawer-demo__ref">{{ r.ref }}</span>
                  <span class="drawer-demo__name">{{ r.name }}</span>
                  <fvdr-badge [label]="r.status" [variant]="r.variant"></fvdr-badge>
                </li>
              </ul>
              <fvdr-drawer *ngIf="demoDrawerOpen" mode="push" header="item"
                [status]="demoDrawerItems[demoDrawerIndex].status" [statusVariant]="demoDrawerItems[demoDrawerIndex].variant"
                [ref]="demoDrawerItems[demoDrawerIndex].ref"
                [index]="demoDrawerIndex" [total]="demoDrawerItems.length"
                (prev)="demoDrawerIndex = demoDrawerIndex - 1" (next)="demoDrawerIndex = demoDrawerIndex + 1"
                (closed)="demoDrawerOpen = false">
                <section class="drawer-demo__section">
                  <h4 class="drawer-demo__h">Request</h4>
                  <p class="drawer-demo__p">{{ demoDrawerItems[demoDrawerIndex].name }}</p>
                </section>
                <section class="drawer-demo__section">
                  <h4 class="drawer-demo__h">Linked documents</h4>
                  <p class="drawer-demo__p drawer-demo__p--muted">Sections are separated by space, not dividers.</p>
                </section>
                <fvdr-btn drawer-footer label="Save" variant="primary" size="m" (clicked)="toastSvc.show({ variant: 'success', message: 'Saved' })"></fvdr-btn>
                <fvdr-btn drawer-footer label="Cancel" variant="secondary" size="m" (clicked)="demoDrawerOpen = false"></fvdr-btn>
                <fvdr-btn drawer-footer-end label="Ask in Q&A" variant="ghost" size="m"></fvdr-btn>
              </fvdr-drawer>
              <div class="drawer-demo__reopen" *ngIf="!demoDrawerOpen">
                <fvdr-btn label="Open drawer" variant="secondary" size="s" (clicked)="demoDrawerOpen = true"></fvdr-btn>
              </div>
            </div>
          </div>

          <div class="examples-group">
            <h3 class="examples-group__title">Title header, read-only — no footer, actions in the header</h3>
            <div class="drawer-demo">
              <div class="drawer-demo__list drawer-demo__list--blank"></div>
              <fvdr-drawer mode="push" title="Bidder 3 – accessed files" [showFooter]="false">
                <fvdr-btn drawer-actions variant="ghost" size="s" iconName="download" [iconOnly]="true" ariaLabel="Export Bidder 3 files"></fvdr-btn>
                <fvdr-btn drawer-actions variant="ghost" size="s" iconName="share" [iconOnly]="true" ariaLabel="Open full view"></fvdr-btn>
                <section class="drawer-demo__section">
                  <h4 class="drawer-demo__h">Summary</h4>
                  <p class="drawer-demo__p">121 of 168 files accessed since project creation</p>
                </section>
              </fvdr-drawer>
            </div>
          </div>
        </ng-container>

        <!-- ═══ EMPTY STATE ═══ -->
        <ng-container *ngSwitchCase="'empty-state'">
          <div class="examples-group">
            <h3 class="examples-group__title">Default — Big</h3>
            <fvdr-empty-state illustration="not-found" title="No matching results"
              description="Try adjusting the filters or using another search query"></fvdr-empty-state>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Buttons — Big</h3>
            <fvdr-empty-state illustration="no-documents" title="You have no documents yet"
              description="Drag and drop files here or start by creating folder structure">
              <fvdr-btn empty-actions label="Import folder structure" variant="secondary" size="m" iconName="folder"></fvdr-btn>
              <fvdr-btn empty-actions label="Upload" variant="primary" size="m" iconName="upload"></fvdr-btn>
            </fvdr-empty-state>
          </div>
          <div class="examples-row examples-row--wrap" style="align-items:flex-start; gap:48px">
            <div class="examples-group">
              <h3 class="examples-group__title">Default — Small</h3>
              <fvdr-empty-state size="small" illustration="no-projects" title="You have no folders yet"
                description="Create new folder to copy files to this project"></fvdr-empty-state>
            </div>
            <div class="examples-group">
              <h3 class="examples-group__title">Small — Title = No</h3>
              <fvdr-empty-state size="small" illustration="no-documents" description="You have no folders yet"></fvdr-empty-state>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Buttons — Small</h3>
            <fvdr-empty-state size="small" illustration="no-recovery-codes" title="No recovery codes"
              description="Generate new codes to ensure you can restore account access">
              <fvdr-btn empty-actions label="Generate new codes" variant="primary" size="m"></fvdr-btn>
              <fvdr-btn empty-actions label="Another action" variant="secondary" size="m" iconName="edit"></fvdr-btn>
            </fvdr-empty-state>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Onboarding</h3>
            <fvdr-empty-state title="No index file uploaded yet"
              description="To bulk rename files and folders, upload index file below"
              [steps]="demoEmptySteps"
              (stepAction)="toastSvc.show({ variant: 'info', message: 'Step ' + ($event + 1) + ': ' + demoEmptySteps[$event].actionLabel })"></fvdr-empty-state>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Illustrations — [illustration]</h3>
            <div class="es-gallery">
              <div class="es-gallery__item" *ngFor="let name of emptyStateIllustrations">
                <img [src]="'assets/illustrations/empty/' + name + '.svg'" width="176" height="120" alt="" />
                <code>{{ name }}</code>
              </div>
            </div>
          </div>
        </ng-container>

        <!-- ═══ BREADCRUMBS ═══ -->
        <ng-container *ngSwitchCase="'breadcrumbs'">
          <div class="examples-group">
            <h3 class="examples-group__title">Up to 4 items — all visible</h3>
            <div class="examples-row examples-row--wrap">
              <fvdr-breadcrumbs [items]="demoBreadcrumbsShort" (itemClick)="toastSvc.show({ variant: 'info', message: 'Open ' + $event })"></fvdr-breadcrumbs>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">More than 4 — the middle collapses into ···</h3>
            <div class="examples-row examples-row--wrap">
              <fvdr-breadcrumbs [items]="demoBreadcrumbsLong"></fvdr-breadcrumbs>
            </div>
          </div>
        </ng-container>

        <!-- ═══ CARD ═══ -->
        <ng-container *ngSwitchCase="'card'">
          <div class="examples-group">
            <h3 class="examples-group__title">Selectable tiles — hoverable + active</h3>
            <div class="examples-row examples-row--wrap" style="align-items:stretch">
              <fvdr-card *ngFor="let p of demoCardPlans" style="width:220px; cursor:pointer"
                [title]="p.title" [badge]="p.id === demoCardPlan ? 'Selected' : ''"
                [hoverable]="true" [active]="p.id === demoCardPlan"
                (click)="demoCardPlan = p.id">{{ p.body }}</fvdr-card>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Header actions + no title</h3>
            <div class="examples-row examples-row--wrap" style="align-items:stretch">
              <fvdr-card title="Watermarks" style="width:260px">
                <fvdr-toggle card-header-actions [checked]="true"></fvdr-toggle>
                Show the viewer's email on every page.
              </fvdr-card>
              <fvdr-card style="width:260px">A card without a title — just the body.</fvdr-card>
            </div>
          </div>
        </ng-container>

        <!-- ═══ HEADER ═══ -->
        <ng-container *ngSwitchCase="'header'">
          <div class="examples-group">
            <h3 class="examples-group__title">Logo + nav items + actions</h3>
            <div style="border:1px solid var(--color-divider); border-radius:var(--radius-md); overflow:hidden">
              <fvdr-header [hasLogo]="true" [navItems]="demoLhNav" [activeNavId]="demoLhActive"
                [actions]="demoLhActions" userName="Anna Ivanova"
                (navClick)="demoLhActive = $event"></fvdr-header>
            </div>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">Breadcrumbs mode</h3>
            <div style="border:1px solid var(--color-divider); border-radius:var(--radius-md); overflow:hidden">
              <fvdr-header [breadcrumbs]="demoBreadcrumbsLong" [showMenu]="true"
                [actions]="demoLhActions" userName="Anna Ivanova"></fvdr-header>
            </div>
          </div>
        </ng-container>

        <!-- ═══ MOBILE HEADER ═══ -->
        <ng-container *ngSwitchCase="'mobile-header'">
          <div class="examples-row examples-row--wrap" style="align-items:flex-start">
            <div class="examples-group" style="width:375px">
              <h3 class="examples-group__title">Main — menu button</h3>
              <div style="border:1px solid var(--color-divider); border-radius:var(--radius-md); overflow:hidden">
                <fvdr-mobile-header title="Documents" [actions]="[{ id: 'search', icon: 'search' }]" userName="Anna Ivanova"></fvdr-mobile-header>
              </div>
            </div>
            <div class="examples-group" style="width:375px">
              <h3 class="examples-group__title">Back to</h3>
              <div style="border:1px solid var(--color-divider); border-radius:var(--radius-md); overflow:hidden">
                <fvdr-mobile-header title="Contracts" [showBack]="true" [showMenu]="false" [actions]="[{ id: 'more', icon: 'more' }]"></fvdr-mobile-header>
              </div>
            </div>
          </div>
        </ng-container>

        <!-- ═══ PAGE HEADER ═══ -->
        <ng-container *ngSwitchCase="'page-header'">
          <div class="examples-group">
            <h3 class="examples-group__title">Title only</h3>
            <fvdr-page-header title="Participants"></fvdr-page-header>
          </div>
          <div class="examples-group">
            <h3 class="examples-group__title">With a parent trail</h3>
            <fvdr-page-header title="Integrations" [parentItems]="['Settings', 'Account']"></fvdr-page-header>
          </div>
        </ng-container>

        <!-- ═══ PROJECT STATUS BUTTON ═══ -->
        <ng-container *ngSwitchCase="'status-btn'">
          <div class="examples-group">
            <h3 class="examples-group__title">Variants</h3>
            <div class="examples-row examples-row--wrap">
              <div class="example-labeled" *ngFor="let v of demoStatusBtnVariants">
                <fvdr-status-btn [variant]="v" (clicked)="toastSvc.show({ variant: 'info', message: 'Open the status menu' })"></fvdr-status-btn>
                <span>{{ v }}</span>
              </div>
            </div>
          </div>
        </ng-container>

        <!-- ═══ BOTTOM SHEET ═══ -->
        <ng-container *ngSwitchCase="'bottom-sheet'">
          <div class="examples-group">
            <h3 class="examples-group__title">Confirmation (opens from the bottom of the window)</h3>
            <div class="examples-row examples-row--wrap">
              <fvdr-btn label="Open bottom sheet" variant="secondary" size="m" (clicked)="demoBottomSheetOpen = true"></fvdr-btn>
            </div>
          </div>
          <fvdr-bottom-sheet [visible]="demoBottomSheetOpen" title="Delete file?"
            confirmLabel="Delete" cancelLabel="Cancel" confirmVariant="danger"
            (confirmed)="demoBottomSheetOpen = false" (cancelled)="demoBottomSheetOpen = false" (closed)="demoBottomSheetOpen = false">
            <p style="margin:0">The file moves to the recycle bin. You can restore it within 30 days.</p>
          </fvdr-bottom-sheet>
        </ng-container>

        <!-- DEFAULT STUB -->
        <ng-container *ngSwitchDefault>
          <div class="stub-example">
            <p class="stub-example__label">Basic usage</p>
            <div class="stub-example__preview">
              <div class="stub-coming-soon">
                <span>Full interactive demo coming soon</span>
                <span class="stub-selector">{{ entry?.selector }}</span>
              </div>
            </div>
          </div>
        </ng-container>

      </ng-container>
    </section>

    <!-- 6.5 STATES -->
    <section class="doc-section" *ngIf="entry.states?.length">
      <h2 class="doc-section__title">States</h2>
      <div class="states-grid">
        <div class="state-card" *ngFor="let s of entry.states">
          <div class="state-card__name">{{ s.name }}</div>
          <div class="state-card__desc">{{ s.description }}</div>
        </div>
      </div>
    </section>

    <!-- 7. DESIGN TOKENS -->
    <section class="doc-section" *ngIf="entry.tokens.length">
      <h2 class="doc-section__title">Design Tokens</h2>
      <table class="token-table">
        <thead>
          <tr><th>Token</th><th>Value</th><th>Usage</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let t of entry.tokens">
            <td><code class="token-name">{{ t.token }}</code></td>
            <td class="token-value-cell">
              <span *ngIf="isColorToken(t.value)" class="color-swatch" [style.background]="t.value"></span>
              <span class="token-value">{{ t.value }}</span>
            </td>
            <td class="token-usage">{{ t.usage }}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <!-- 8. USAGE -->
    <section class="doc-section" *ngIf="entry.usedIn.length">
      <h2 class="doc-section__title">Used in</h2>
      <div class="used-in-list">
        <span class="used-in-chip" *ngFor="let screen of entry.usedIn">{{ screen }}</span>
      </div>
    </section>

    <!-- 9. AI PROMPT -->
    <section class="doc-section ai-prompt-section">
      <h2 class="doc-section__title">AI Prompt</h2>
      <p class="ai-prompt-hint">Copy this prompt into Claude Code to implement the component correctly.</p>
      <div class="ai-prompt-block">
        <button class="ai-prompt-copy" (click)="copy(entry.claudePrompt)">Copy</button>
        <pre class="ai-prompt-body">{{ entry.claudePrompt }}</pre>
      </div>
    </section>

    <!-- 10. RELATED COMPONENTS -->
    <section class="doc-section" *ngIf="entry.relatedComponents?.length">
      <h2 class="doc-section__title">Related components</h2>
      <div class="related-grid">
        <a
          *ngFor="let relId of entry.relatedComponents"
          class="related-card"
          [routerLink]="['/ds', relId]"
          [hidden]="!getEntryById(relId)"
        >
          <div class="related-card__name">{{ getEntryById(relId)?.name ?? relId }}</div>
          <code class="related-card__selector">{{ getEntryById(relId)?.selector ?? '' }}</code>
          <div class="related-card__desc">{{ getEntryById(relId)?.description ?? '' }}</div>
        </a>
      </div>
    </section>

    <!-- 11. CODE -->
    <section class="doc-section">
      <h2 class="doc-section__title">Code</h2>
      <div class="code-panels">
        <div class="code-panel">
          <div class="code-panel__header">
            <span>Angular HTML</span>
            <button class="code-panel__copy" (click)="copy(entry.codeSnippet)">Copy</button>
          </div>
          <pre class="code-panel__body">{{ entry.codeSnippet }}</pre>
        </div>
      </div>
    </section>

  </main>

  <!-- Toast host — renders toasts triggered via ToastService -->
  <fvdr-toast-host />

</div>
  `,
  styles: [`
    /* ── Drawer demo: a list + drawer row inside a framed box ── */
    .drawer-demo {
      display: flex;
      height: 440px;
      border: 1px solid var(--color-divider);
      border-radius: var(--radius-md);
      overflow: hidden;
      background: var(--color-stone-0);
    }
    .drawer-demo__list { flex: 1; min-width: 0; margin: 0; padding: var(--space-2) 0; list-style: none; overflow-y: auto; }
    .drawer-demo__row {
      display: flex; align-items: center; gap: var(--space-3);
      height: var(--space-10); padding: 0 var(--space-4);
      cursor: pointer; font-size: var(--text-body3-size); line-height: var(--text-body3-lh);
    }
    .drawer-demo__row:hover { background: var(--color-stone-200); }
    .drawer-demo__row--selected, .drawer-demo__row--selected:hover { background: var(--color-primary-50); }
    .drawer-demo__ref { flex: none; width: var(--space-8); font-weight: var(--text-label-s-weight); }
    .drawer-demo__name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .drawer-demo__reopen { display: flex; align-items: flex-start; padding: var(--space-4); }
    .drawer-demo__section { display: flex; flex-direction: column; gap: var(--space-2); }
    .drawer-demo__h { margin: 0; font-size: var(--text-label-m-size); line-height: var(--text-label-m-lh); font-weight: var(--text-label-m-weight); }
    .drawer-demo__p { margin: 0; font-size: var(--text-body3-size); line-height: var(--text-body3-lh); }
    .drawer-demo__p--muted { color: var(--color-text-secondary); }

    /* ── Empty state illustration gallery ── */
    .es-gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(192px, 1fr)); gap: var(--space-6) var(--space-4); }
    .es-gallery__item { display: flex; flex-direction: column; align-items: center; gap: var(--space-2); }
    .es-gallery__item code { font-size: var(--text-caption1-size); line-height: var(--text-caption1-lh); color: var(--color-text-secondary); }

    .doc-page {
      display: flex;
      height: calc(100vh - var(--portal-header-h, 0px));
      overflow: hidden;
      font-family: var(--font-family);
      background: var(--color-stone-0);
    }

    /* ── Sidebar (same spec as /ds overview) ── */
    .doc-sidebar {
      width: 240px;
      min-width: 240px;
      border-right: 1px solid var(--color-divider);
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      padding: var(--space-4) 0 var(--space-6);
      background: var(--color-stone-100);
    }
    .sidebar-search { padding: var(--space-3) var(--space-4) var(--space-1); }
    .sidebar-nav { flex: 1; }

    .sidebar-group__label {
      padding: var(--space-4) var(--space-6) var(--space-1);
      font-size: var(--text-caption1-size);
      font-weight: var(--font-weight-semi);
      color: var(--color-text-placeholder);
    }

    .sidebar-item {
      display: flex; align-items: center;
      width: 100%;
      min-height: 32px;
      padding: 0 var(--space-6);
      border: none;
      background: none;
      text-align: left;
      text-decoration: none;
      font-family: inherit;
      font-size: var(--text-body2-size);
      color: var(--color-text-secondary);
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: color var(--duration-fast) var(--ease);
    }
    .sidebar-item:hover { color: var(--color-text-primary); }
    .sidebar-item--active { color: var(--color-text-primary); font-weight: var(--font-weight-semi); }

    /* Planned = spec only, no implementation behind it yet. */
    .sidebar-item--planned {
      justify-content: space-between;
      gap: var(--space-2);
      color: var(--color-text-placeholder);
    }
    .sidebar-item__flag {
      flex: 0 0 auto;
      padding: 0 var(--space-1);
      border: 1px dashed var(--color-divider);
      border-radius: var(--radius-sm);
      font-size: var(--text-caption1-size);
      font-weight: var(--font-weight-regular);
      color: var(--color-text-secondary);
    }

    @media (max-width: 767px) {
      .doc-sidebar { display: none; }
      .doc-page .doc-main { padding: var(--space-6) var(--space-4); }
    }

    /* ── Main ── */
    .doc-main {
      flex: 1;
      min-width: 0;
      overflow-y: auto;
      padding: var(--space-10) var(--space-8) var(--space-16);
    }

    /* ── Hero ── */
    .doc-hero {
      margin-bottom: 24px;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--color-divider, #dee0eb);
    }

    .doc-hero__title {
      font-size: var(--text-h1-size);
      font-weight: var(--font-weight-bold);
      line-height: var(--line-height-lg);
      color: var(--color-text-primary);
      margin: 0 0 var(--space-2);
    }

    .doc-hero__meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 14px;
    }

    /* ── Unified tag base ── */
    .doc-hero__tag {
      display: inline-flex;
      align-items: center;
      height: 22px;
      padding: 0 10px;
      border-radius: 9999px;
      font-size: var(--font-size-xs, 12px);
      font-weight: 500;
      line-height: 1;
      white-space: nowrap;
      text-decoration: none;
    }

    /* Selector — monospace, neutral */
    .doc-hero__selector {
      font-family: 'Menlo', 'Courier New', monospace;
      font-size: var(--font-size-2xs, 11px);
      background: var(--color-stone-200, #f7f7f7);
      color: var(--color-text-secondary, #5f616a);
      border: 1px solid var(--color-divider, #dee0eb);
    }

    /* Status */
    .status--stable {
      background: var(--color-status-stable-bg, #eaf6ed);
      color: var(--color-interactive-primary, #2c9c74);
    }
    .status--beta {
      background: var(--color-status-beta-bg, #eef0ff);
      color: #4862d3;
    }
    .status--planned {
      background: var(--color-stone-200, #f7f7f7);
      color: var(--color-text-secondary, #5f616a);
      border: 1px dashed var(--color-divider, #dee0eb);
    }
    .status--deprecated {
      background: var(--color-status-deprecated-bg, #fff0ee);
      color: var(--color-error-600, #e54430);
    }

    /* Planned components — spec only, nothing to render yet */
    .planned-note {
      display: flex; align-items: flex-start; gap: var(--space-3, 12px);
      margin-top: var(--space-4, 16px);
      padding: var(--space-4, 16px);
      border: 1px dashed var(--color-divider, #dee0eb);
      border-radius: var(--radius-md, 8px);
      background: var(--color-stone-100, #fafafa);
    }
    .planned-note__icon { color: var(--color-text-secondary, #5f616a); font-size: 16px; flex: 0 0 auto; }
    .planned-note__body { display: flex; flex-direction: column; gap: 2px; }
    .planned-note__title {
      font-size: var(--font-size-base, 14px);
      font-weight: var(--font-weight-semi, 600);
      color: var(--color-text-primary, #1f2129);
    }
    .planned-note__text {
      font-size: var(--font-size-sm, 13px);
      line-height: var(--line-height-normal, 20px);
      color: var(--color-text-secondary, #5f616a);
    }

    /* Category — uppercase small caps */
    .doc-hero__category {
      font-size: var(--font-size-2xs, 11px);
      letter-spacing: 0.04em;
      text-transform: uppercase;
      background: var(--color-stone-300, #eceef9);
      color: var(--color-text-secondary, #5f616a);
    }

    /* Figma link — green outline */
    .doc-hero__figma {
      background: transparent;
      color: var(--color-interactive-primary, #2c9c74);
      border: 1px solid currentColor;
    }
    .doc-hero__figma:hover {
      background: var(--color-status-stable-bg, #eaf6ed);
    }

    .doc-hero__desc {
      font-size: var(--font-size-md, 15px);
      color: var(--color-text-secondary, #73757f);
      line-height: 1.6;
      margin: 0;
    }

    /* ── Sections ── */
    .doc-section {
      margin-bottom: 24px;
      padding-top: 16px;
    }

    .doc-section__title {
      font-size: var(--font-size-xl, 18px);
      font-weight: 600;
      color: var(--color-text-primary, #1f2129);
      margin: 0 0 20px;
    }

    /* ── Overview ── */
    .overview-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
    }

    .overview-col {
      display: flex;
      flex-direction: column;
    }

    .overview-label {
      font-size: var(--font-size-sm, 13px);
      font-weight: 700;
      margin: 0 0 8px;
    }
    .overview-label--do  { color: var(--color-interactive-primary, #2c9c74); }
    .overview-label--dont { color: var(--color-danger, #e54430); }

    .overview-list {
      margin: 0;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .overview-list li {
      font-size: var(--font-size-base, 14px);
      color: var(--color-text-primary, #1f2129);
      line-height: 1.5;
    }

    /* ── Anatomy ── */
    /* Light canvas (was dark): components with transparent backgrounds — zebra rows,
       footers, ghost buttons — rendered unreadable on the dark fill. */
    .anatomy-preview {
      background: var(--color-stone-100);
      border: 1px solid var(--color-divider);
      border-radius: var(--radius-md);
      padding: 72px 140px;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 200px;
    }

    .anatomy-preview-empty {
      font-size: var(--font-size-sm, 13px);
      color: var(--color-text-placeholder);
      font-style: italic;
      text-align: center;
    }

    .anatomy-wrap {
      position: relative;
      display: inline-block;
    }

    .anatomy-wrap--input { width: 240px; }

    .anatomy-wrap--modal-preview { display: block; }

    .anatomy-label {
      position: absolute;
      font-size: var(--font-size-2xs, 11px);
      font-family: monospace;
      color: var(--color-text-secondary);
      white-space: nowrap;
      letter-spacing: 0.3px;
    }

    .anatomy-label--top { text-align: center; }
    .anatomy-label--top::after {
      content: '';
      display: block;
      width: 1px;
      height: 18px;
      background: var(--color-stone-500);
      margin: 4px auto 0;
    }

    .anatomy-label--bottom { text-align: center; }
    .anatomy-label--bottom::before {
      content: '';
      display: block;
      width: 1px;
      height: 18px;
      background: var(--color-stone-500);
      margin: 0 auto 4px;
    }

    .anatomy-label--left { display: flex; align-items: center; }
    .anatomy-label--left::after {
      content: '';
      width: 18px;
      height: 1px;
      background: var(--color-stone-500);
      margin-left: 6px;
      flex-shrink: 0;
    }

    .anatomy-label--right { display: flex; align-items: center; }
    .anatomy-label--right::before {
      content: '';
      width: 18px;
      height: 1px;
      background: var(--color-stone-500);
      margin-right: 6px;
      flex-shrink: 0;
    }

    /* ── Dimension brackets (orange) ── */
    .dim-v {
      position: absolute;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: var(--font-size-3xs, 10px);
      font-family: monospace;
      color: var(--color-error-600);
      border-left: 1px solid var(--color-error-300);
      padding-left: 5px;
      min-width: 32px;
      box-sizing: border-box;
    }
    .dim-v::before, .dim-v::after {
      content: '';
      position: absolute;
      left: -3px;
      width: 5px;
      height: 1px;
      background: var(--color-error-300);
    }
    .dim-v::before { top: 0; }
    .dim-v::after  { bottom: 0; }
    /* Ruler on the left of the component: keep the line where it is, put the value
       on its outer side so it never runs into the component. */
    .dim-v--left {
      transform: translateX(calc(-100% + 1px));
      justify-content: flex-end;
      border-left: 0;
      border-right: 1px solid var(--color-error-300);
      padding-left: 0;
      padding-right: 5px;
    }
    .dim-v--left::before, .dim-v--left::after { left: auto; right: -3px; }

    .dim-h {
      position: absolute;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      font-size: var(--font-size-3xs, 10px);
      font-family: monospace;
      color: var(--color-error-600);
      border-top: 1px solid var(--color-error-300);
      padding-top: 4px;
      min-height: 20px;
      box-sizing: border-box;
    }
    .dim-h::before, .dim-h::after {
      content: '';
      position: absolute;
      top: -3px;
      width: 1px;
      height: 5px;
      background: var(--color-error-300);
    }
    .dim-h::before { left: 0; }
    .dim-h::after  { right: 0; }

    .dim-label {
      position: absolute;
      font-size: var(--font-size-3xs, 10px);
      font-family: monospace;
      color: var(--color-error-600);
      white-space: nowrap;
    }

    /* ── Mock toast (anatomy preview — real fvdr-toast is fixed at 400px, too wide for this box) ── */
    .mock-toast {
      display: flex;
      align-items: stretch;
      width: 280px;
      border-radius: var(--radius-sm, 4px);
      background: var(--color-stone-50, #fafafa);
      box-shadow: var(--shadow-toast, 0 4px 24px rgba(0,0,0,0.14));
      overflow: hidden;
    }
    .mock-toast__bar {
      flex-shrink: 0;
      width: 4px;
      background: var(--color-alert-success, var(--color-primary-500));
    }
    .mock-toast__inner {
      display: flex;
      align-items: flex-start;
      gap: var(--space-3, 12px);
      padding: var(--space-3, 12px) var(--space-4, 16px);
      flex: 1;
    }
    .mock-toast__icon {
      font-size: 18px;
      color: var(--color-alert-success, var(--color-primary-500));
      flex-shrink: 0;
      margin-top: 2px;
    }
    .mock-toast__body {
      display: flex;
      flex-direction: column;
      gap: 2px;
      flex: 1;
    }
    .mock-toast__title {
      font-size: var(--font-size-sm, 13px);
      font-weight: 600;
      color: var(--color-text-primary, #1f2129);
    }
    .mock-toast__message {
      font-size: var(--font-size-sm, 13px);
      color: var(--color-text-secondary, #73757f);
    }
    .mock-toast__close {
      font-size: 14px;
      color: var(--color-text-placeholder, #9c9ea8);
      flex-shrink: 0;
      cursor: pointer;
    }

    /* ── Mock modal (anatomy preview) ── */
    .mock-modal {
      background: var(--color-bg-page, #fff);
      border-radius: 8px;
      padding: 20px;
      width: 280px;
      box-shadow: 0 4px 24px rgba(0,0,0,0.14);
      border: 1px solid var(--color-border, #dee0eb);
    }
    .mock-modal__header {
      font-size: var(--font-size-md, 15px);
      font-weight: 600;
      color: var(--color-text-primary, #1f2129);
      padding-bottom: 12px;
      border-bottom: 1px solid var(--color-border, #dee0eb);
      margin-bottom: 12px;
    }
    .mock-modal__body {
      font-size: var(--font-size-sm, 13px);
      color: var(--color-text-secondary, #73757f);
      margin-bottom: 16px;
    }
    .mock-modal__footer {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }

    /* ── Mock sidebar-nav (anatomy) ── */
    .mock-sidebar {
      width: 220px;
      height: 100%;
      background: var(--color-stone-200, #f7f7f7);
      border-radius: 6px;
      border: 1px solid var(--color-divider, #dee0eb);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .mock-sidebar__account {
      height: 56px;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 0 14px;
      border-bottom: 1px solid var(--color-divider, #dee0eb);
      flex-shrink: 0;
    }
    .mock-sidebar__badge {
      width: 32px;
      height: 32px;
      border-radius: 4px;
      background: var(--color-brand-orange, #f4640c);
      color: #fff;
      font-size: var(--font-size-3xs, 10px);
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .mock-sidebar__name {
      font-size: var(--font-size-sm, 13px);
      font-weight: 600;
      color: var(--color-text-primary, #1f2129);
    }
    .mock-sidebar__item {
      display: flex;
      align-items: center;
      height: 36px;
      padding: 0 10px;
      gap: 10px;
      font-size: var(--font-size-sm, 13px);
      color: var(--color-stone-900, #40424b);
      cursor: default;
    }
    .mock-sidebar__item--active {
      background: var(--color-primary-50, #ebf8ef);
      font-weight: 600;
      color: var(--color-text-primary, #1f2129);
    }
    .mock-sidebar__icon {
      font-size: var(--font-size-base, 14px);
      opacity: 0.6;
      width: 18px;
      text-align: center;
      flex-shrink: 0;
    }
    .mock-sidebar__label { font-size: var(--font-size-sm, 13px); }
    .mock-sidebar__footer {
      margin-top: auto;
      height: 48px;
      display: flex;
      align-items: center;
      padding: 0 14px;
      border-top: 1px solid var(--color-divider, #dee0eb);
    }
    .mock-sidebar__logo {
      font-size: var(--font-size-sm, 13px);
      font-weight: 700;
      color: var(--color-text-secondary, #5f616a);
      letter-spacing: -0.3px;
    }
    .anatomy-wrap--sidebar-nav { min-height: 260px; }

    /* ── Mock quick-access-menu (anatomy) ── */
    .mock-qa-menu {
      width: 260px;
      background: #fff;
      border-radius: 4px;
      border: 1px solid var(--color-divider, #dee0eb);
      overflow: hidden;
    }
    .mock-qa-menu__header {
      height: 40px;
      background: var(--color-stone-200, #f7f7f7);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 12px;
      flex-shrink: 0;
    }
    .mock-qa-menu__title {
      font-size: var(--font-size-sm, 13px);
      font-weight: 600;
      color: var(--color-text-primary, #1f2129);
    }
    .mock-qa-menu__actions {
      font-size: var(--font-size-2xs, 11px);
      color: var(--color-text-secondary, #5f616a);
      letter-spacing: 2px;
    }
    .mock-qa-menu__item {
      display: flex;
      align-items: center;
      height: 36px;
      padding: 0 12px;
      gap: 12px;
      font-size: var(--font-size-sm, 13px);
      color: var(--color-text-primary, #1f2129);
      cursor: default;
    }
    .mock-qa-menu__item--active { background: var(--color-primary-50, #ebf8ef); }
    .mock-qa-menu__icon { font-size: var(--font-size-sm, 13px); color: var(--color-text-secondary, #5f616a); flex-shrink: 0; }
    .mock-qa-menu__item--active .mock-qa-menu__icon { color: var(--color-primary-500, #2c9c74); }
    .anatomy-wrap--qa-menu { min-height: 200px; }

    /* ── DROPDOWN anatomy ── */
    .anatomy-wrap--dropdown { width: 220px; }
    .mock-dropdown { width: 100%; position: relative; }
    .mock-dropdown__trigger {
      display: flex; align-items: center; justify-content: space-between;
      height: 40px; padding: 0 12px;
      border: 1px solid var(--color-stone-500, #bbbdc8); border-radius: 4px;
      background: #fff; cursor: pointer;
    }
    .mock-dropdown__value { font-size: var(--font-size-sm, 13px); color: var(--color-stone-600, #9c9ea8); }
    .mock-dropdown__panel {
      margin-top: 4px; border: 1px solid var(--color-divider, #dee0eb); border-radius: 8px;
      background: #fff; overflow: hidden;
      box-shadow: 0 4px 16px rgba(0,0,0,0.1);
    }
    .mock-dropdown__option {
      display: flex; align-items: center;
      height: 36px; padding: 0 12px;
      font-size: var(--font-size-sm, 13px); color: var(--color-stone-900, #40424b); cursor: pointer;
    }
    .mock-dropdown__option--selected { background: var(--color-primary-50, #ebf8ef); color: #2c9c74; font-weight: 500; }

    /* ── TIMEZONE DROPDOWN anatomy ── */
    .anatomy-wrap--tz { width: 300px; }
    .mock-tz__trigger { gap: 8px; }
    .mock-tz__left  { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .mock-tz__right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .mock-tz__city { font-size: var(--font-size-sm, 13px); color: var(--color-text-primary, #1f2129); }
    .mock-tz__badge {
      font-size: var(--font-size-2xs, 11px); line-height: 1; white-space: nowrap;
      padding: 2px 6px; border-radius: var(--radius-sm, 4px);
      background: var(--color-primary-50, #ebf8ef); color: var(--color-primary-500, #2c9c74);
      border: 1px solid var(--color-primary-600, #1c8269);
    }
    .mock-tz__meta { font-size: var(--font-size-2xs, 11px); color: var(--color-text-secondary, #5f616a); white-space: nowrap; }
    .mock-tz__search {
      display: flex; align-items: center; gap: 6px;
      margin: 8px; height: 32px; padding: 0 10px;
      border: 1px solid var(--color-divider, #dee0eb); border-radius: var(--radius-sm, 4px);
      font-size: var(--font-size-2xs, 11px); color: var(--color-text-placeholder, #9c9ea8);
    }
    .mock-tz__detect {
      display: flex; align-items: center; gap: 8px;
      height: 36px; padding: 0 12px;
      background: var(--color-primary-50, #ebf8ef);
    }
    .mock-tz__detect .mock-tz__meta { margin-left: auto; }
    .mock-tz__group {
      padding: 6px 12px 2px;
      font-size: var(--font-size-3xs, 10px); font-weight: 600; letter-spacing: 0.5px;
      text-transform: uppercase; color: var(--color-text-placeholder, #9c9ea8);
    }
    .mock-dropdown__option .mock-tz__meta { margin-left: auto; }

    /* ── PLAN ICON ── */
    .anatomy-wrap--plan {
      display: inline-flex; align-items: center; justify-content: center;
      padding: 12px; background: var(--color-bg-page, #fff); border-radius: var(--radius-md, 8px);
    }
    .plan-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
      gap: var(--space-4, 16px);
      width: 100%;
    }
    .plan-demo-item {
      display: flex; flex-direction: column; align-items: center; gap: var(--space-2, 8px);
      text-align: center;
    }
    .plan-demo-item span {
      font-size: var(--font-size-2xs, 11px); color: var(--color-text-secondary, #5f616a);
      white-space: nowrap;
    }

    /* ── TOGGLE anatomy ── */
    .anatomy-wrap--toggle { width: 160px; }
    .mock-toggle-group { display: flex; flex-direction: column; gap: 16px; }
    .mock-toggle-row { display: flex; align-items: center; gap: 10px; }
    .mock-toggle {
      width: 36px; height: 20px; border-radius: 9999px;
      background: var(--color-divider, #dee0eb); position: relative; flex-shrink: 0;
      transition: background 0.2s;
    }
    .mock-toggle--on { background: var(--color-primary-500, #2c9c74); }
    .mock-toggle__thumb {
      position: absolute; width: 16px; height: 16px; border-radius: 9999px;
      background: #fff; top: 2px; left: 2px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.2); transition: left 0.2s;
    }
    .mock-toggle__thumb--on { left: 18px; }
    .mock-toggle__label { font-size: var(--font-size-sm, 13px); color: var(--color-stone-900, #40424b); }

    /* ── CHECKBOX anatomy ── */
    .anatomy-wrap--checkbox { width: 200px; }
    .mock-checkbox-group { display: flex; flex-direction: column; gap: 14px; }
    .mock-checkbox-row { display: flex; align-items: center; gap: 10px; }
    .mock-checkbox {
      width: 18px; height: 18px; border-radius: 4px;
      border: 1.5px solid var(--color-stone-500, #bbbdc8); background: #fff;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .mock-checkbox--checked, .mock-checkbox--indeterminate {
      background: var(--color-primary-500, #2c9c74); border-color: #2c9c74;
    }
    .mock-checkbox-label { font-size: var(--font-size-sm, 13px); color: var(--color-stone-900, #40424b); }

    /* ── TABS anatomy ── */
    .anatomy-wrap--tabs { width: 280px; }
    .mock-tabs { width: 100%; }
    .mock-tabs__bar {
      display: flex; border-bottom: 1px solid var(--color-divider, #dee0eb); position: relative;
    }
    .mock-tab {
      padding: 0 16px; height: 40px; display: flex; align-items: center;
      font-size: var(--font-size-sm, 13px); color: var(--color-stone-700, #73757f); cursor: pointer; position: relative;
    }
    .mock-tab--active { color: var(--color-text-primary, #1f2129); font-weight: 500; }
    .mock-tab--active::after {
      content: ''; position: absolute; bottom: -1px; left: 0; right: 0;
      height: 2px; background: var(--color-primary-500, #2c9c74); border-radius: 1px;
    }
    .mock-tabs__content {
      padding: 16px; background: var(--color-stone-100, #fafafa); border-radius: 0 0 8px 8px;
      min-height: 60px;
    }
    .mock-tabs__body { font-size: var(--font-size-xs, 12px); color: var(--color-stone-600, #9c9ea8); }

    /* ── CHIP anatomy ── */
    .anatomy-wrap--chip { width: auto; }

    /* ── CHIP matrix (size × color grid) ── */
    .chip-matrix {
      display: grid;
      grid-template-columns: 52px 1fr;
      row-gap: 10px;
      align-items: center;
    }
    .chip-matrix__size-label {
      font-size: var(--font-size-xs, 12px);
      font-weight: 600;
      color: var(--color-text-secondary);
      display: flex;
      flex-direction: column;
      gap: 2px;
      line-height: 1.25;
    }
    .chip-matrix__px {
      font-size: var(--font-size-3xs, 10px);
      font-weight: 400;
      color: var(--color-text-placeholder);
    }
    .chip-matrix__header-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .chip-matrix__col-label {
      font-size: var(--font-size-3xs, 10px);
      color: var(--color-text-placeholder);
      width: 60px;
      text-align: center;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .chip-matrix__row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .chip-matrix__row fvdr-chip {
      width: 60px;
      justify-content: center;
    }
    /* User chip rows — wider columns since chips contain names */
    .chip-matrix__row--user fvdr-chip {
      width: auto;
      min-width: 160px;
    }

    /* ── STATUS anatomy ── */
    .anatomy-wrap--status { width: 160px; }
    .mock-status-group { display: flex; flex-direction: column; gap: 10px; }
    .mock-status-row { display: flex; }
    .mock-status-pill {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 4px 10px; border-radius: 9999px;
      font-size: var(--font-size-xs, 12px); font-weight: 500;
    }
    .mock-status-pill--preparation { background: var(--color-warning-50, #fff8cc); color: var(--color-warning-700, #a07800); }
    .mock-status-pill--live        { background: var(--color-primary-50, #ebf8ef); color: #1c8269; }
    .mock-status-pill--locked      { background: var(--color-stone-200, #f0f0f3); color: var(--color-text-secondary, #5f616a); }
    .mock-status-pill--archived    { background: var(--color-stone-300, #eceef9); color: var(--color-stone-900, #40424b); }
    .mock-status-dot {
      width: 7px; height: 7px; border-radius: 9999px; background: currentColor;
      flex-shrink: 0;
    }

    /* ── Group A anatomy wraps (live components) ── */
    .anatomy-wrap--textarea    { width: 240px; }
    .anatomy-wrap--search      { width: 240px; }
    .anatomy-wrap--phone       { width: 240px; }
    .anatomy-wrap--multiselect { width: 260px; }
    .anatomy-wrap--range       { width: 240px; }
    .anatomy-wrap--progress    { width: 240px; }
    .anatomy-wrap--info-banner { width: 320px; }
    .anatomy-wrap--drop-area   { width: 300px; }
    .anatomy-wrap--toast       { width: 400px; }
    .anatomy-wrap--dp          { width: 280px; }
    .anatomy-wrap--tp          { width: 200px; }
    .anatomy-wrap--tree        { width: 240px; }
    .anatomy-wrap--editor      { width: 300px; }
    .anatomy-wrap--table       { width: 480px; }
    /* Force block-level so inner width:100% fills the wrap */
    .anatomy-wrap--textarea fvdr-textarea,
    .anatomy-wrap--search fvdr-search,
    .anatomy-wrap--phone fvdr-phone-input,
    .anatomy-wrap--multiselect fvdr-multiselect,
    .anatomy-wrap--range fvdr-range,
    .anatomy-wrap--progress fvdr-progress,
    .anatomy-wrap--info-banner fvdr-info-banner,
    .anatomy-wrap--drop-area fvdr-drop-area,
    .anatomy-wrap--table fvdr-table { display: block; }
    /* Counter / file-icon rows */
    .anatomy-wrap--counter,
    .anatomy-wrap--file-icon { display: inline-flex; align-items: center; gap: 20px; }

    /* ── Mock tree (anatomy) ── */
    .mock-tree {
      width: 100%;
      background: var(--color-stone-0, #fff);
      border: 1px solid var(--color-divider, #dee0eb);
      border-radius: var(--radius-sm, 4px);
      padding: var(--space-1, 4px) 0;
      overflow: hidden;
    }
    .mock-tree__node {
      display: flex; align-items: center; gap: 6px;
      height: 36px; padding: 0 12px;
      font-size: var(--font-size-sm, 13px); color: var(--color-text-primary, #1f2129);
    }
    .mock-tree__node--sel { background: var(--color-primary-50, #ebf8ef); }
    .mock-tree__node--sel .mock-tree__label { color: var(--color-primary-500, #2c9c74); font-weight: 600; }
    .mock-tree__chevron { font-size: var(--font-size-xs, 12px); color: var(--color-text-secondary, #5f616a); flex-shrink: 0; }
    .mock-tree__icon { font-size: var(--font-size-base, 14px); color: var(--color-text-secondary, #5f616a); flex-shrink: 0; }
    .mock-tree__spacer { width: 12px; flex-shrink: 0; }
    .mock-tree__label { flex: 1; }

    /* ── Mock text editor (anatomy) ── */
    .mock-editor {
      width: 100%;
      border: 1.5px solid var(--color-stone-400, #dee0eb);
      border-radius: var(--radius-sm, 4px);
      background: var(--color-stone-0, #fff);
      overflow: hidden;
    }
    .mock-editor__toolbar {
      display: flex; align-items: center; gap: 4px;
      height: 40px; padding: 0 10px;
      border-bottom: 1px solid var(--color-divider, #dee0eb);
    }
    .mock-editor__tool {
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 24px; height: 24px; padding: 0 4px;
      border-radius: var(--radius-sm, 4px);
      font-size: var(--font-size-sm, 13px); color: var(--color-text-secondary, #5f616a);
    }
    .mock-editor__sep { width: 1px; height: 18px; background: var(--color-divider, #dee0eb); margin: 0 4px; }
    .mock-editor__content {
      display: flex; flex-direction: column; gap: 10px;
      padding: 14px; min-height: 96px;
    }
    .mock-editor__line { height: 8px; border-radius: 4px; background: var(--color-stone-300, #eceef9); }
    .mock-editor__line--short { width: 60%; }

    /* ── Datepicker panel spacing (reuses mock-dropdown + live calendar) ── */
    .mock-dp__panel { margin-top: 4px; }

    /* ── Navigation example frame — sidebar at natural height ── */
    .nav-example-frame {
      display: flex;
      align-items: flex-start;
      gap: 16px;
      padding: 0;
      background: var(--color-stone-300, #e9ebf0);
      border-radius: 8px;
      overflow: visible;
    }

    /* ── Examples row flush (for sidebars that need full height) ── */
    .examples-row--flush {
      padding: 0;
      overflow: visible;
    }

    /* ── Examples ── */
    .examples-group {
      margin-bottom: 28px;
    }

    .examples-group__note {
      font-size: var(--font-size-base, 14px);
      line-height: 20px;
      color: var(--color-text-secondary, #73757f);
      margin: 0 0 12px;
      max-width: 760px;
    }

    .examples-group__title {
      font-size: var(--font-size-sm, 13px);
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--color-text-secondary, #73757f);
      margin: 0 0 12px;
    }

    .examples-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      padding: 20px;
      background: var(--color-bg-surface, #f7f7f7);
      border-radius: 8px;
    }

    .examples-row--wrap {
      flex-wrap: wrap;
    }

    /* Chat previews stack vertically and need a white canvas — the user bubble
       is --color-stone-200, which would vanish on the default grey surface. */
    .examples-row--stack {
      flex-direction: column;
      align-items: stretch;
    }
    .examples-row--chat {
      background: var(--color-stone-0, #ffffff);
      border: 1px solid var(--color-divider, #dee0eb);
    }
    /* Room below for an absolutely positioned menu / popover (Smart Search, Doc Info Card). */
    .examples-row--menu {
      align-items: flex-start;
      min-height: calc(var(--space-10) * 10);
    }
    /* Smart Search's menu is right-aligned to the field (it sits at the right of the toolbar). */
    .examples-row--end { justify-content: flex-end; }
    .example-prose {
      margin: 0;
      font-size: var(--font-size-base, 14px);
      line-height: var(--space-8);
      color: var(--color-text-primary);
    }
    .dic-host { position: relative; display: inline-block; }
    .dic-host__card { position: absolute; top: calc(100% + var(--space-1)); left: 0; z-index: 10; }
    /* Anatomy parts — the registry has always carried these; now they render. */
    .anatomy-parts {
      list-style: none;
      margin: 16px 0 0;
      padding: 0;
      border-top: 1px solid var(--color-divider, #dee0eb);
    }
    .anatomy-parts__row {
      display: grid;
      grid-template-columns: 24px minmax(120px, 180px) 1fr;
      gap: 12px;
      align-items: baseline;
      padding: 8px 0;
      border-bottom: 1px solid var(--color-divider, #dee0eb);
    }
    .anatomy-parts__index {
      display: inline-flex; align-items: center; justify-content: center;
      width: 20px; height: 20px;
      border-radius: 50%;
      background: var(--color-stone-200, #f7f7f7);
      color: var(--color-text-secondary, #5f616a);
      font-size: var(--font-size-2xs, 11px);
      font-weight: 600;
    }
    .anatomy-parts__name {
      font-size: var(--font-size-sm, 13px);
      font-weight: 600;
      color: var(--color-text-primary, #1f2129);
    }
    .anatomy-parts__spec {
      font-family: 'Menlo', 'Courier New', monospace;
      font-size: var(--font-size-2xs, 11px);
      line-height: 18px;
      color: var(--color-text-secondary, #5f616a);
    }
    @media (max-width: 768px) {
      .anatomy-parts__row { grid-template-columns: 20px 1fr; }
      .anatomy-parts__spec { grid-column: 2; }
    }

    /* AI section — components that fill their host need a bounded stage. */
    .ai-frame {
      height: 420px;
      border: 1px solid var(--color-divider, #dee0eb);
      border-radius: 8px;
      background: var(--color-stone-0, #ffffff);
      overflow: hidden;
    }
    .ai-frame--tall  { height: 560px; }
    .ai-app { display: flex; height: 640px; padding: 0; }
    .ai-app__rail { flex: none; width: 280px; border-right: 1px solid var(--color-divider); overflow-y: auto; }
    .ai-app__main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .ai-app__conv { flex: 1; min-height: 0; }
    .ai-app__answer { margin: 0; font-size: var(--text-body2-size); line-height: var(--text-body2-lh); color: var(--color-text-primary); }
    .ai-frame--short { height: 280px; }
    .ai-frame--narrow { max-width: 380px; }
    .ai-frame--row { display: flex; min-width: 0; }
    .ai-frame__content {
      flex: 1; min-width: 0;
      padding: 20px;
      font-size: var(--font-size-sm, 13px);
      line-height: 20px;
      color: var(--color-text-secondary, #5f616a);
      background: var(--color-stone-100, #fafafa);
    }
    .ai-hint {
      margin: -4px 0 12px;
      font-size: var(--font-size-xs, 12px);
      line-height: 18px;
      color: var(--color-text-secondary, #5f616a);
    }
    .ai-hint code {
      font-family: 'Menlo', 'Courier New', monospace;
      font-size: var(--font-size-2xs, 11px);
      background: var(--color-stone-200, #f7f7f7);
      padding: 1px 4px;
      border-radius: 4px;
    }


    .toast-preview {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
      padding: 24px;
      background: var(--color-bg-surface, #f7f7f7);
      border-radius: 8px;
    }

    .examples-row--align-end {
      align-items: flex-end;
    }

    .examples-col {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 20px;
      background: var(--color-bg-surface, #f7f7f7);
      border-radius: 8px;
    }

    .example-labeled {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }
    .example-labeled span {
      font-size: var(--font-size-2xs, 11px);
      color: var(--color-text-secondary, #73757f);
    }

    /* ── Stub default ── */
    .stub-example {
      border: 1px solid var(--color-border, #dee0eb);
      border-radius: 8px;
      overflow: hidden;
    }
    .stub-example__label {
      font-size: var(--font-size-xs, 12px);
      font-weight: 600;
      text-transform: uppercase;
      color: var(--color-text-secondary, #73757f);
      padding: 8px 16px;
      background: var(--color-bg-surface, #f7f7f7);
      border-bottom: 1px solid var(--color-border, #dee0eb);
      margin: 0;
    }
    .stub-example__preview {
      padding: 40px 20px;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 80px;
    }
    .stub-coming-soon {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      font-size: var(--font-size-base, 14px);
      color: var(--color-text-secondary, #73757f);
      font-style: italic;
    }
    .stub-selector {
      font-family: 'Menlo', 'Courier New', monospace;
      font-size: var(--font-size-xs, 12px);
      color: var(--color-interactive-primary, #2c9c74);
      background: var(--color-selected-row, #edf7f3);
      padding: 2px 8px;
      border-radius: 4px;
      font-style: normal;
    }

    /* ── Token table ── */
    .token-table {
      width: 100%;
      border-collapse: collapse;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid var(--color-border, #dee0eb);
    }

    .token-table th {
      font-size: var(--font-size-xs, 12px);
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--color-text-secondary, #73757f);
      border-bottom: 1px solid var(--color-border, #dee0eb);
      padding: 8px 12px;
      text-align: left;
      background: var(--color-bg-surface, #f7f7f7);
    }

    .token-table td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--color-border, #dee0eb);
      font-size: var(--font-size-base, 14px);
      color: var(--color-text-primary, #1f2129);
      vertical-align: middle;
    }

    .token-table tr:last-child td {
      border-bottom: none;
    }

    .token-name {
      font-family: 'Menlo', 'Courier New', monospace;
      font-size: var(--font-size-sm, 13px);
      color: var(--color-interactive-primary, #2c9c74);
      background: var(--color-selected-row, #edf7f3);
      padding: 2px 6px;
      border-radius: 3px;
    }

    .token-value-cell {
      white-space: nowrap;
    }

    .color-swatch {
      display: inline-block;
      width: 14px;
      height: 14px;
      border-radius: 3px;
      border: 1px solid var(--color-border, #dee0eb);
      margin-right: 6px;
      vertical-align: middle;
      flex-shrink: 0;
    }

    .token-value {
      font-family: 'Menlo', 'Courier New', monospace;
      font-size: var(--font-size-sm, 13px);
      color: var(--color-text-secondary, #73757f);
    }

    .token-usage {
      font-size: var(--font-size-sm, 13px);
      color: var(--color-text-secondary, #73757f);
    }

    /* ── Used in ── */
    .used-in-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .used-in-chip {
      border: 1px solid var(--color-border, #dee0eb);
      border-radius: 9999px;
      padding: 4px 12px;
      font-size: var(--font-size-sm, 13px);
      color: var(--color-text-secondary, #73757f);
    }

    /* ── Code panels ── */
    .code-panels {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
      gap: 16px;
    }

    .code-panel {
      border: 1px solid var(--color-border, #dee0eb);
      border-radius: 8px;
      overflow: hidden;
    }

    .code-panel__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 16px;
      background: var(--color-bg-surface, #f7f7f7);
      border-bottom: 1px solid var(--color-border, #dee0eb);
      font-size: var(--font-size-sm, 13px);
      font-weight: 500;
      color: var(--color-text-primary, #1f2129);
    }

    .code-panel__copy {
      background: transparent;
      border: 1px solid var(--color-interactive-primary, #2c9c74);
      border-radius: 4px;
      color: var(--color-interactive-primary, #2c9c74);
      font-size: var(--font-size-xs, 12px);
      padding: 2px 10px;
      cursor: pointer;
      font-family: inherit;
      transition: background 0.12s;
    }
    .code-panel__copy:hover {
      background: var(--color-selected-row, #edf7f3);
    }

    .code-panel__body {
      background: #1a1d21;
      color: #e5e7eb;
      font-family: 'Menlo', 'Courier New', monospace;
      font-size: var(--font-size-xs, 12px);
      line-height: 1.6;
      padding: 16px;
      overflow-x: auto;
      white-space: pre;
      margin: 0;
    }

    /* ── States grid ── */
    .states-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: var(--space-3);
    }
    .state-card {
      border: 1px solid var(--color-divider);
      border-radius: var(--radius-md);
      padding: var(--space-4);
      background: var(--color-stone-100);
    }
    .state-card__name {
      font-size: var(--font-size-sm, 13px);
      font-weight: 600;
      color: var(--color-text-primary);
      margin-bottom: var(--space-2);
    }
    .state-card__desc {
      font-size: var(--font-size-sm, 13px);
      color: var(--color-text-secondary);
      line-height: 1.55;
    }

    /* ── AI Prompt ── */
    .ai-prompt-hint {
      font-size: var(--font-size-sm, 13px);
      color: var(--color-text-secondary);
      margin: 0 0 var(--space-3);
    }
    .ai-prompt-block {
      position: relative;
      background: #1a1d21;
      border-radius: var(--radius-md);
      overflow: hidden;
    }
    .ai-prompt-copy {
      position: absolute;
      top: 12px;
      right: 12px;
      background: rgba(255,255,255,0.12);
      color: #e5e7eb;
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: var(--radius-sm);
      padding: 4px 12px;
      font-size: var(--font-size-xs, 12px);
      cursor: pointer;
      transition: background 0.15s;
    }
    .ai-prompt-copy:hover { background: rgba(255,255,255,0.22); }
    .ai-prompt-body {
      background: transparent;
      color: #e5e7eb;
      font-family: 'Menlo', 'Courier New', monospace;
      font-size: var(--font-size-xs, 12px);
      line-height: 1.6;
      padding: 44px 16px 16px;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-word;
      margin: 0;
    }

    /* ── Related components ── */
    .related-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: var(--space-3);
    }
    .related-card {
      display: flex;
      flex-direction: column;
      gap: 4px;
      border: 1px solid var(--color-divider);
      border-radius: var(--radius-md);
      padding: var(--space-4);
      text-decoration: none;
      background: var(--color-stone-0);
      transition: border-color 0.15s, box-shadow 0.15s;
      cursor: pointer;
    }
    .related-card:hover {
      border-color: var(--color-primary-500);
      box-shadow: 0 2px 8px rgba(44,156,116,0.1);
    }
    .related-card__name {
      font-size: var(--font-size-base, 14px);
      font-weight: 600;
      color: var(--color-text-primary);
    }
    .related-card__selector {
      font-size: var(--font-size-2xs, 11px);
      color: var(--color-primary-500);
      font-family: monospace;
    }
    .related-card__desc {
      font-size: var(--font-size-xs, 12px);
      color: var(--color-text-secondary);
      line-height: 1.5;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    @media (max-width: 768px) {
      .code-panels {
        grid-template-columns: 1fr;
      }
      .overview-grid {
        grid-template-columns: 1fr;
      }
      .anatomy-container {
        grid-template-columns: 1fr;
      }
      .states-grid, .related-grid {
        grid-template-columns: 1fr;
      }
    }
  `],
})
export class DsComponentPageComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  toastSvc = inject(ToastService);
  private sub!: Subscription;

  demoToastActions: ToastAction[] = [
    { label: 'Action', keepOpen: true },
    { label: 'Action 2', keepOpen: true },
  ];

  undoAction = (): void => {
    this.toastSvc.show({ variant: 'success', message: 'Action undone.' });
  };

  entry: ComponentDocEntry | undefined;
  searchQuery = '';
  modalOpen = false;

  demoOptions = [
    { value: 'opt1', label: 'Option one' },
    { value: 'opt2', label: 'Option two' },
    { value: 'opt3', label: 'Option three' },
    { value: 'opt4', label: 'Option four' },
  ];

  demoTabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'details',  label: 'Details' },
    { id: 'history',  label: 'History' },
  ];
  activeTab = 'overview';

  demoTabsWithCounters = [
    { id: 'all',      label: 'All',      counter: 24 },
    { id: 'active',   label: 'Active',   counter: 12 },
    { id: 'archived', label: 'Archived', counter: 6  },
  ];
  activeTabCounter = 'all';

  // ── Sidebar Nav demo data ──
  demoNavItems = [
    { id: 'dashboard',   label: 'Dashboard',    icon: 'nav-overview'      as any, iconActive: 'nav-overview-active'      as any, active: true  },
    { id: 'documents',   label: 'Documents',    icon: 'documents'         as any, iconActive: 'documents-active'         as any, active: false, open: false, children: [
      { id: 'sub1', label: 'Client Docs', active: false },
      { id: 'sub2', label: 'Archived',    active: false },
    ]},
    { id: 'participants',label: 'Participants',  icon: 'nav-participants'  as any, iconActive: 'nav-participants-active'  as any, active: false },
    { id: 'permissions', label: 'Permissions',  icon: 'nav-permissions'   as any, iconActive: 'nav-permissions-active'  as any, active: false },
    { id: 'qa',          label: 'Q&A',          icon: 'nav-qa'            as any, iconActive: 'nav-qa-active'            as any, active: false },
    { id: 'settings',    label: 'Settings',     icon: 'nav-settings'      as any, iconActive: 'nav-settings-active'      as any, active: false },
  ];

  // ── Quick Access Menu demo data (matches the real product's shortcuts) ──
  demoQaItems = [
    { id: 'recent',      label: 'Recently viewed', icon: 'history'      as any, active: false },
    { id: 'uploaded',    label: 'Newly uploaded',  icon: 'upload'       as any, active: false },
    { id: 'unpublished', label: 'Unpublished',     icon: 'cross-circle' as any, active: false },
    { id: 'favorites',   label: 'Favorites',       icon: 'star'         as any, active: false },
  ];
  demoQaItemsActive = [
    { id: 'recent',      label: 'Recently viewed', icon: 'history'      as any, active: true  },
    { id: 'uploaded',    label: 'Newly uploaded',  icon: 'upload'       as any, active: false },
    { id: 'unpublished', label: 'Unpublished',     icon: 'cross-circle' as any, active: false },
    { id: 'favorites',   label: 'Favorites',       icon: 'star'         as any, active: false },
  ];

  /**
   * The VDR product's own left menu: sub-navigation as nested sub-items.
   * Two copies because fvdr-sidebar-nav writes `active`/`open` back onto the
   * array it is given, and the two examples must not fight over that state.
   */
  private static vdrNav(open: boolean): SidebarNavItem[] {
    return [
      { id: 'dashboard', label: 'Dashboard', icon: 'nav-overview' as any, iconActive: 'nav-overview-active' as any },
      { id: 'documents', label: 'Documents', icon: 'documents' as any, iconActive: 'documents-active' as any, children: [
        { id: 'all', label: 'All' },
        { id: 'notes', label: 'Notes' },
        { id: 'links', label: 'External links' },
        { id: 'signatures', label: 'Signatures' },
      ]},
      { id: 'ai', label: 'AI Assistant', icon: 'ideon-default' as any, iconActive: 'ideon' as any },
      { id: 'ddc', label: 'Due diligence checklist', icon: 'nav-checklist' as any, iconActive: 'nav-checklist' as any },
      { id: 'participants', label: 'Participants', icon: 'users-groups' as any, iconActive: 'users-groups-active' as any },
      { id: 'permissions', label: 'Permissions', icon: 'nav-permissions' as any, iconActive: 'nav-permissions-active' as any },
      { id: 'qa', label: 'Q&A', icon: 'nav-qa' as any, iconActive: 'nav-qa-active' as any },
      { id: 'reports', label: 'Reports', icon: 'nav-reports' as any, iconActive: 'nav-reports-active' as any, active: open, open, children: [
        { id: 'activity-log', label: 'Activity log', active: open },
        { id: 'docs-overview', label: 'Documents overview' },
        { id: 'engagement', label: 'Engagement matrix' },
        { id: 'storage', label: 'Data storage' },
        { id: 'perm-log', label: 'Permissions log' },
        { id: 'subscriptions', label: 'Subscriptions' },
      ]},
      { id: 'settings', label: 'Settings', icon: 'nav-settings' as any, iconActive: 'nav-settings-active' as any, children: [
        { id: 'personal', label: 'Personal' },
        { id: 'project', label: 'Project' },
      ]},
      { id: 'archiving', label: 'Project archiving', icon: 'nav-archiving' as any, iconActive: 'nav-archiving-active' as any },
      { id: 'recycle', label: 'Recycle bin', icon: 'recycle-bin' as any, iconActive: 'recycle-bin-active' as any },
    ];
  }
  // Expanded example: Reports open with Activity log active.
  demoVdrNavItems = DsComponentPageComponent.vdrNav(true);
  // Collapsed example: same tree, Documents active.
  demoVdrNavItemsCollapsed = (() => {
    const items = DsComponentPageComponent.vdrNav(false);
    items[1].active = true;
    return items;
  })();

  // ── Project tree: branded root mark, open on first render ──
  demoProjectTree = [
    {
      id: 'project', label: 'Nike', mark: 'NI', expanded: true,
      children: [
        { id: 'f1', label: '1 ODM intellectual property', fileType: 'folder-colored' as any,
          children: [{ id: 'd1', label: 'Guidelines.pdf', fileType: 'pdf' as any }] },
        { id: 'f2', label: '2 Intellectual property', fileType: 'folder-colored' as any },
      ],
    },
  ];

  // ── Group tree with checkboxes ──
  demoGroupTree = [
    { id: 'admins', label: 'Administrators', icon: 'group' as any, checked: true },
    { id: 'buyers', label: 'Buyers', icon: 'group' as any },
  ];

  // ── Count-only quick-access shortcuts (Q&A) ──
  demoQaCounts = [
    { id: 'all',       label: 'All',             count: 20, active: true },
    { id: 'action',    label: 'Action required', count: 2 },
    { id: 'assigned',  label: 'Assigned',        count: 6 },
    { id: 'unanswered',label: 'Unanswered',      count: 10 },
  ];

  // ── Radio demo data ──
  demoRadioOptions = [
    { value: 'a', label: 'Option A' },
    { value: 'b', label: 'Option B' },
    { value: 'c', label: 'Option C', disabled: true },
  ];
  demoRadioValue = 'a';

  // ── Segment demo data ──
  demoSeg2 = [
    { id: '1', label: 'Label' },
    { id: '2', label: 'Label' },
  ];
  demoSeg2Value = '1';

  demoSegmentItems = [
    { id: '1', label: 'Label' },
    { id: '2', label: 'Label' },
    { id: '3', label: 'Label' },
  ];
  demoSegmentValue = '1';

  demoSegmentItems4 = [
    { id: '1', label: 'Label' },
    { id: '2', label: 'Label' },
    { id: '3', label: 'Label' },
    { id: '4', label: 'Label' },
  ];
  demoSegmentValue4 = '1';

  // ── Table segment demo data ──
  demoTableSegIconLabel = [
    { id: '1', icon: 'overview'  as const, label: 'Label' },
    { id: '2', icon: 'filter'    as const, label: 'Label' },
    { id: '3', icon: 'folder'    as const, label: 'Label' },
  ];
  demoTableSegValue  = '1';
  demoTableSegValue5 = '1';
  demoTableSegValue7 = '1';

  demoTableSegLabel = [
    { id: '1', label: 'Label' },
    { id: '2', label: 'Label' },
    { id: '3', label: 'Label' },
  ];
  demoTableSegValue2  = '1';
  demoTableSegMiddle  = '2';

  demoTableSegCounter = [
    { id: '1', label: 'Label', count: 24 },
    { id: '2', label: 'Label', count: 4  },
    { id: '3', label: 'Label', count: 20 },
  ];
  demoTableSegValue3 = '1';
  demoTableSegValue6 = '1';

  demoTableSegIconOnly = [
    { id: '1', icon: 'sort'     as const },
    { id: '2', icon: 'filter'   as const },
    { id: '3', icon: 'edit'     as const },
  ];
  demoTableSegValue4 = '1';

  // ── Multiselect demo data ──
  demoMultiselectOptions = [
    { value: 'ua', label: 'Ukraine' },
    { value: 'us', label: 'United States' },
    { value: 'gb', label: 'United Kingdom' },
    { value: 'de', label: 'Germany' },
    { value: 'fr', label: 'France' },
    { value: 'pl', label: 'Poland' },
  ];
  demoMultiselectValues: string[] = [];
  demoMultiselectPreselected = ['ua', 'de'];

  // ── Droplist demo data ──
  demoDroplistItems = [
    { id: 'edit',   label: 'Edit',   icon: 'edit'  as any, rightText: '⌘E' },
    { id: 'copy',   label: 'Copy',   icon: 'link'  as any, rightText: '⌘C' },
    { id: 'share',  label: 'Share',  icon: 'share' as any, dividerAfter: true },
    { id: 'delete', label: 'Delete', icon: 'trash' as any, variant: 'danger' as any },
  ];

  demoDroplistTextOnly = [
    { id: 'newest',   label: 'Newest first' },
    { id: 'oldest',   label: 'Oldest first' },
    { id: 'alpha',    label: 'Alphabetical', dividerAfter: true },
    { id: 'manual',   label: 'Manual order' },
  ];

  demoDroplistBadges = [
    { id: 'inbox',     label: 'Inbox',     icon: 'home'      as any, badge: 12 },
    { id: 'pending',   label: 'Pending',   icon: 'clock'     as any, badge: 4  },
    { id: 'drafts',    label: 'Drafts',    icon: 'documents' as any, badge: 2  },
    { id: 'archived',  label: 'Archived',  icon: 'folder'    as any },
  ];

  demoDroplistStates = [
    { id: 'active-item', label: 'Active (selected)', icon: 'check-circle' as any },
    { id: 'normal',      label: 'Normal item',       icon: 'edit'         as any },
    { id: 'disabled',    label: 'Disabled item',     icon: 'lock-close'   as any, disabled: true },
    { id: 'sep',         label: 'Separator below',   icon: 'link'         as any, dividerAfter: true },
    { id: 'danger',      label: 'Danger / Delete',   icon: 'trash'        as any, variant: 'danger' as any },
  ];

  demoDroplistActions = [
    { id: 'upload',   label: 'Upload file',       icon: 'upload'    as any },
    { id: 'create',   label: 'Create folder',     icon: 'add-circle' as any },
    { id: 'import',   label: 'Import from URL',   icon: 'link'      as any, dividerAfter: true },
    { id: 'settings', label: 'Folder settings',   icon: 'settings'  as any },
    { id: 'remove',   label: 'Remove folder',     icon: 'trash'     as any, variant: 'danger' as any },
  ];

  demoDroplistCascade = [
    { id: 'move',   label: 'Move to',  icon: 'folder'  as any, children: [
      { id: 'inbox',    label: 'Inbox',    icon: 'home'      as any },
      { id: 'archive',  label: 'Archive',  icon: 'folder'    as any },
      { id: 'trash',    label: 'Trash',    icon: 'trash'     as any, variant: 'danger' as any },
    ]},
    { id: 'assign', label: 'Assign to', icon: 'sort'   as any, children: [
      { id: 'alice',  label: 'Alice Johnson' },
      { id: 'bob',    label: 'Bob Smith' },
      { id: 'carol',  label: 'Carol White' },
    ]},
    { id: 'label',  label: 'Add label', icon: 'edit'   as any, children: [
      { id: 'urgent',   label: 'Urgent',   },
      { id: 'review',   label: 'Needs review' },
      { id: 'approved', label: 'Approved' },
    ]},
    { id: 'copy',   label: 'Copy link', icon: 'link'   as any, rightText: '⌘C', dividerAfter: true },
    { id: 'delete', label: 'Delete',    icon: 'trash'  as any, variant: 'danger' as any },
  ];

  demoDroplistCheckboxItems = [
    { id: 'design',   label: 'Design',      icon: 'edit'      as any },
    { id: 'dev',      label: 'Development', icon: 'settings'  as any },
    { id: 'qa',       label: 'QA',          icon: 'check-circle' as any },
    { id: 'pm',       label: 'Management',  icon: 'sort'      as any },
    { id: 'support',  label: 'Support',     icon: 'chat'      as any, dividerAfter: true },
    { id: 'archived', label: 'Archived',    icon: 'folder'    as any, disabled: true },
  ];
  demoDroplistChecked: string[] = ['design', 'qa'];

  demoDroplistDescriptions = [
    { id: 'single', label: 'Single select item label', description: 'Lorem ipsum dolor sit amet consectetur.' },
    { id: 'multi',  label: 'Multi select item label',  description: 'Short helper text for this option.' },
    { id: 'active', label: 'Selected item label',      description: 'This one is currently active.',      dividerAfter: true },
    { id: 'plain',  label: 'Plain item without description' },
  ];

  demoOptionsLong = [
    { value: 'au', label: 'Australia' },
    { value: 'ca', label: 'Canada' },
    { value: 'de', label: 'Germany' },
    { value: 'fr', label: 'France' },
    { value: 'gb', label: 'United Kingdom' },
    { value: 'jp', label: 'Japan' },
    { value: 'nl', label: 'Netherlands' },
    { value: 'pl', label: 'Poland' },
    { value: 'us', label: 'United States' },
    { value: 'ua', label: 'Ukraine' },
  ];

  demoOptionsGrouped = [
    { value: 'admin',  label: 'Admin',     group: 'Management' },
    { value: 'owner',  label: 'Owner',     group: 'Management' },
    { value: 'editor', label: 'Editor',    group: 'Collaborators' },
    { value: 'viewer', label: 'Viewer',    group: 'Collaborators' },
    { value: 'guest',  label: 'Guest',     group: 'Collaborators' },
    { value: 'none',   label: 'No access', group: 'Other' },
  ];

  // ── Timezone dropdown demo data ──
  demoTimezoneOptions = [
    { value: 'America/New_York',    label: 'New York',     sublabel: 'UTC−5',    group: 'Americas', aliases: ['Eastern', 'Toronto', 'Boston'] },
    { value: 'America/Chicago',     label: 'Chicago',      sublabel: 'UTC−6',    group: 'Americas', aliases: ['Central', 'Dallas', 'Houston'] },
    { value: 'America/Los_Angeles', label: 'Los Angeles',  sublabel: 'UTC−8',    group: 'Americas', aliases: ['Pacific', 'San Francisco', 'Seattle'] },
    { value: 'America/Sao_Paulo',   label: 'São Paulo',    sublabel: 'UTC−3',    group: 'Americas', aliases: ['Brazil', 'Rio'] },
    { value: 'Europe/London',       label: 'London',       sublabel: 'UTC±0',    group: 'Europe',   aliases: ['UK', 'Dublin', 'Lisbon'] },
    { value: 'Europe/Paris',        label: 'Paris',        sublabel: 'UTC+1',    group: 'Europe',   aliases: ['CET', 'Berlin', 'Rome', 'Madrid'] },
    { value: 'Europe/Kyiv',         label: 'Kyiv',         sublabel: 'UTC+2',    group: 'Europe',   aliases: ['Ukraine', 'Kiev', 'EET'], badge: 'Auto-detected' },
    { value: 'Europe/Moscow',       label: 'Moscow',       sublabel: 'UTC+3',    group: 'Europe',   aliases: ['Russia', 'Istanbul'] },
    { value: 'Asia/Dubai',          label: 'Dubai',        sublabel: 'UTC+4',    group: 'Asia',     aliases: ['UAE', 'Abu Dhabi'] },
    { value: 'Asia/Kolkata',        label: 'Kolkata',      sublabel: 'UTC+5:30', group: 'Asia',     aliases: ['India', 'Mumbai', 'IST'] },
    { value: 'Asia/Singapore',      label: 'Singapore',    sublabel: 'UTC+8',    group: 'Asia',     aliases: ['SGT', 'Beijing', 'Shanghai', 'Hong Kong'] },
    { value: 'Asia/Tokyo',          label: 'Tokyo',        sublabel: 'UTC+9',    group: 'Asia',     aliases: ['Japan', 'Seoul', 'Osaka'] },
    { value: 'Australia/Sydney',    label: 'Sydney',       sublabel: 'UTC+10',   group: 'Asia',     aliases: ['Australia', 'Melbourne'] },
    { value: 'Africa/Lagos',        label: 'Lagos',        sublabel: 'UTC+1',    group: 'Africa',   aliases: ['Nigeria', 'West Africa'] },
    { value: 'Africa/Cairo',        label: 'Cairo',        sublabel: 'UTC+2',    group: 'Africa',   aliases: ['Egypt'] },
  ];
  selectedTimezone = '';
  onTimezoneAutoDetected() { this.selectedTimezone = 'Europe/Kyiv'; }

  // ── Plan icon demo data ──
  planNames: FvdrPlanName[] = FVDR_PLAN_NAMES;
  planLabel(name: string): string {
    return name.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  // ── Table demo data ──
  demoTableCols = [
    { key: 'name',   label: 'Name',   sortable: true },
    { key: 'role',   label: 'Role',   sortable: true },
    { key: 'status', label: 'Status' },
    { key: 'date',   label: 'Date',   sortable: true, align: 'right' as any },
  ];
  demoTableData = [
    { name: 'Alice Johnson', role: 'Admin',  status: 'Active',   date: '2026-01-15' },
    { name: 'Bob Smith',     role: 'Editor', status: 'Pending',  date: '2026-02-01' },
    { name: 'Carol White',   role: 'Viewer', status: 'Inactive', date: '2026-03-10' },
    { name: 'Dan Brown',     role: 'Editor', status: 'Active',   date: '2026-03-12' },
  ];

  // ── Tree demo data ──
  demoTreeNodes = [
    {
      id: 'docs', label: 'Documents', icon: 'folder' as any,
      children: [
        { id: 'contracts', label: 'Contracts', icon: 'folder' as any,
          children: [
            { id: 'c1', label: 'Contract_2026.pdf' },
            { id: 'c2', label: 'NDA_signed.pdf' },
          ]
        },
        { id: 'reports', label: 'Reports', icon: 'folder' as any,
          children: [{ id: 'r1', label: 'Q1_report.xlsx' }]
        },
      ]
    },
    { id: 'settings', label: 'Settings', icon: 'settings' as any },
  ];

  // ── Stepper / Range bindings ──
  demoStepperVal = 3;
  demoRangeVal = 40;


  // ── Header demo data ──
  demoHeaderNav = [
    { id: 'overview', label: 'Overview', icon: 'nav-overview' as any },
    { id: 'documents', label: 'Documents', icon: 'documents' as any },
    { id: 'settings',  label: 'Settings',  icon: 'nav-settings' as any },
  ];
  demoHeaderActions = [
    { id: 'bell',   icon: 'bell' as any,   badge: 3 },
    { id: 'search', icon: 'search' as any },
  ];

  onAskIdeon(): void {
    this.toastSvc.show({ variant: 'info', message: 'Ideon would open here' });
  }

  demoHeaderBreadcrumbs = [
    { id: 'settings', label: 'Settings' },
    { id: 'api-keys', label: 'API Keys' },
  ];

  // ── Search binding ──
  demoSearchValue = '';

  // ── Datepicker binding ──
  demoDate: Date | undefined;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  get componentId(): string { return this.entry?.id ?? ''; }

  get filteredRegistry(): ComponentDocEntry[] {
    if (!this.searchQuery.trim()) return DS_REGISTRY;
    const q = this.searchQuery.toLowerCase();
    return DS_REGISTRY.filter(e =>
      e.name.toLowerCase().includes(q) ||
      e.selector.toLowerCase().includes(q) ||
      e.category.toLowerCase().includes(q)
    );
  }

  /** Cached per search query: a fresh array on every change detection made *ngFor
   *  rebuild the whole sidebar on each mouse event, so clicks landed on removed buttons. */
  private groupedCache: { query: string; groups: SidebarGroup[] } | null = null;

  get groupedRegistry(): SidebarGroup[] {
    if (this.groupedCache?.query !== this.searchQuery) {
      const registry = this.filteredRegistry;
      this.groupedCache = {
        query: this.searchQuery,
        groups: DS_CATEGORIES
          .map(cat => ({ category: cat, items: registry.filter(e => e.category === cat.id) }))
          .filter(g => g.items.length > 0),
      };
    }
    return this.groupedCache.groups;
  }

  byCategory(_: number, g: SidebarGroup): string { return g.category.id; }
  byEntry(_: number, e: ComponentDocEntry): string { return e.id; }

  ngOnInit(): void {
    this.initFloatingPanelItems();
    this.sub = this.route.paramMap.subscribe(params => {
      const id = params.get('id') ?? '';
      this.entry = DS_REGISTRY.find(e => e.id === id);
      if (!this.entry) { this.router.navigate(['/ds']); return; }
      // The page reuses this component between /ds/:id routes — start each one at the top
      this.host.nativeElement.querySelector('.doc-main')?.scrollTo(0, 0);
    });
  }

  ngOnDestroy(): void { this.sub?.unsubscribe(); }

  navigate(id: string): void { this.router.navigate(['/ds', id]); }

  copy(text: string): void {
    navigator.clipboard.writeText(text).then(() => {
      this.toastSvc.show({ variant: 'success', title: 'Copied!', message: 'Content copied to clipboard.' });
    });
  }

  // ── AI Assistant section demo state ──
  readonly aiDemoSteps: AiStep[] = [
    { id: 's1', label: 'Reading the request',   kind: 'thought', done: true },
    { id: 's2', label: 'Searching documents',   kind: 'thought', detail: 'scope: /Financials', done: true },
    { id: 's3', label: 'Found 6 results',       kind: 'result',  detail: '4 signed · 2 unsigned', done: true },
    { id: 's4', label: 'Checking permissions',  kind: 'thought', done: true },
  ];
  aiStepsExpanded = false;
  aiRating: AiRating = null;

  readonly aiDocs: AiDocRef[] = [
    { id: 'd1', name: '4.1 Master Services Agreement.pdf', type: 'pdf', folderPath: '4 ACME Inc.', index: '4.1', size: '1.2 MB', page: 12, status: '0/2 signed', statusVariant: 'error' },
    { id: 'd2', name: '4.5 Board resolution — dividend.pdf', type: 'pdf', folderPath: '4 ACME Inc.', index: '4.5', size: '318 KB', status: '0/3 signed', statusVariant: 'error' },
    { id: 'd3', name: '5.3 Cooperative bylaws.pdf', type: 'pdf', folderPath: '5 ACME Cooperative', index: '5.3', size: '742 KB', status: '1/2 signed', statusVariant: 'warning' },
    { id: 'd4', name: 'FY23 Audit.xlsx', type: 'xls', folderPath: '2 Intellectual property', index: '2.7', size: '4.1 MB', status: 'signed', statusVariant: 'success' },
  ];

  readonly aiSummaryGroups: AiSummaryGroup[] = [
    {
      title: '4 ACME Inc.',
      points: [
        { text: 'The services agreement auto-renews for 12 months unless cancelled 60 days ahead.', source: this.aiDocsRef('d1', 4) },
        { text: 'Two signatures are still outstanding on the master agreement.', source: this.aiDocsRef('d1', 12) },
      ],
    },
    {
      title: '5 ACME Cooperative',
      points: [
        { text: 'Bylaws cap any single member\'s holding at 15% of voting rights.', source: this.aiDocsRef('d3', 7) },
      ],
    },
  ];

  readonly aiReportSections: AiReportSection[] = [
    {
      heading: 'Corporate structure',
      findings: [
        { text: 'Two subsidiaries have no filed board resolutions for the 2023 dividend.', severity: 'high', sources: [this.aiDocsRef('d2')] },
        { text: 'Shareholder register matches the cap table as of Feb 2026.', severity: 'low', sources: [this.aiDocsRef('d4')] },
      ],
    },
    {
      heading: 'Contracts',
      findings: [
        { text: 'The master services agreement auto-renews and was never counter-signed.', severity: 'high', sources: [this.aiDocsRef('d1', 12)] },
        { text: 'Three supplier contracts expire within 90 days of closing.', severity: 'medium', sources: [this.aiDocsRef('d3')] },
      ],
    },
  ];

  readonly aiMarkdownSample = [
    'Three contracts in **/Legal** are still unsigned. The oldest has been outstanding since March.',
    '',
    '## What is missing',
    '',
    '1. Master Services Agreement — 2 of 2 signatures',
    '2. Board resolution — 3 of 3 signatures',
    '3. Cooperative bylaws — 1 of 2 signatures',
    '',
    '| Document | Folder | Signatures |',
    '| --- | --- | --- |',
    '| Master Services Agreement | 4 ACME Inc. | 0/2 |',
    '| Board resolution | 4 ACME Inc. | 0/3 |',
    '| Cooperative bylaws | 5 ACME Cooperative | 1/2 |',
    '',
    '> Signature status comes from the room index, not from the file contents.',
    '',
    'Ask me to `draft a chase email` and I will use the counterparty contacts on file.',
  ].join('\n');

  readonly aiTranscript: AiChatMessage[] = [
    { id: 'm1', role: 'user', text: 'Which contracts are still missing signatures?' },
    {
      id: 'm2',
      role: 'assistant',
      text: 'Three contracts are unsigned. The oldest has been outstanding since March.',
      steps: [
        { id: 's1', label: 'Searching documents', kind: 'thought', detail: 'scope: whole room', done: true },
        { id: 's2', label: 'Found 3 results', kind: 'result', detail: 'all in /Legal', done: true },
      ],
      thoughtMs: 3400,
      done: true,
      sources: [this.aiDocsRef('d1', 12), this.aiDocsRef('d2'), this.aiDocsRef('d3', 7)],
      hiddenCount: 2,
    },
  ];

  readonly aiThreads: AiThread[] = [
    { id: 't1', title: 'Unsigned contracts sweep', lastMessagePreview: 'Three contracts in /Legal are still unsigned.', updatedAt: 'Today', pinned: true },
    { id: 't2', title: 'FY23 revenue summary', lastMessagePreview: 'Revenue grew 18% year on year, driven by…', updatedAt: 'Today' },
    { id: 't3', title: 'Due diligence report draft', lastMessagePreview: 'Corporate structure · Contracts · Employment', updatedAt: 'Yesterday' },
    { id: 't4', title: 'Missing NDAs', lastMessagePreview: 'Two counterparties have no NDA on file.', updatedAt: '2 Mar' },
  ];

  // ── Approved chat composition (Figma V1.1) ──
  aiAppHistory = true;
  aiAppActive = 'a2';
  readonly aiAppThreads: AiThread[] = [
    { id: 'a1', title: 'Open Q&A questions – Project Atlas', updatedAt: 'Today', pinned: true },
    { id: 'a2', title: 'What was our revenue growth in FY2025?', updatedAt: 'Today' },
    { id: 'a3', title: 'Key Financial Highlights', updatedAt: 'Today' },
    { id: 'a4', title: 'Change of control clauses in customer contracts', updatedAt: 'Today' },
    { id: 'a5', title: 'Pending litigation and contingent liabilities', updatedAt: 'Today' },
    { id: 'a6', title: 'EBITDA adjustments: FY2023 vs FY2025', updatedAt: 'Today' },
  ];
  readonly aiAppMessages: AiChatMessage[] = [
    { id: 'q1', role: 'user', text: 'What was our revenue growth in FY2025 and what drove it?' },
    {
      id: 'r1', role: 'assistant', text: 'FY2025 revenue was $448M.',
      steps: [
        { id: 'x1', label: 'Reading the question', kind: 'thought', done: true },
        { id: 'x2', label: 'Searching 1. Financial', kind: 'thought', detail: '128 files', done: true },
        { id: 'x3', label: 'Reading 2 documents', kind: 'thought', done: true },
        { id: 'x4', label: 'Writing the answer', kind: 'result', done: true },
      ],
      thoughtMs: 34000, done: true, timeLabel: '1 minute ago',
      followUps: ['Break down revenue by region', 'Show the full P&L'],
      sources: [this.aiDocsRef('d1', 14), this.aiDocsRef('d4')],
    },
  ];

  aiToolExpanded = false;
  aiSourcesExpanded = false;
  aiPanelMode: AiPanelMode = 'sidebar';
  aiFeedbackOpen = false;
  aiThreadActive = 't1';

  /** Demo helper — a citation to one of the sample docs, optionally at a page. */
  private aiDocsRef(id: string, page?: number): AiDocRef {
    const base = [
      { id: 'd1', name: '4.1 Master Services Agreement.pdf', type: 'pdf' as const },
      { id: 'd2', name: '4.5 Board resolution — dividend.pdf', type: 'pdf' as const },
      { id: 'd3', name: '5.3 Cooperative bylaws.pdf', type: 'pdf' as const },
      { id: 'd4', name: 'FY23 Audit.xlsx', type: 'xls' as const },
    ].find(d => d.id === id)!;
    return { ...base, page };
  }

  onAiDoc(doc: AiDocRef): void {
    this.toastSvc.show({ variant: 'info', message: `Would open ${doc.name}` });
  }

  onAiFolder(path: string): void {
    this.toastSvc.show({ variant: 'info', message: `Would open ${path}` });
  }

  onAiFeedback(feedback: AiFeedback): void {
    this.aiFeedbackOpen = false;
    this.toastSvc.show({
      variant: feedback.securityReport ? 'warning' : 'success',
      message: feedback.securityReport ? 'Routed to the access review team' : `Feedback recorded: ${feedback.reason}`,
    });
  }

  onAiPrompt(prompt: string): void {
    this.toastSvc.show({ variant: 'info', title: 'Prompt sent', message: prompt });
  }

  // ── Smart Search / Doc Info Card / AI Overview demo data ──
  demoSmartAnatomy = '';
  demoSmartQuery = '';
  readonly demoSmartRecents = ['NDA Acme', 'Board minutes 2023'];
  readonly demoSmartPrompts = ['Which contracts expire this year?', 'Summarise the FY23 audit', 'Find unsigned agreements'];
  private readonly demoSmartDocs: SmartSearchResult[] = [
    { id: 'd1', name: 'Asset Purchase Agreement.pdf', type: 'pdf', index: '5.5.3' },
    { id: 'd2', name: 'Asset register FY23.xlsx', type: 'xls', index: '3.2.1' },
    { id: 'd3', name: 'Assignment of IP rights.doc', type: 'doc', index: '2.4' },
    { id: 'd4', name: 'NDA — Acme.pdf', type: 'pdf', index: '5.1' },
    { id: 'd5', name: 'Mutual NDA (Standalone).pdf', type: 'pdf', index: '5.2' },
    { id: 'd6', name: 'Board Minutes 2023-11.doc', type: 'doc', index: '1.3' },
    { id: 'd7', name: 'Master Services Agreement.pdf', type: 'pdf', index: '4.1' },
    { id: 'd8', name: 'Shareholders Agreement.pdf', type: 'pdf', index: '1.1' },
  ];
  get demoSmartMatches(): SmartSearchResult[] {
    const q = this.demoSmartQuery.trim().toLowerCase();
    return q ? this.demoSmartDocs.filter(d => d.name.toLowerCase().includes(q)) : [];
  }
  onSmartPick(r: SmartSearchResult): void {
    this.toastSvc.show({ variant: 'info', message: `Would open ${r.index ? r.index + ' ' : ''}${r.name}` });
  }

  readonly demoDocFields: DocInfoField[] = [
    { label: 'Added on:', value: 'Apr 4, 2023' },
    { label: 'Size:', value: '2.4 MB' },
    { label: 'Pages:', value: '40' },
    { label: 'ID:', value: '5.5.3' },
  ];
  readonly demoDocFieldsXls: DocInfoField[] = [
    { label: 'Added on:', value: 'Jan 12, 2024' },
    { label: 'Size:', value: '860 KB' },
    { label: 'ID:', value: '3.2.1' },
  ];
  demoDocHover = false;

  aiOverviewCollapsed = false;
  aiOverviewRating: AiRating = null;
  aiOverviewFollowUp = '';

  demoAiStats: AiStat[] = [
    { label: 'Total sign-ins', value: '63' },
    { label: 'Active users', value: '8', note: 'of 50 (16 %)' },
    { label: 'Documents viewed', value: '214', note: 'across 6 folders' },
    { label: 'Downloads', value: '23', note: '+9 vs last week' },
  ];
  demoAiBars: AiBarItem[] = [
    { label: 'Bidder A', value: 860, display: '14 h 20 m' },
    { label: 'Bidder B', value: 510, display: '8 h 30 m' },
    { label: 'Bidder D', value: 290, display: '4 h 50 m' },
    { label: 'Bidder C', value: 40,  display: '40 m' },
  ];
  demoAiPeople: AiPersonRow[] = [
    { id: 'p1', name: 'Olivia Bennett',  email: 'o.bennett@northbridge.com', initials: 'OB', group: 'Bidder A', when: 'Sep 26, 2026 · 07:20' },
    { id: 'p2', name: 'Marcus Chen',     email: 'm.chen@northbridge.com',    initials: 'MC', group: 'Bidder A', when: 'Sep 25, 2026 · 18:02' },
    { id: 'p3', name: 'Sofia Alvarez',   email: 's.alvarez@helixcap.com',    initials: 'SA', group: 'Bidder B', when: 'Sep 25, 2026 · 11:47' },
    { id: 'p4', name: 'Daniel Okafor',   email: 'd.okafor@helixcap.com',     initials: 'DO', group: 'Bidder B', when: 'Sep 24, 2026 · 16:15' },
    { id: 'p5', name: 'Hannah Weber',    email: 'h.weber@stonegate.eu',      initials: 'HW', group: 'Bidder D', when: 'Sep 24, 2026 · 09:31' },
    { id: 'p6', name: 'James Whitfield', email: 'j.whitfield@stonegate.eu',  initials: 'JW', group: 'Bidder D', when: 'Sep 23, 2026 · 14:08' },
    { id: 'p7', name: 'Priya Raman',     email: 'p.raman@acme-legal.com',    initials: 'PR', group: 'Advisors', when: 'Sep 22, 2026 · 10:54' },
  ];

  /** Registry figmaNode is a DS-library node id, or a full URL for nodes in other files. */
  figmaUrl(node: string): string {
    return node.startsWith('http')
      ? node
      : 'https://www.figma.com/design/liyNDiFf1piO8SQmHNKoeU/FVDR---Design-System?node-id=' + node;
  }

  statusClass(status: ComponentStatus): string {
    return { stable: 'status--stable', beta: 'status--beta', planned: 'status--planned', deprecated: 'status--deprecated' }[status];
  }

  categoryLabel(cat: ComponentCategory): string {
    return DS_CATEGORIES.find(c => c.id === cat)?.label ?? cat;
  }

  isColorToken(value: string): boolean {
    return value.startsWith('#') || value.startsWith('rgb');
  }

  getEntryById(id: string): ComponentDocEntry | undefined {
    return DS_REGISTRY.find(e => e.id === id);
  }

  // ── Floating Panel demo icons (SVG path d= values, 16×16 viewBox) ──────────
  private readonly FP_SEARCH  = 'M11.0057 9.80503H10.3734L10.1492 9.58891C10.9337 8.67639 11.4059 7.49171 11.4059 6.20297C11.4059 3.32933 9.07662 1 6.20297 1C3.32933 1 1 3.32933 1 6.20297C1 9.07662 3.32933 11.4059 6.20297 11.4059C7.49171 11.4059 8.67639 10.9337 9.58891 10.1492L9.80503 10.3734V11.0057L13.8073 15L15 13.8073L11.0057 9.80503ZM6.20297 9.80503C4.20983 9.80503 2.60091 8.19611 2.60091 6.20297C2.60091 4.20983 4.20983 2.60091 6.20297 2.60091C8.19611 2.60091 9.80503 4.20983 9.80503 6.20297C9.80503 8.19611 8.19611 9.80503 6.20297 9.80503Z';
  private readonly FP_SPARKLE = 'M8 1L9.25 6.75L15 8L9.25 9.25L8 15L6.75 9.25L1 8L6.75 6.75L8 1Z';
  private readonly FP_COMMENT = 'M1 1H15V12H4L1 15V1ZM3 3V11L4.5 9.5H13V3H3ZM5 6H11V8H5V6Z';
  private readonly FP_INFO    = 'M0 8C0 3.584 3.576 0 7.992 0C12.416 0 16 3.584 16 8C16 12.416 12.416 16 7.992 16C3.576 16 0 12.416 0 8ZM1.6 8C1.6 11.536 4.464 14.4 8 14.4C11.536 14.4 14.4 11.536 14.4 8C14.4 4.464 11.536 1.6 8 1.6C4.464 1.6 1.6 4.464 1.6 8ZM8.80078 5.6H7.20078L7.20078 4L8.80078 4V5.6ZM8.80078 12H7.20078L7.20078 7.2H8.80078V12Z';

  demoFloatingPanelItems: FloatingPanelItem[] = [];
  demoFpActiveId = '';

  // ── AI V1.1 demos (scope picker, sources panel) ──
  readonly demoScopeTree: AiScopeNode[] = [
    { id: 'f1', name: '1. Financial', type: 'folder', children: [
      { id: 'd11', name: '1.1 Audited financial statements FY2025.pdf', type: 'pdf', path: '1. Financial' },
      { id: 'd12', name: '1.2 Management accounts Q3 2026.xlsx', type: 'xls', path: '1. Financial' },
      { id: 'd13', name: '1.3 Revenue by channel FY2025.xlsx', type: 'xls', path: '1. Financial' },
    ] },
    { id: 'f2', name: '2. Legal', type: 'folder', children: [
      { id: 'd21', name: '2.1 SPA.pdf', type: 'pdf', path: '2. Legal' },
      { id: 'd22', name: '2.2 Supplier agreements summary.xlsx', type: 'xls', path: '2. Legal' },
    ] },
    { id: 'f3', name: '3. Commercial', type: 'folder', children: [
      { id: 'd31', name: '3.1 Europe pricing review.pdf', type: 'pdf', path: '3. Commercial' },
      { id: 'd32', name: '3.2 Wholesale contracts overview.docx', type: 'doc', path: '3. Commercial' },
    ] },
    { id: 'f5', name: '5. Management', type: 'folder', children: [
      { id: 'd51', name: '5.1 Board minutes Oct 2026.pdf', type: 'pdf', path: '5. Management' },
      { id: 'd52', name: '5.2 Management presentation.pptx', type: 'ppt', path: '5. Management' },
    ] },
  ];
  demoScopeIds: string[] = ['f1', 'd31'];
  demoScopeLabel = 'Answers are limited to 1 folder and 1 file (4 documents)';
  demoScopeDialog = false;
  onDemoScope(sel: AiScopeSelection): void {
    this.demoScopeIds = sel.ids;
    const part = (k: number, w: string) => k ? `${k} ${w}${k === 1 ? '' : 's'}` : '';
    this.demoScopeLabel = sel.ids.length
      ? `Answers are limited to ${[part(sel.folders, 'folder'), part(sel.files, 'file')].filter(Boolean).join(' and ')} (${sel.documents} documents)`
      : 'Answers use all files and folders';
  }

  demoSourcesOpen = true;
  private srcDoc = (id: string, name: string, type: AiDocRef['type']): AiDocRef => ({ id, name, type });
  readonly demoSourceFolders: AiSourceFolder[] = [
    { name: '1. Financial', files: [
      { doc: this.srcDoc('d11', '1.1 Audited financial statements FY2025.pdf', 'pdf'), locator: 'Page 14, 18', citations: [1, 2] },
      { doc: this.srcDoc('d12', '1.2 Management accounts Q3 2026.xlsx', 'xls'), locator: 'Sheet “Revenue”', citations: [3] },
      { doc: this.srcDoc('d13', '1.3 Revenue by channel FY2025.xlsx', 'xls'), locator: 'Sheets “DTC”, “Wholesale”, “Europe”', citations: [4, 5, 6] },
    ] },
    { name: '3. Commercial', files: [
      { doc: this.srcDoc('d31', '3.1 Europe pricing review.pdf', 'pdf'), locator: 'Section 2 · Pages 9–10', citations: [7, 8], version: 'v2' },
      { doc: this.srcDoc('d32', '3.2 Wholesale contracts overview.docx', 'doc'), locator: 'Section 4 · Page 12', citations: [9] },
    ] },
    { name: '5. Management', files: [
      { doc: this.srcDoc('d51', '5.1 Board minutes Oct 2026.pdf', 'pdf'), locator: 'Page 6', citations: [10] },
      { doc: this.srcDoc('d52', '5.2 Management presentation.pptx', 'ppt'), locator: 'Slide 18', citations: [11] },
    ] },
  ];
  readonly demoSourceQuestions: AiSourceQuestion[] = [
    { question: 'What was our revenue growth in FY2025 and what drove it?', citations: [
      { n: 1, doc: this.srcDoc('d11', '1.1 Audited financial statements FY2025.pdf', 'pdf'), locator: 'Page 14' },
      { n: 2, doc: this.srcDoc('d13', '1.3 Revenue by channel FY2025.xlsx', 'xls'), locator: 'Sheet “DTC”' },
      { n: 3, doc: this.srcDoc('d31', '3.1 Europe pricing review.pdf', 'pdf'), locator: 'Section 2 · Page 9',
        quote: 'Europe net revenue grew 9%, of which 4 pts came from list price increases implemented in March 2025…' },
      { n: 4, doc: this.srcDoc('d51', '5.1 Board minutes Oct 2026.pdf', 'pdf'), locator: 'Page 6' },
      { n: 5, doc: this.srcDoc('d12', '1.2 Management accounts Q3 2026.xlsx', 'xls'), locator: 'Sheet “Revenue”' },
    ] },
    { question: 'Break down DTC growth by region', citations: [
      { n: 6, doc: this.srcDoc('d13', '1.3 Revenue by channel FY2025.xlsx', 'xls'), locator: 'Sheet “Europe”' },
      { n: 7, doc: this.srcDoc('d31', '3.1 Europe pricing review.pdf', 'pdf'), locator: 'Page 10' },
      { n: 8, doc: this.srcDoc('d32', '3.2 Wholesale contracts overview.docx', 'doc'), locator: 'Page 12' },
      { n: 9, doc: this.srcDoc('d52', '5.2 Management presentation.pptx', 'ppt'), locator: 'Slide 18' },
    ] },
    { question: 'Any one-off items in FY2025 revenue?', citations: [
      { n: 10, doc: this.srcDoc('d11', '1.1 Audited financial statements FY2025.pdf', 'pdf'), locator: 'Page 18' },
      { n: 11, doc: this.srcDoc('d51', '5.1 Board minutes Oct 2026.pdf', 'pdf'), locator: 'Page 6' },
    ] },
  ];

  // ── Drawer + Empty state demos ──
  readonly demoDrawerItems: { ref: string; name: string; status: string; variant: BadgeVariant }[] = [
    { ref: '1.1', name: 'Articles of incorporation and amendments', status: 'Matched',   variant: 'success' },
    { ref: '1.2', name: 'Shareholder register and cap table',      status: 'To review', variant: 'warning' },
    { ref: '1.3', name: 'Board minutes for the last 3 years',      status: 'Gap',       variant: 'error' },
    { ref: '1.4', name: 'Organisational chart',                    status: 'To review', variant: 'warning' },
    { ref: '1.5', name: 'List of subsidiaries',                    status: 'Matched',   variant: 'success' },
    { ref: '1.6', name: 'Material contracts over $1M',             status: 'To review', variant: 'warning' },
  ];
  demoDrawerIndex = 1;
  demoDrawerOpen = true;
  readonly emptyStateIllustrations = EMPTY_STATE_ILLUSTRATIONS;
  readonly badgeColors = BADGE_COLORS;
  readonly demoReadonlyText = 'Provide the board minutes for the last three financial years, including any written resolutions.\nRedacted copies are fine for the 2023 meetings.';
  readonly demoEmptySteps: EmptyStateStep[] = [
    { illustration: 'export-xls', title: 'Export',        text: 'Download index file ready for editing', actionLabel: 'Export', actionIcon: 'download' },
    { illustration: 'rename',     title: 'Add new names', text: 'Open index file and edit as required',   actionLabel: 'Edit',   actionIcon: 'edit' },
    { illustration: 'drop-xls',   title: 'Import',        text: 'Drag and drop index file onto page or',  actionLabel: 'Choose file', actionIcon: 'plus' },
  ];

  // ── Layout & navigation demos (breadcrumbs, card, headers, status button, bottom sheet) ──
  readonly demoBreadcrumbsShort: BreadcrumbItem[] = [
    { id: 'root', label: 'Project Nova' }, { id: 'legal', label: 'Legal' }, { id: 'contracts', label: 'Contracts' },
  ];
  readonly demoBreadcrumbsLong: BreadcrumbItem[] = [
    { id: 'root', label: 'Project Nova' }, { id: 'legal', label: 'Legal' }, { id: 'contracts', label: 'Contracts' },
    { id: 'suppliers', label: 'Suppliers' }, { id: '2026', label: '2026' }, { id: 'signed', label: 'Signed' },
  ];
  readonly demoCardPlans = [
    { id: 'std', title: 'Standard',   body: 'Up to 50 users · 100 GB' },
    { id: 'pro', title: 'Pro',        body: 'Unlimited users · 1 TB' },
    { id: 'ent', title: 'Enterprise', body: 'Unlimited users and storage' },
  ];
  demoCardPlan = 'pro';
  readonly demoLhNav: HeaderNavItem[] = [
    { id: 'docs', label: 'Documents' }, { id: 'qna', label: 'Q&A', badge: 3 }, { id: 'reports', label: 'Reports' },
  ];
  demoLhActive = 'docs';
  readonly demoLhActions: HeaderAction[] = [
    { id: 'help', icon: 'help', label: 'Help' }, { id: 'bell', icon: 'bell', label: 'Notifications', badge: 2 },
  ];
  readonly demoStatusBtnVariants: StatusBtnVariant[] = ['preparation', 'live', 'locked', 'archived'];
  demoBottomSheetOpen = false;

  // ── Filter button demo ────────────────────────────────────
  statusChipValue: 'draft' | 'ready' | 'reviewed' = 'draft';
  readonly filterBtnColors: FilterBtnColor[] = [
    'default', 'stone', 'blue', 'yellow', 'orange',
    'lime', 'teal', 'indigo', 'purple', 'magenta', 'danger', 'coffee',
  ];

  readonly demoRmcPagesDraft: RedactionMarkPage[] = [
    { id: 'p1', pageLabel: 'Page 1', status: 'draft',   selected: true },
    { id: 'p2', pageLabel: 'Page 3', status: 'draft',   selected: false },
    { id: 'p3', pageLabel: 'Page 7', status: 'applied', selected: false },
  ];

  readonly demoRmcPagesApplied: RedactionMarkPage[] = [
    { id: 'a1', pageLabel: 'Page 2', status: 'applied', selected: false },
    { id: 'a2', pageLabel: 'Page 5', status: 'applied', selected: false },
  ];

  private initFloatingPanelItems(): void {
    this.demoFloatingPanelItems = [
      { id: 'search',  iconPath: this.FP_SEARCH,  tooltip: 'Search' },
      { id: 'ai',      iconPath: this.FP_SPARKLE, tooltip: 'AI Assistant' },
      { id: 'comment', iconPath: this.FP_COMMENT, tooltip: 'Comments' },
      { id: 'info',    iconPath: this.FP_INFO,    tooltip: 'Info' },
    ];
  }

  onFpItemClick(id: string): void {
    this.demoFpActiveId = this.demoFpActiveId === id ? '' : id;
    this.demoFloatingPanelItems = this.demoFloatingPanelItems.map(item => ({
      ...item,
      selected: item.id === this.demoFpActiveId,
    }));
  }
}
