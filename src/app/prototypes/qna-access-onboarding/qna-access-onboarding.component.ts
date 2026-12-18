import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DS_COMPONENTS, ToastService } from '../../shared/ds';
import type { SidebarNavItem, HeaderAction, SegmentItem, DropdownOption, MultiselectOption, FvdrIconName } from '../../shared/ds';
import { TrackerService } from '../../services/tracker.service';

/**
 * Q&A access onboarding prototype.
 *
 * Scenario A — "Admin, not in Q&A": Q&A is already enabled in the project but the admin
 *   was not added to it. Shows the empty state → side (question / answer) → role (with
 *   role-specific fields) → Q&A notifications → Q&A tab (Threads + Set up).
 * Scenario B — "Admin, Q&A not set up": admin activates Q&A. Shows the short setup
 *   (workflow Basic/Advanced → notifications → review & activate) → Q&A tab (Threads + Set up).
 *
 * Source: Figma Q&A set up (9282:338892 empty state, 9282:339133 role picker) and
 * helpcenter article "Initial Q&A setup".
 */

type Scenario = 'member' | 'admin';
type Stage = 'empty' | 'side' | 'role' | 'notify' | 'intro' | 'workflow' | 'review' | 'tabs';
type Side = 'question' | 'answer';
type Workflow = 'basic' | 'advanced';
type RoleId = 'submitter' | 'drafter' | 'coordinator' | 'expert' | 'approver';
type TabId = 'threads' | 'setup';

interface RoleDef {
  id: RoleId;
  label: string;
  desc: string;
  side: Side;
  basic: boolean;
  icon: FvdrIconName;
}

const ROLES: RoleDef[] = [
  { id: 'submitter',   label: 'Question submitter', desc: 'Submits questions to the question team and follows the answers.', side: 'question', basic: true,  icon: 'share' },
  { id: 'drafter',     label: 'Question drafter',   desc: 'Drafts questions for the team before they are submitted.',         side: 'question', basic: false, icon: 'edit' },
  { id: 'coordinator', label: 'Answer coordinator', desc: 'Manages questions across teams and reviews answers before publishing.', side: 'answer', basic: true,  icon: 'participants' },
  { id: 'expert',      label: 'Expert',             desc: 'Answers questions in the categories assigned to them.',            side: 'answer',   basic: false, icon: 'check' },
  { id: 'approver',    label: 'Answer approver',    desc: 'Approves answers before they are published.',                      side: 'answer',   basic: false, icon: 'attention' },
];

const TEAMS: DropdownOption[] = [
  { value: 'legal', label: 'Legal review' },
  { value: 'finance', label: 'Finance' },
  { value: 'commercial', label: 'Commercial' },
];

const CATEGORIES: MultiselectOption[] = [
  { value: 'tax', label: 'Tax' },
  { value: 'ip', label: 'Intellectual property' },
  { value: 'financials', label: 'Financials' },
  { value: 'hr', label: 'HR and employment' },
  { value: 'contracts', label: 'Contracts' },
];

const NOTIF_OPTIONS = [
  { id: 'assigned', label: 'A question is assigned to me' },
  { id: 'review', label: 'An answer is ready for my review' },
  { id: 'published', label: 'An answer is published' },
  { id: 'digest', label: 'Daily digest of new questions' },
];

