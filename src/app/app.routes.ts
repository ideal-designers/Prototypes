import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./components/login/login.component').then(m => m.LoginComponent),
  },
  // Platform pages (dashboard, design system, session guide) share one header + nav.
  // Prefix match on '' — unmatched URLs fall through to the prototype routes below.
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./components/portal-shell/portal-shell.component').then(m => m.PortalShellComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./components/home/home.component').then(m => m.HomeComponent),
      },
      {
        path: 'ds',
        loadComponent: () =>
          import('./prototypes/ds-showcase/ds-showcase.component').then(m => m.DsShowcaseComponent),
      },
      {
        path: 'ds/:id',
        loadComponent: () =>
          import('./prototypes/ds-showcase/ds-component-page.component').then(m => m.DsComponentPageComponent),
      },
      {
        path: 'docs',
        loadComponent: () =>
          import('./components/docs/docs.component').then(m => m.DocsComponent),
      },
      {
        path: 'stats',
        loadComponent: () =>
          import('./components/stats/stats.component').then(m => m.StatsComponent),
      },
      {
        path: 'audits/:slug',
        loadComponent: () =>
          import('./components/audit-report/audit-report.component').then(m => m.AuditReportComponent),
      },
    ],
  },
  // Prototype routes are registered here dynamically via new-proto.js
  {
    path: 'deal-room',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./prototypes/deal-room/deal-room.component').then(m => m.DealRoomComponent),
  },
  {
    path: 'group-feature-permissions-v2',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./prototypes/group-feature-permissions-v2/group-feature-permissions-v2.component').then(m => m.GroupFeaturePermissionsV2Component),
  },
  {
    path: 'mcp-tools-v0',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./prototypes/mcp-tools-v0/mcp-tools-v0.component').then(m => m.McpToolsV0Component),
  },
  {
    path: 'ca-settings-integrations',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./prototypes/ca-settings-integrations/ca-settings-integrations.component').then(m => m.CaSettingsIntegrationsComponent),
  },
  {
    path: 'project-archive-creation-flow-testing',
    loadComponent: () =>
      import('./prototypes/project-archive-creation-flow-testing/project-archive-creation-flow-testing.component').then(m => m.ProjectArchiveCreationFlowTestingComponent),
  },
  {
    path: 'insights-activity-log',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./prototypes/insights-activity-log/insights-activity-log.component').then(m => m.InsightsActivityLogComponent),
  },
  {
    path: 'ca-create-api-key',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./prototypes/ca-create-api-key/ca-create-api-key.component').then(m => m.CaCreateApiKeyComponent),
  },
  {
    path: 'quick-access-panel',
    loadComponent: () =>
      import('./prototypes/quick-access-panel/quick-access-panel.component').then(m => m.QuickAccessPanelComponent),
  },
  {
    path: 'permission-search',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./prototypes/permission-search/permission-search.component').then(m => m.PermissionSearchComponent),
  },
  {
    path: 'view-as-mode',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./prototypes/view-as-mode/view-as-mode.component').then(m => m.ViewAsModeComponent),
  },
  {
    path: 'terms-of-use-create',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./prototypes/terms-of-use-create/terms-of-use-create.component').then(m => m.TermsOfUseCreateComponent),
  },
  {
    path: 'timezone-picker',
    loadComponent: () =>
      import('./prototypes/timezone-picker/timezone-picker.component').then(m => m.TimezonePickerComponent),
  },
  {
    path: 'search-results-pagination',
    loadComponent: () =>
      import('./prototypes/search-results-pagination/search-results-intro.component').then(m => m.SearchResultsIntroComponent),
  },
  {
    path: 'search-results-pagination/view',
    loadComponent: () =>
      import('./prototypes/search-results-pagination/search-results-pagination.component').then(m => m.SearchResultsPaginationComponent),
  },
  {
    path: 'search-results-pagination/large',
    loadComponent: () =>
      import('./prototypes/search-results-pagination/search-results-large.component').then(m => m.SearchResultsLargeComponent),
  },
  {
    path: 'search-results-pagination/option2',
    loadComponent: () =>
      import('./prototypes/search-results-pagination/search-results-option2.component').then(m => m.SearchResultsOption2Component),
  },
  {
    path: 'search-results-pagination/option3',
    loadComponent: () =>
      import('./prototypes/search-results-pagination/search-results-option3.component').then(m => m.SearchResultsOption3Component),
  },
    {
    path: 'ifs-ai',
    loadComponent: () =>
      import('./prototypes/ifs-ai/ifs-ai.component').then(m => m.IfsAiComponent),
  },
  {
    path: 'redaction-viewer',
    loadComponent: () =>
      import('./prototypes/redaction-viewer/redaction-viewer.component').then(m => m.RedactionViewerComponent),
  },
  {
    path: 'q-a-drag-and-drop',
    loadComponent: () =>
      import('./prototypes/q-a-drag-and-drop/q-a-drag-and-drop.component').then(m => m.QaDragAndDropComponent),
  },
  {
    path: 'branding-page',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./prototypes/branding-page/branding-page.component').then(m => m.BrandingPageComponent),
  },
    {
    path: 'global-ai',
    loadComponent: () =>
      import('./prototypes/global-ai/global-ai.component').then(m => m.GlobalAiComponent),
  },
    {
    path: 'qna-answer-editor',
    loadComponent: () =>
      import('./prototypes/qna-answer-editor/qna-answer-editor.component').then(m => m.QnaAnswerEditorComponent),
  },
    {
    path: 'ai-assistant',
    loadComponent: () =>
      import('./prototypes/ai-assistant/ai-assistant.component').then(m => m.AiAssistantComponent),
  },
    {
    path: 'permissions-legend',
    loadComponent: () =>
      import('./prototypes/permissions-legend/permissions-legend.component').then(m => m.PermissionsLegendComponent),
  },
    {
    path: 'permissions-legend-v2',
    loadComponent: () =>
      import('./prototypes/permissions-legend-v2/permissions-legend-v2.component').then(m => m.PermissionsLegendV2Component),
  },
    {
    path: 'permissions-legend-v3',
    loadComponent: () =>
      import('./prototypes/permissions-legend-v3/permissions-legend-v3.component').then(m => m.PermissionsLegendV3Component),
  },
    {
    path: 'permissions-draft',
    loadComponent: () =>
      import('./prototypes/permissions-draft/permissions-draft.component').then(m => m.PermissionsDraftComponent),
  },
    {
    path: 'permissions-draft-v2',
    loadComponent: () =>
      import('./prototypes/permissions-draft-v2/permissions-draft-v2.component').then(m => m.PermissionsDraftV2Component),
  },
    {
    path: 'permissions-draft-highlight',
    loadComponent: () =>
      import('./prototypes/permissions-draft-highlight/permissions-draft-highlight.component').then(m => m.PermissionsDraftHighlightComponent),
  },
    {
    path: 'permissions-file-type-rules',
    loadComponent: () =>
      import('./prototypes/permissions-file-type-rules/permissions-file-type-rules.component').then(m => m.PermissionsFileTypeRulesComponent),
  },
    {
    path: 'permissions-file-type-rules-states',
    loadComponent: () =>
      import('./prototypes/permissions-file-type-rules-states/permissions-file-type-rules-states.component').then(m => m.PermissionsFileTypeRulesStatesComponent),
  },
    {
    path: 'added-column-hover',
    loadComponent: () =>
      import('./prototypes/added-column-hover/added-column-hover.component').then(m => m.AddedColumnHoverComponent),
  },
    {
    path: 'permission-icon-animation',
    loadComponent: () =>
      import('./prototypes/permission-icon-animation/permission-icon-animation.component').then(m => m.PermissionIconAnimationComponent),
  },
    {
    path: 'editor-color-contrast',
    loadComponent: () =>
      import('./prototypes/editor-color-contrast/editor-color-contrast.component').then(m => m.EditorColorContrastComponent),
  },
    {
    path: 'column-admin-hint',
    loadComponent: () =>
      import('./prototypes/column-admin-hint/column-admin-hint.component').then(m => m.ColumnAdminHintComponent),
  },
  {
    path: 'docs-ai-search',
    loadComponent: () =>
      import('./prototypes/docs-ai-search/docs-ai-search.component').then(m => m.DocsAiSearchComponent),
  },
  {
    path: 'dashboard-ai-search',
    data: { page: 'dashboard' },
    loadComponent: () =>
      import('./prototypes/analytics-ai-search/analytics-ai-search.component').then(m => m.AnalyticsAiSearchComponent),
  },
  {
    path: 'reports-ai-search',
    data: { page: 'activity-log' },
    loadComponent: () =>
      import('./prototypes/analytics-ai-search/analytics-ai-search.component').then(m => m.AnalyticsAiSearchComponent),
  },
  {
    path: 'mobile-doc-filters',
    loadComponent: () =>
      import('./prototypes/mobile-doc-filters/mobile-doc-filters.component').then(m => m.MobileDocFiltersComponent),
  },
  {
    path: 'qna-column-resize',
    loadComponent: () =>
      import('./prototypes/qna-column-resize/qna-column-resize.component').then(m => m.QnaColumnResizeComponent),
  },
  {
    path: 'qna-drawer-fullpage',
    loadComponent: () =>
      import('./prototypes/qna-drawer-fullpage/qna-drawer-fullpage.component').then(m => m.QnaDrawerFullpageComponent),
  },
  {
    path: 'qna-setup-canvas',
    loadComponent: () =>
      import('./prototypes/qna-setup-canvas/qna-setup-canvas.component').then(m => m.QnaSetupCanvasComponent),
  },
  {
    path: 'qna-setup-demo',
    loadComponent: () =>
      import('./prototypes/qna-setup-demo/qna-setup-demo.component').then(m => m.QnaSetupDemoComponent),
  },
  {
    path: 'checklist-matching',
    loadComponent: () =>
      import('./prototypes/checklist-matching/checklist-matching.component').then(m => m.ChecklistMatchingComponent),
  },
  {
    path: 'checklist-matching-inline',
    loadComponent: () =>
      import('./prototypes/checklist-matching/checklist-inline.component').then(m => m.ChecklistInlineComponent),
  },
    {
    path: 'bulk-redaction',
    loadComponent: () =>
      import('./prototypes/bulk-redaction/bulk-redaction.component').then(m => m.BulkRedactionComponent),
  },
  {
    path: 'project-index-menu',
    loadComponent: () =>
      import('./prototypes/project-index-menu/project-index-menu.component').then(m => m.ProjectIndexMenuComponent),
  },
    {
    path: 'ai-motion',
    loadComponent: () =>
      import('./prototypes/ai-motion/ai-motion.component').then(m => m.AiMotionComponent),
  },
    {
    path: 'ai-loader-lab',
    loadComponent: () =>
      import('./prototypes/ai-loader-lab/ai-loader-lab.component').then(m => m.AiLoaderLabComponent),
  },
    {
    path: 'ai-action-morphs',
    loadComponent: () =>
      import('./prototypes/ai-action-morphs/ai-action-morphs.component').then(m => m.AiActionMorphsComponent),
  },
  {
    path: 'qna-hover-variants',
    loadComponent: () =>
      import('./prototypes/qna-hover-variants/qna-hover-variants.component').then(m => m.QnaHoverVariantsComponent),
  },
    {
    path: 'bulk-rename-original-names',
    loadComponent: () =>
      import('./prototypes/bulk-rename-original-names/bulk-rename-original-names.component').then(m => m.BulkRenameOriginalNamesComponent),
  },
  {
    path: 'insights-cleanup-drawer',
    loadComponent: () =>
      import('./prototypes/insights-cleanup-drawer/insights-cleanup-drawer.component').then(m => m.InsightsCleanupDrawerComponent),
  },
    {
    path: 'advisory-banners',
    loadComponent: () =>
      import('./prototypes/advisory-banners/advisory-banners.component').then(m => m.AdvisoryBannersComponent),
  },
    {
    path: 'ai-doc-scope',
    loadComponent: () =>
      import('./prototypes/ai-doc-scope/ai-doc-scope.component').then(m => m.AiDocScopeComponent),
  },
    {
    path: 'header-messages',
    loadComponent: () =>
      import('./prototypes/header-messages/header-messages.component').then(m => m.HeaderMessagesComponent),
  },
  {
    path: 'qna-thread-history',
    loadComponent: () =>
      import('./prototypes/qna-thread-history/qna-thread-history.component').then(m => m.QnaThreadHistoryComponent),
  },
  {
    path: 'qna-access-onboarding',
    loadComponent: () =>
      import('./prototypes/qna-access-onboarding/qna-access-onboarding.component').then(m => m.QnaAccessOnboardingComponent),
  },
    {
    path: 'ai-assistant-chat',
    loadComponent: () =>
      import('./prototypes/ai-assistant-chat/ai-assistant-chat.component').then(m => m.AiAssistantChatComponent),
  },
    {
    path: 'vault-hero',
    loadComponent: () =>
      import('./prototypes/vault-hero/vault-hero.component').then(m => m.VaultHeroComponent),
  },
  // PROTO_ROUTES_PLACEHOLDER
  {
    path: '**',
    redirectTo: '',
  },
];