@Component({
  selector: 'fvdr-qna-access-onboarding',
  standalone: true,
  imports: [CommonModule, ...DS_COMPONENTS],
  template: `
    <!-- ════════ Prototype bar (reviewers only, not product UI) ════════ -->
    <div class="pbar" role="region" aria-label="Prototype controls">
      <div class="pbar__group">
        <span class="pbar__label" id="pbar-scenario">Scenario</span>
        <fvdr-segment [items]="scenarioItems" [activeId]="scenario" (activeIdChange)="setScenario($any($event))"
                      aria-labelledby="pbar-scenario"></fvdr-segment>
      </div>
      <div class="pbar__group">
        <span class="pbar__label" id="pbar-wf">Workflow</span>
        <fvdr-segment [items]="workflowItems" [activeId]="workflow" (activeIdChange)="setWorkflow($any($event))"
                      aria-labelledby="pbar-wf"></fvdr-segment>
        <fvdr-btn label="Reset" variant="ghost" size="s" (clicked)="reset()"></fvdr-btn>
      </div>
    </div>

    <div class="page-layout">
      <fvdr-sidebar-nav variant="vdr" accountName="Project Helix" [items]="navItems" [(collapsed)]="sidebarCollapsed"></fvdr-sidebar-nav>

      <div class="main-area">
        <fvdr-header [breadcrumbs]="breadcrumbs" [actions]="headerActions" userName="TN"></fvdr-header>
        <div class="sr-only" aria-live="polite">{{ liveMsg }}</div>

        <!-- ════════ Member scenario: empty state ════════ -->
        <div class="state" *ngIf="stage === 'empty'">
          <div class="illustration" aria-hidden="true">
            <div class="illustration__q">Q</div>
            <div class="illustration__a">A</div>
          </div>
          <h2 class="state__title">Q&amp;A is already enabled, but you don’t have access.</h2>
          <p class="state__text">Once Q&amp;A is set up, you can choose your role here.</p>
          <fvdr-btn label="Choose your role" variant="primary" (clicked)="go('side')"></fvdr-btn>
        </div>

        <!-- ════════ Member scenario: step 1 — side ════════ -->
        <div class="onb" *ngIf="stage === 'side'">
          <div class="onb__card">
            <p class="onb__step">Step 1 of 3</p>
            <h2 class="onb__title">Which side of Q&amp;A are you on?</h2>
            <p class="onb__text">The side decides which roles you can pick. You can change your role later from the project settings.</p>

            <div class="choices" role="radiogroup" aria-label="Q&amp;A side">
              <div class="choice" *ngFor="let s of sideOptions"
                   role="radio" tabindex="0"
                   [attr.aria-checked]="side === s.id"
                   [class.choice--active]="side === s.id"
                   (click)="pickSide(s.id)" (keydown.enter)="pickSide(s.id)" (keydown.space)="pickSide(s.id); $event.preventDefault()">
                <span class="choice__icon"><fvdr-icon [name]="s.icon"></fvdr-icon></span>
                <span class="choice__body">
                  <span class="choice__title">{{ s.title }}</span>
                  <span class="choice__desc">{{ s.desc }}</span>
                </span>
                <span class="radio" [class.radio--on]="side === s.id" aria-hidden="true"></span>
              </div>
            </div>

            <div class="onb__actions">
              <fvdr-btn label="Later" variant="secondary" (clicked)="go('empty')"></fvdr-btn>
              <fvdr-btn label="Continue" variant="primary" [disabled]="!side" (clicked)="go('role')"></fvdr-btn>
            </div>
          </div>
        </div>

        <!-- ════════ Member scenario: step 2 — role + role-specific fields ════════ -->
        <div class="onb" *ngIf="stage === 'role'">
          <div class="onb__card onb__card--wide">
            <p class="onb__step">Step 2 of 3 · {{ side === 'question' ? 'Question side' : 'Answer side' }}</p>
            <h2 class="onb__title">Choose your role</h2>
            <p class="onb__text" *ngIf="workflow === 'basic'">Basic workflow: only the main roles are enabled for this project.</p>

            <div class="choices" role="radiogroup" aria-label="Q&amp;A role">
              <div class="choice" *ngFor="let r of availableRoles"
                   role="radio" tabindex="0"
                   [attr.aria-checked]="roleId === r.id"
                   [class.choice--active]="roleId === r.id"
                   (click)="pickRole(r.id)" (keydown.enter)="pickRole(r.id)" (keydown.space)="pickRole(r.id); $event.preventDefault()">
                <span class="choice__icon"><fvdr-icon [name]="r.icon"></fvdr-icon></span>
                <span class="choice__body">
                  <span class="choice__title">{{ r.label }}</span>
                  <span class="choice__desc">{{ r.desc }}</span>
                </span>
                <span class="radio" [class.radio--on]="roleId === r.id" aria-hidden="true"></span>
              </div>
            </div>

            <!-- Role-specific fields -->
            <div class="extra" *ngIf="roleDef as rd">
              <ng-container [ngSwitch]="rd.id">
                <ng-container *ngSwitchCase="'submitter'">
                  <ng-container *ngTemplateOutlet="teamField"></ng-container>
                </ng-container>
                <ng-container *ngSwitchCase="'drafter'">
                  <ng-container *ngTemplateOutlet="teamField"></ng-container>
                </ng-container>
                <ng-container *ngSwitchCase="'expert'">
                  <p class="extra__label">Categories <span class="req">*</span></p>
                  <fvdr-multiselect [options]="categoryOptions" [(values)]="categories"
                                    placeholder="Select categories" searchPlaceholder="Search categories"
                                    [state]="categories.length ? 'default' : 'error'"
                                    [errorText]="categories.length ? '' : 'Select at least one category'"
                                    helperText="Experts answer only questions in their categories."></fvdr-multiselect>
                </ng-container>
                <ng-container *ngSwitchDefault>
                  <fvdr-info-banner variant="info" [message]="noFieldsText(rd.id)"></fvdr-info-banner>
                </ng-container>
              </ng-container>
            </div>

            <ng-template #teamField>
              <p class="extra__label">Question team <span class="req">*</span></p>
              <fvdr-dropdown [options]="teamOptions" [value]="teamId" placeholder="Select a team"
                             (valueChange)="pickTeam(asString($event))"></fvdr-dropdown>
              <p class="extra__hint">A user can belong to one question team at a time.</p>
            </ng-template>

            <div class="onb__actions">
              <fvdr-btn label="Back" variant="secondary" (clicked)="go('side')"></fvdr-btn>
              <fvdr-btn label="Continue" variant="primary" [disabled]="!canContinueRole" (clicked)="go('notify')"></fvdr-btn>
            </div>
          </div>
        </div>

        <!-- ════════ Member scenario: step 3 — notifications ════════ -->
        <div class="onb" *ngIf="stage === 'notify'">
          <div class="onb__card">
            <p class="onb__step">Step 3 of 3</p>
            <h2 class="onb__title">Turn on Q&amp;A notifications?</h2>
            <p class="onb__text">Get an email and in-app alert when something needs your attention in Q&amp;A.</p>
            <ng-container *ngTemplateOutlet="notifBlock"></ng-container>
            <div class="onb__actions">
              <fvdr-btn label="Back" variant="secondary" (clicked)="go(scenario === 'member' ? 'role' : 'workflow')"></fvdr-btn>
              <fvdr-btn *ngIf="scenario === 'member'" label="Join Q&amp;A" variant="primary" (clicked)="join()"></fvdr-btn>
              <fvdr-btn *ngIf="scenario === 'admin'" label="Continue" variant="primary" (clicked)="go('review')"></fvdr-btn>
            </div>
          </div>
        </div>

        <!-- ════════ Admin scenario: intro ════════ -->
        <div class="state" *ngIf="stage === 'intro'">
          <span class="state__icon"><fvdr-icon name="help"></fvdr-icon></span>
          <h2 class="state__title">Set up Q&amp;A for Project Helix</h2>
          <p class="state__text">Q&amp;A is not active in this project yet. Pick a workflow, turn on notifications and activate. It takes about 3 minutes.</p>
          <fvdr-btn label="Set up Q&amp;A" variant="primary" (clicked)="go('workflow')"></fvdr-btn>
        </div>

        <!-- ════════ Admin scenario: step 1 — workflow ════════ -->
        <div class="onb" *ngIf="stage === 'workflow'">
          <div class="onb__card onb__card--wide">
            <p class="onb__step">Step 1 of 3 · Workflow</p>
            <h2 class="onb__title">Choose a Q&amp;A workflow</h2>
            <p class="onb__text">Advanced adds drafters, experts and approvers. You can change the workflow later.</p>
            <div class="choices" role="radiogroup" aria-label="Q&amp;A workflow">
              <div class="choice choice--tall" *ngFor="let w of workflowCards"
                   role="radio" tabindex="0"
                   [attr.aria-checked]="workflow === w.id"
                   [class.choice--active]="workflow === w.id"
                   (click)="setWorkflow(w.id)" (keydown.enter)="setWorkflow(w.id)" (keydown.space)="setWorkflow(w.id); $event.preventDefault()">
                <span class="choice__body">
                  <span class="choice__title">{{ w.title }}</span>
                  <span class="choice__desc">{{ w.desc }}</span>
                  <span class="chips">
                    <span class="chip" *ngFor="let n of w.roles">{{ n }}</span>
                  </span>
                </span>
                <span class="radio" [class.radio--on]="workflow === w.id" aria-hidden="true"></span>
              </div>
            </div>
            <div class="onb__actions">
              <fvdr-btn label="Save and exit" variant="ghost" (clicked)="go('intro')"></fvdr-btn>
              <fvdr-btn label="Continue" variant="primary" (clicked)="go('notify')"></fvdr-btn>
            </div>
          </div>
        </div>

        <!-- ════════ Admin scenario: step 3 — review & activate ════════ -->
        <div class="onb" *ngIf="stage === 'review'">
          <div class="onb__card">
            <p class="onb__step">Step 3 of 3</p>
            <h2 class="onb__title">Review and activate</h2>
            <p class="onb__text">After you activate, Q&amp;A appears for the people you assign. You become the Answer coordinator.</p>
            <dl class="summary">
              <div class="summary__row"><dt>Workflow</dt><dd>{{ workflow === 'basic' ? 'Basic' : 'Advanced' }}</dd></div>
              <div class="summary__row"><dt>Roles</dt><dd>{{ enabledRolesLabel }}</dd></div>
              <div class="summary__row"><dt>Your role</dt><dd>Answer coordinator</dd></div>
              <div class="summary__row"><dt>Notifications</dt><dd>{{ notifOn ? 'On' : 'Off' }}</dd></div>
            </dl>
            <div class="onb__actions">
              <fvdr-btn label="Back" variant="secondary" (clicked)="go('notify')"></fvdr-btn>
              <fvdr-btn label="Activate Q&amp;A" variant="primary" (clicked)="activate()"></fvdr-btn>
            </div>
          </div>
        </div>

        <!-- ════════ Q&A tab (after join or activation) ════════ -->
        <div class="qna" *ngIf="stage === 'tabs'">
          <fvdr-tabs [tabs]="tabItems" [activeId]="activeTab" (activeIdChange)="activeTab = $any($event)"></fvdr-tabs>

          <div class="qna__body" *ngIf="activeTab === 'threads'">
            <div class="state state--inline">
              <span class="state__icon"><fvdr-icon name="help"></fvdr-icon></span>
              <h2 class="state__title">No questions yet</h2>
              <p class="state__text">{{ threadsHint }}</p>
              <fvdr-btn *ngIf="canAsk" label="New question" variant="primary" iconName="plus"
                        (clicked)="note('Question form opens here (out of scope for this prototype)')"></fvdr-btn>
            </div>
          </div>

          <div class="qna__body" *ngIf="activeTab === 'setup'">
            <div class="panel">
              <h3 class="panel__title">Q&amp;A setup</h3>
              <dl class="summary">
                <div class="summary__row"><dt>Status</dt><dd>Active</dd></div>
                <div class="summary__row"><dt>Workflow</dt><dd>{{ workflow === 'basic' ? 'Basic' : 'Advanced' }}</dd></div>
                <div class="summary__row"><dt>Your role</dt><dd>{{ myRoleLabel }}</dd></div>
                <div class="summary__row" *ngIf="myTeam"><dt>Question team</dt><dd>{{ myTeam }}</dd></div>
                <div class="summary__row" *ngIf="myCategories.length"><dt>Categories</dt><dd>{{ myCategories.join(', ') }}</dd></div>
                <div class="summary__row"><dt>Notifications</dt><dd>{{ notifOn ? 'On' : 'Off' }}</dd></div>
              </dl>
              <div class="panel__notif">
                <fvdr-toggle label="Q&amp;A notifications" [checked]="notifOn" (checkedChange)="notifOn = $event"></fvdr-toggle>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Shared notification block (toggle + options) -->
    <ng-template #notifBlock>
      <div class="notif">
        <fvdr-toggle label="Q&amp;A notifications" [checked]="notifOn" (checkedChange)="notifOn = $event"></fvdr-toggle>
        <div class="notif__opts" *ngIf="notifOn">
          <fvdr-checkbox *ngFor="let o of notifOptions" [label]="o.label"
                         [checked]="notifSel[o.id]" (checkedChange)="notifSel[o.id] = $event"></fvdr-checkbox>
        </div>
      </div>
    </ng-template>
  `,
  styles: [`
    :host { display: block; font-family: var(--font-family); color: var(--color-text-primary); }
    .pbar { display: flex; flex-wrap: wrap; gap: var(--space-4); align-items: center; padding: var(--space-3) var(--space-4);
      background: var(--color-stone-100); border-bottom: 1px dashed var(--color-stone-400); }
    .pbar__group { display: flex; align-items: center; gap: var(--space-2); }
    .pbar__label { font-size: var(--text-caption1-size); color: var(--color-text-secondary); text-transform: uppercase; }
    .page-layout { display: flex; min-height: 100vh; }
    .main-area { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

    .state { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-4);
      padding: var(--space-10) var(--space-6); text-align: center; }
    .state--inline { padding: var(--space-10) 0; }
    .state__title { font-size: var(--font-size-2xl); line-height: 28px; font-weight: 600; margin: 0; max-width: 440px; }
    .state__text { color: var(--color-text-secondary); margin: 0; max-width: 480px; line-height: 24px; }
    .state__icon { width: 48px; height: 48px; display: inline-flex; align-items: center; justify-content: center;
      border-radius: var(--radius-lg); background: var(--color-primary-50); color: var(--color-primary-600); font-size: 24px; }
    .illustration { position: relative; width: 176px; height: 120px; }
    .illustration__q, .illustration__a { position: absolute; left: 24px; right: 24px; height: 40px; border-radius: var(--radius-sm);
      display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: var(--font-size-2xl); }
    .illustration__q { top: 0; background: var(--color-stone-0); border: 1px solid var(--color-stone-400); color: var(--color-primary-500); }
    .illustration__a { top: 56px; background: var(--color-primary-50); color: var(--color-primary-500); border: 1px solid var(--color-primary-500); }

    .onb { flex: 1; display: flex; align-items: center; justify-content: center; padding: var(--space-6); background: var(--color-stone-200); }
    .onb__card { width: 100%; max-width: 520px; background: var(--color-stone-0); border: 1px solid var(--color-stone-400);
      border-radius: var(--radius-lg); padding: var(--space-8); display: flex; flex-direction: column; gap: var(--space-4); }
    .onb__card--wide { max-width: 640px; }
    .onb__step { margin: 0; font-size: var(--text-caption1-size); color: var(--color-text-secondary); }
    .onb__title { margin: 0; font-size: var(--font-size-2xl); line-height: 28px; font-weight: 600; }
    .onb__text { margin: 0; color: var(--color-text-secondary); line-height: 24px; }
    .onb__actions { display: flex; justify-content: space-between; gap: var(--space-3); margin-top: var(--space-2); }
    .onb__actions > :last-child { margin-left: auto; }

    .choices { display: flex; flex-direction: column; gap: var(--space-3); }
    .choice { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--color-stone-400);
      border-radius: var(--radius-md); cursor: pointer; background: var(--color-stone-0); outline: none; }
    .choice:hover { background: var(--color-hover-bg); }
    .choice:focus-visible { box-shadow: 0 0 0 2px var(--color-primary-500); }
    .choice--active { border-color: var(--color-primary-500); background: var(--color-primary-50); }
    .choice__icon { width: 40px; height: 40px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center;
      border-radius: var(--radius-md); background: var(--color-stone-200); color: var(--color-stone-900); }
    .choice__body { flex: 1; display: flex; flex-direction: column; gap: var(--space-1); min-width: 0; }
    .choice__title { font-weight: 600; }
    .choice__desc { font-size: var(--font-size-base); color: var(--color-text-secondary); line-height: 20px; }
    .choice--tall { align-items: flex-start; }
    .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-2); }
    .chip { font-size: var(--text-caption1-size); padding: var(--space-1) var(--space-2); border-radius: var(--radius-sm);
      background: var(--color-stone-200); color: var(--color-stone-900); }
    .radio { width: 16px; height: 16px; flex-shrink: 0; border-radius: 50%; border: 2px solid var(--color-stone-500); background: var(--color-stone-0); }
    .radio--on { border-color: var(--color-primary-500); box-shadow: inset 0 0 0 3px var(--color-stone-0); background: var(--color-primary-500); }

    .extra { display: flex; flex-direction: column; gap: var(--space-2); padding-top: var(--space-2); }
    .extra__label { margin: 0; font-weight: 600; font-size: var(--font-size-base); }
    .extra__hint { margin: 0; font-size: var(--text-caption1-size); color: var(--color-text-secondary); }
    .req { color: var(--color-error-600); }

    .notif { display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--color-stone-400); border-radius: var(--radius-md); }
    .notif__opts { display: flex; flex-direction: column; gap: var(--space-2); padding-left: var(--space-2); }

    .summary { margin: 0; display: flex; flex-direction: column; border: 1px solid var(--color-stone-400); border-radius: var(--radius-md); }
    .summary__row { display: flex; justify-content: space-between; gap: var(--space-4); padding: var(--space-3) var(--space-4);
      border-bottom: 1px solid var(--color-stone-400); }
    .summary__row:last-child { border-bottom: none; }
    .summary__row dt { color: var(--color-text-secondary); }
    .summary__row dd { margin: 0; font-weight: 600; text-align: right; }

    .qna { flex: 1; display: flex; flex-direction: column; }
    .qna__body { padding: var(--space-6); display: flex; flex-direction: column; flex: 1; }
    .panel { max-width: 560px; display: flex; flex-direction: column; gap: var(--space-4); }
    .panel__title { margin: 0; font-size: var(--font-size-2xl); line-height: 28px; font-weight: 600; }
    .panel__notif { padding-top: var(--space-2); }

    .pbar__hint { font-size: var(--text-caption1-size); color: var(--color-text-secondary); }
  `],
})
export class QnaAccessOnboardingComponent implements OnInit, OnDestroy {
  private readonly tracker = inject(TrackerService);
  private readonly toast = inject(ToastService);

  // ── Prototype controls ──
  scenario: Scenario = 'member';
  workflow: Workflow = 'advanced';
  readonly scenarioItems: SegmentItem[] = [
    { id: 'member', label: 'Admin, not in Q&A' },
    { id: 'admin', label: 'Admin, Q&A not set up' },
  ];
  readonly workflowItems: SegmentItem[] = [
    { id: 'basic', label: 'Basic' },
    { id: 'advanced', label: 'Advanced' },
  ];

  // ── Flow state ──
  stage: Stage = 'empty';
  activeTab: TabId = 'threads';
  side: Side | null = null;
  roleId: RoleId | null = null;
  teamId = '';
  categories: string[] = [];
  notifOn = true;
  notifSel: Record<string, boolean> = { assigned: true, review: true, published: false, digest: false };
  joinedRole: RoleId | null = null;
  liveMsg = '';

  readonly notifOptions = NOTIF_OPTIONS;
  readonly teamOptions = TEAMS;
  readonly categoryOptions = CATEGORIES;
  readonly sideOptions: { id: Side; title: string; desc: string; icon: FvdrIconName }[] = [
    { id: 'question', title: 'Question side', desc: 'I submit questions and follow the answers.', icon: 'help' },
    { id: 'answer', title: 'Answer side', desc: 'I coordinate, answer or approve questions.', icon: 'check' },
  ];
  readonly workflowCards = [
    { id: 'basic' as Workflow, title: 'Basic', desc: 'Question submitters and one answer coordinator. Best for a single team.', roles: ['Question submitter', 'Answer coordinator'] },
    { id: 'advanced' as Workflow, title: 'Advanced', desc: 'Adds drafters, experts and approvers with categories and sign-off.', roles: ['Question submitter', 'Question drafter', 'Answer coordinator', 'Expert', 'Answer approver'] },
  ];
  readonly tabItems = [
    { id: 'threads', label: 'Threads' },
    { id: 'setup', label: 'Set up' },
  ];

  headerActions: HeaderAction[] = [{ id: 'help', icon: 'help' }];
  sidebarCollapsed = true;
  navItems: SidebarNavItem[] = [
    { id: 'overview',     icon: 'nav-overview',     iconActive: 'nav-overview-active',     label: 'Dashboard',    active: false },
    { id: 'projects',     icon: 'nav-projects',     iconActive: 'nav-projects-active',     label: 'Documents',    active: false },
    { id: 'participants', icon: 'nav-participants', iconActive: 'nav-participants-active', label: 'Participants', active: false },
    { id: 'qna',          icon: 'nav-qa',           iconActive: 'nav-qa-active',           label: 'Q&A',          active: true  },
    { id: 'reports',      icon: 'nav-reports',      iconActive: 'nav-reports-active',      label: 'Reports',      active: false },
    { id: 'settings',     icon: 'nav-settings',     iconActive: 'nav-settings-active',     label: 'Settings',     active: false },
  ];

  ngOnInit(): void {
    this.tracker.trackPageView('qna-access-onboarding');
    this.reset();
  }
  ngOnDestroy(): void { this.tracker.destroyListeners(); }

  // ── Derived ──
  get roleDef(): RoleDef | undefined { return ROLES.find(r => r.id === this.roleId); }
  get availableRoles(): RoleDef[] {
    return ROLES.filter(r => r.side === this.side && (this.workflow === 'advanced' || r.basic));
  }
  get canContinueRole(): boolean {
    if (!this.roleId) return false;
    if (this.roleId === 'submitter' || this.roleId === 'drafter') return !!this.teamId;
    if (this.roleId === 'expert') return this.categories.length > 0;
    return true;
  }
  get enabledRolesLabel(): string {
    const list = this.workflow === 'basic' ? ROLES.filter(r => r.basic) : ROLES;
    return list.map(r => r.label).join(', ');
  }
  get myRoleLabel(): string {
    return this.joinedRole ? ROLES.find(r => r.id === this.joinedRole)!.label : 'Answer coordinator';
  }
  get myTeam(): string {
    if (this.joinedRole !== 'submitter' && this.joinedRole !== 'drafter') return '';
    return TEAMS.find(t => t.value === this.teamId)?.label ?? '';
  }
  get myCategories(): string[] {
    if (this.joinedRole !== 'expert') return [];
    return this.categories.map(c => CATEGORIES.find(x => x.value === c)?.label ?? c);
  }
  get canAsk(): boolean { return this.joinedRole === 'submitter' || this.joinedRole === 'drafter' || this.joinedRole === null; }
  get threadsHint(): string {
    if (this.joinedRole === 'expert' || this.joinedRole === 'approver') return 'Questions routed to you will show up here.';
    if (this.joinedRole === 'coordinator' || this.joinedRole === null) return 'Questions submitted by the question teams will show up here.';
    return 'Submit the first question to start a thread.';
  }
  get breadcrumbs() {
    return [{ id: 'qna', label: 'Q&A' }, { id: 'tab', label: this.stage === 'tabs' ? (this.activeTab === 'threads' ? 'Threads' : 'Set up') : (this.scenario === 'admin' ? 'Set up' : 'Threads') }];
  }
  asString(v: string | string[]): string { return Array.isArray(v) ? v[0] : v; }
  noFieldsText(id: RoleId): string {
    return id === 'coordinator'
      ? 'No extra fields. You will route questions to experts and review answers before publishing.'
      : 'No extra fields. You will approve answers before they are published.';
  }

  // ── Actions ──
  setScenario(s: Scenario): void { this.scenario = s; this.reset(); }
  setWorkflow(w: Workflow): void {
    this.workflow = w;
    // A role that is not in the Basic workflow can't stay selected
    if (this.roleDef && !this.availableRoles.some(r => r.id === this.roleId)) this.roleId = null;
  }
  go(stage: Stage): void {
    this.stage = stage;
    if (stage === 'side') { this.side = this.side ?? null; }
    if (stage === 'empty') { this.side = null; this.roleId = null; }
    this.liveMsg = `Step: ${stage}`;
  }
  pickSide(s: Side): void {
    if (this.side !== s) { this.side = s; this.roleId = null; this.teamId = ''; this.categories = []; }
  }
  pickRole(id: RoleId): void { this.roleId = id; }
  pickTeam(v: string): void { this.teamId = v; }

  join(): void {
    if (!this.canContinueRole) { return; }
    this.joinedRole = this.roleId;
    this.stage = 'tabs';
    this.activeTab = 'threads';
    this.toast.show({ variant: 'success', message: `You joined Q&A as ${this.myRoleLabel}` });
    this.liveMsg = 'Joined Q&A';
  }
  activate(): void {
    this.joinedRole = 'coordinator';
    this.stage = 'tabs';
    this.activeTab = 'threads';
    this.toast.show({ variant: 'success', message: 'Q&A is active. You are the Answer coordinator.' });
    this.liveMsg = 'Q&A activated';
  }
  note(msg: string): void { this.toast.show({ variant: 'info', message: msg }); }

  reset(): void {
    this.side = null;
    this.roleId = null;
    this.teamId = '';
    this.categories = [];
   
    this.notifOn = true;
    this.notifSel = { assigned: true, review: true, published: false, digest: false };
    this.joinedRole = null;
    this.activeTab = 'threads';
    this.stage = this.scenario === 'member' ? 'empty' : 'intro';
    this.liveMsg = '';
  }
}
