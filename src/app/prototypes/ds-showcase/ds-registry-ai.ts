/**
 * ─────────────────────────────────────────────────────────────────────────────
 * AI ASSISTANT — design-system section
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Every component of the FVDR AI chat lives here. Code lives in
 * `src/app/shared/ds/components/ai/*`, docs render at `/ds/<id>`.
 *
 * All of it is built and registered in ds/index.ts. Everything stays `beta`
 * until the chat itself ships and the APIs have survived real screens.
 *
 * Reference: Claude's chat UI, re-read through iDeals VDR constraints —
 * every answer must be traceable to a document, and permission-filtered.
 */

import type { ComponentDocEntry } from './ds-registry';

// ─────────────────────────────────────────────────────────────────────────────
// SHIPPED · Conversation core
// ─────────────────────────────────────────────────────────────────────────────

const aiComposer: ComponentDocEntry = {
  id: 'ai-composer',
  name: 'AI Composer',
  selector: 'fvdr-ai-composer',
  category: 'ai',
  status: 'beta',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=2735-57884',
  description:
    'The prompt input. Auto-grows with the typed text, submits on Enter (Shift+Enter for a newline) and exposes add-context, voice and send affordances. Fluid — it fills whatever shell it is dropped into: full-screen, right sidebar or floating panel. Two layouts: `stacked` (default — textarea over an action bar, for chat shells) and `inline` (one row, 4px radius, mic + send at the right edge — for prompts embedded in a page, e.g. the AI Overview follow-up). Approved chat (Figma AI-Assistant V0–V1.1): layout="field" (default) — one line, 48 high, stone-500 border, radius 4, Body 2; arrow-up send at 40% until there is text; Stop (square) while busy; optional scope tab above ("Entire project ⌄" on a stone strip, radius 8) and Reset.',
  whenToUse: [
    'The single entry field of any AI conversation surface',
    'Docked at the bottom of an active transcript',
    'Centred under the greeting in the empty state',
    'layout="inline" — a one-line follow-up field embedded in a page (AI Overview)',
  ],
  whenNotToUse: [
    'Plain multi-line text entry in a form (use Textarea)',
    'Document or participant search (use Search)',
    'Anything that is not sent to the assistant',
  ],
  anatomy: [
    { index: 1, part: 'Container',   spec: 'radius 12px · 1px --color-divider · padding 12px · focus-within → primary border' },
    { index: 2, part: 'Textarea',    spec: 'font-size 15px · line-height 22px · rows 1 → auto-grow to max-height 160px' },
    { index: 3, part: 'Add context', spec: '32×32 ghost button · plus icon · opens the doc/folder picker' },
    { index: 4, part: 'Voice',       spec: '32×32 ghost button · mic icon' },
    { index: 5, part: 'Send',        spec: '32×32 · --color-primary-500 · radius 8px · muted to primary-200 when empty or streaming' },
    { index: 6, part: 'Inline layout', spec: 'layout="inline" · one row · radius 4px · padding 8px 8px 8px 16px · square send (radius 4px)' },
  ],
  states: [
    { name: 'Stacked',  description: 'Default layout — textarea on top, add-context / voice / send in a bar below.' },
    { name: 'Inline',   description: 'layout="inline" — textarea and buttons share one row; 4px radius matches the page inputs around it (Figma AI-Assistant 422:16769).' },
    { name: 'Empty',    description: 'Placeholder visible, send button muted (--color-primary-200) and inert.' },
    { name: 'Typing',   description: 'Textarea grows one line at a time up to 160px, then scrolls internally. Send turns full primary.' },
    { name: 'Focused',  description: 'Container border switches to --color-primary-500 via :focus-within.' },
    { name: 'Busy',     description: 'A response is streaming — send stays muted so a second prompt cannot be queued. Stop lives in AI Steps.' },
    { name: 'Disabled', description: 'AI unavailable (no permission, quota spent). Grey surface, every control inert.' },
  ],
  tokens: [
    { token: '--color-divider',        value: '#DEE0EB', usage: 'Container border' },
    { token: '--color-primary-500',    value: '#2C9C74', usage: 'Send background · focus border' },
    { token: '--color-primary-600',    value: '#1C8269', usage: 'Send hover' },
    { token: '--color-primary-200',    value: '#95DBA9', usage: 'Send background when empty or busy' },
    { token: '--radius-lg',            value: '12px',    usage: 'Container radius' },
    { token: '--radius-md',            value: '8px',     usage: 'Send button radius' },
    { token: '--radius-sm',            value: '4px',     usage: 'Inline layout — container and send radius' },
    { token: '--space-3',              value: '12px',    usage: 'Container padding' },
    { token: '--color-text-placeholder', value: '#9C9EA8', usage: 'Placeholder text' },
  ],
  usedIn: ['AI Assistant (full screen)', 'AI Assistant (sidebar)', 'AI Assistant (floating)', 'Documents — AI search (docs-ai-search prototype)'],
  relatedComponents: ['ai-suggestions', 'ai-attachment', 'ai-steps', 'ai-overview', 'textarea'],
  codeSnippet: `<!-- Docked composer -->
<fvdr-ai-composer
  [busy]="engine.streaming()"
  (submitted)="send($event)"
  (contextRequested)="openDocPicker()"
  (voiceRequested)="startDictation()"
></fvdr-ai-composer>

<!-- Pre-filled from a suggestion chip (two-way value) -->
<fvdr-ai-composer [(value)]="prompt" (submitted)="send($event)"></fvdr-ai-composer>

<!-- Minimal: no add-context, no voice -->
<fvdr-ai-composer
  placeholder="Ask about this document…"
  [showAddContext]="false"
  [showVoice]="false"
  (submitted)="send($event)"
></fvdr-ai-composer>

<!-- AI unavailable -->
<fvdr-ai-composer [disabled]="true" placeholder="AI assistant is disabled for this data room"></fvdr-ai-composer>

<!-- Inline — one-row follow-up embedded in a page -->
<fvdr-ai-composer
  layout="inline"
  placeholder="Write a message..."
  [showAddContext]="false"
  (submitted)="askFollowUp($event)"
></fvdr-ai-composer>`,
  claudePrompt:
    'Implement fvdr-ai-composer (FVDR DS, AI Assistant section). Inputs: placeholder (default "Ask AI assistant anything ..."), busy:boolean (streaming — disables send), disabled:boolean (whole composer inert), showAddContext:boolean=true, showVoice:boolean=true, layout:"stacked"|"inline"="stacked" (export type AiComposerLayout), value:string (two-way with valueChange). Outputs: submitted:string (trimmed, clears the field), contextRequested, voiceRequested. Public focus() method puts the caret in the textarea. Enter submits, Shift+Enter inserts a newline. The textarea starts at rows=1 and auto-grows to max-height 160px, then scrolls. Container: --radius-lg, 1px --color-divider, --space-3 padding, border turns --color-primary-500 on :focus-within. Send button 32×32, --radius-md, background --color-primary-500 → --color-primary-600 on hover, muted to --color-primary-200 when it cannot send. Ghost buttons are 32×32 with --radius-sm and --color-hover-bg on hover. Use fvdr-icon (plus / mic / send) — never inline SVG. layout="inline" (.composer--inline) puts textarea and buttons in one row: flex-direction row, align-items center, gap --space-2, --radius-sm, padding --space-2 --space-2 --space-2 --space-4, hides the bar spacer and gives the send button --radius-sm. Default layout is "field" (approved chat). Inputs: scopeLabel (shows the scope tab), scopeResettable, resetLabel; outputs stopped, scopeClicked, scopeReset. showAddContext / showVoice are off by default — they are not in the approved design. "stacked" and "inline" stay for older surfaces.',
};

const aiSteps: ComponentDocEntry = {
  id: 'ai-steps',
  name: 'AI Steps',
  selector: 'fvdr-ai-steps',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=1269-171054',
  category: 'ai',
  status: 'beta',
  description:
    'The reasoning trace of an assistant turn. While streaming it shows the Thinking Orbs pill carrying the live step label plus a Stop button; when the turn finishes it collapses to a single "Thought for Ns" row that expands back into the full step list — the audit trail a data room needs. Approved chat (Figma AI-Assistant V0–V1.1): streaming shows the green VDR mark + "Thinking…"; done collapses to "Completed 4 steps · 34 s ›" (Body 3, secondary), the chevron turns when the steps are open. Stop lives in the composer.',
  whenToUse: [
    'Above every assistant answer that involved search, retrieval or multi-step work',
    'Whenever the user must be able to audit how an answer was reached',
    'To host the Stop control while a response streams',
  ],
  whenNotToUse: [
    'Instant answers with no intermediate work (show the answer alone)',
    'Generic page or file loading (use Progress or the spinner icon)',
    'Background jobs the user did not trigger from the chat',
  ],
  anatomy: [
    { index: 1, part: 'Live header',    spec: 'fvdr-thinking-orbs (size 32, dots 1.2) with the newest step label + Stop' },
    { index: 2, part: 'Stop button',    spec: 'height 24px · 1px --color-divider · radius 4px · font-size 12px' },
    { index: 3, part: 'Summary row',    spec: '"Thought for Ns" · 14px --color-text-secondary · underline on hover' },
    { index: 4, part: 'Step list',      spec: 'left rule 1px --color-divider · padding-left 20px · gap 4px' },
    { index: 5, part: 'Step row',       spec: 'label ▸ detail · 13px · result rows bold in --color-text-primary' },
  ],
  states: [
    { name: 'Streaming',  description: 'Orbs pill spins with the live label; rows fade in one by one (200ms translateY); Stop is available.' },
    { name: 'Collapsed',  description: 'Default once done — one "Thought for Ns" row. Never reports 0s; rounds up to 1s.' },
    { name: 'Expanded',   description: 'Full step list revealed under the summary for auditing.' },
    { name: 'Cancelled',  description: 'User hit Stop — the summary reads "Stopped after N steps" and keeps the partial trace.' },
  ],
  tokens: [
    { token: '--color-divider',        value: '#DEE0EB', usage: 'Left rule of the step list · Stop border' },
    { token: '--color-text-secondary', value: '#5F616A', usage: 'Summary row · step labels' },
    { token: '--color-text-primary',   value: '#1F2129', usage: 'Result-row labels (semibold)' },
    { token: '--color-stone-500',      value: '#BBBDC8', usage: '▸ separator' },
    { token: '--space-5',              value: '20px',    usage: 'Step-list indent' },
  ],
  usedIn: ['AI Assistant (full screen)', 'AI Assistant (sidebar)', 'AI Assistant (floating)'],
  relatedComponents: ['ai-tool-call', 'ai-bubble'],
  codeSnippet: `<fvdr-ai-steps
  [steps]="message.steps"
  [streaming]="message.streaming"
  [expanded]="message.stepsExpanded"
  [cancelled]="message.cancelled"
  [thoughtMs]="message.thoughtMs"
  (toggled)="toggleSteps(message.id)"
  (stopped)="engine.stop()"
></fvdr-ai-steps>

<!-- AiStep shape -->
const step: AiStep = {
  id: 's1',
  label: 'Found 6 results',
  kind: 'result',            // 'thought' | 'result'
  detail: 'in /Financials',
  done: true,
};`,
  claudePrompt:
    'Implement fvdr-ai-steps (FVDR DS, AI Assistant section). Inputs: steps:AiStep[], streaming:boolean, expanded:boolean, cancelled:boolean, thoughtMs:number. Outputs: toggled, stopped. AiStep = { id, label, kind: "thought"|"result", detail?, done }. While streaming: render fvdr-thinking-orbs [label]=last step label [size]=32 [dots]=1.2 next to a small Stop button, and show every step row. When not streaming: render one summary button — "Thought for Ns" where N = max(1, round(thoughtMs/1000)), or "Stopped after N steps" when cancelled — which toggles the row list. Rows sit in a ul with a 1px --color-divider left rule, 20px indent, "label ▸ detail" layout, 13px, result rows bold in --color-text-primary. Rows animate in with a 0.2s opacity + translateY(-2px). Tokens only, no raw hex. Summary reads "Completed N steps · Ns". showStop (default false) brings back the inline Stop; showLiveSteps (default false) lists steps while streaming.',
};

const aiBubble: ComponentDocEntry = {
  id: 'ai-bubble',
  name: 'AI Bubble',
  selector: 'fvdr-ai-bubble',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=1769-38963',
  category: 'ai',
  status: 'beta',
  description:
    'The container of a single conversation turn. A user turn is a right-aligned grey bubble capped at 70% of the column; an assistant turn is the full-width reading column with no tint, so answer blocks and reports can carry their own structure. Approved chat (Figma AI-Assistant V0–V1.1): user turn — stone-200 fill, radius 16, padding 16, Body 2; assistant turn — no fill, its parts 8 apart.',
  whenToUse: [
    'Wrapping every turn in a transcript',
    'Rendering a user prompt (text) or an assistant answer (projected content)',
    'Keeping the same turn rhythm across full-screen, sidebar and floating shells',
  ],
  whenNotToUse: [
    'System notices or errors (use AI Error or Inline Message)',
    'Q&A threads between participants — that is the Q&A module, not the assistant',
    'Toast-style transient feedback (use Toast)',
  ],
  anatomy: [
    { index: 1, part: 'Turn wrapper',      spec: 'flex column · gap 12px · align-items flex-end for user turns' },
    { index: 2, part: 'User bubble',       spec: 'max-width 70% (85% ≤768px) · --color-stone-200 · radius 12px · padding 12/16px' },
    { index: 3, part: 'Text',              spec: 'font-size 15px · line-height 22px · white-space pre-wrap' },
    { index: 4, part: 'Assistant column',  spec: 'max-width 100% · transparent · no padding — projected content only' },
  ],
  states: [
    { name: 'User',      description: 'Right-aligned, grey surface, capped width — reads as "what I asked".' },
    { name: 'Assistant', description: 'Full-width transparent column — reads as "the room answering", and lets tables and reports breathe.' },
  ],
  tokens: [
    { token: '--color-stone-200',    value: '#F7F7F7', usage: 'User bubble background' },
    { token: '--color-text-primary', value: '#1F2129', usage: 'Bubble text' },
    { token: '--radius-lg',          value: '12px',    usage: 'Bubble radius' },
    { token: '--space-3',            value: '12px',    usage: 'Vertical padding · turn gap' },
    { token: '--space-4',            value: '16px',    usage: 'Horizontal padding' },
  ],
  usedIn: ['AI Assistant (full screen)', 'AI Assistant (sidebar)', 'AI Assistant (floating)'],
  relatedComponents: ['ai-steps', 'ai-actions', 'ai-citation'],
  codeSnippet: `<!-- User turn -->
<fvdr-ai-bubble role="user" [text]="message.text"></fvdr-ai-bubble>

<!-- Assistant turn — steps, answer and actions projected in -->
<fvdr-ai-bubble role="assistant">
  <fvdr-ai-steps [steps]="message.steps" [streaming]="message.streaming"></fvdr-ai-steps>
  <p>{{ message.answer.text }}</p>
  <fvdr-ai-actions (copyRequested)="copy(message)"></fvdr-ai-actions>
</fvdr-ai-bubble>`,
  claudePrompt:
    'Implement fvdr-ai-bubble (FVDR DS, AI Assistant section). Inputs: role:"user"|"assistant" (default "user"), text:string (convenience for plain-text turns). Content is projected via ng-content so richer turns compose. User turns: flex column aligned flex-end, bubble max-width 70% (85% under 768px), background --color-stone-200, --radius-lg, padding --space-3 --space-4, font-size 15px/22px, white-space pre-wrap. Assistant turns: max-width 100%, transparent background, no radius, no padding. Tokens only.',
};

const aiCitation: ComponentDocEntry = {
  id: 'ai-citation',
  name: 'AI Citation',
  selector: 'fvdr-ai-citation',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=1769-38978',
  category: 'ai',
  status: 'beta',
  description:
    'A source reference from an AI answer to the document (and page) it came from. The trust primitive of the whole assistant: in a data room a generated sentence is worthless unless the reader can open the page it was drawn from. Three variants: inline (link), pill (bordered chip in a source row) and chip (grey 4px tag that sits mid-sentence in an AI Overview). `highlight` marks every occurrence of a keyword inside the name — for keyword-search results. Approved chat (Figma AI-Assistant V0–V1.1): variant="number" — the 24px stone box with the source number inside the answer text; the file name goes to the tooltip.',
  whenToUse: [
    'Under or after every generated claim, key point or figure',
    'As a row of sources beneath a paragraph (pill variant)',
    'Alongside a numbered source list (pass index)',
    'Mid-sentence inside AI Overview prose, at body size (chip variant)',
    'Keyword-search results where the matched term must be visible in the name (highlight)',
  ],
  whenNotToUse: [
    'Linking to a document outside an AI answer (use a plain link or the document row)',
    'Filters and tags (use Chip)',
    'When the source cannot actually be opened by this user — omit it and show the permission note instead',
  ],
  anatomy: [
    { index: 1, part: 'Index marker', spec: 'optional · min-width 16px · --color-primary-50 bg · 10px semibold --color-primary-700' },
    { index: 2, part: 'File icon',    spec: 'fvdr-file-icon 20×18px · matches the document extension' },
    { index: 3, part: 'Name',         spec: '12px · --color-primary-500 (inline) · ellipsis on overflow' },
    { index: 4, part: 'Page',         spec: '"· p. 12" · --color-text-secondary' },
    { index: 5, part: 'Pill border',  spec: 'pill variant only · 1px --color-divider · radius 9999px' },
    { index: 6, part: 'Chip',         spec: 'chip variant only · height 24px · --color-stone-200 bg · 1px --color-divider · radius 4px · 14px --color-text-primary' },
    { index: 7, part: 'Keyword mark', spec: '<mark> around each highlight match · --color-highlight-mark bg · inherits text colour' },
  ],
  states: [
    { name: 'Inline',  description: 'Link-styled, no border — sits at the end of a sentence or under a key point.' },
    { name: 'Pill',    description: 'Bordered chip on white — for a row of sources under a paragraph.' },
    { name: 'Chip',    description: 'Grey 4px tag at body size, vertically centred in the line — reads as part of the sentence in an AI Overview (Figma AI-Assistant 234:13029).' },
    { name: 'Highlighted', description: 'highlight="nda" wraps every case-insensitive match of the keyword in a yellow mark; works with every variant.' },
    { name: 'Hover',   description: 'Inline underlines and darkens; pill fills with --color-hover-bg and darkens its border; chip fills with --color-hover-bg, border --color-stone-500.' },
  ],
  tokens: [
    { token: '--color-primary-500',    value: '#2C9C74', usage: 'Inline name colour' },
    { token: '--color-primary-600',    value: '#1C8269', usage: 'Hover' },
    { token: '--color-primary-50',     value: '#EBF8EF', usage: 'Index marker background' },
    { token: '--color-primary-700',    value: '#12695C', usage: 'Index marker text' },
    { token: '--color-divider',        value: '#DEE0EB', usage: 'Pill border' },
    { token: '--color-hover-bg',       value: '#ECEEF9', usage: 'Pill hover background' },
    { token: '--radius-full',          value: '9999px',  usage: 'Pill radius' },
    { token: '--font-size-xs',         value: '12px',    usage: 'Label size' },
    { token: '--color-stone-200',      value: '#F7F7F7', usage: 'Chip background' },
    { token: '--radius-sm',            value: '4px',     usage: 'Chip radius' },
    { token: '--font-size-base',       value: '14px',    usage: 'Chip label size' },
    { token: '--color-highlight-mark', value: '#FFDA07', usage: 'Keyword highlight background' },
  ],
  usedIn: ['AI Assistant (answers)', 'AI answer summary', 'AI due-diligence report', 'Documents — AI search (docs-ai-search prototype)'],
  relatedComponents: ['ai-source-list', 'ai-permission-note', 'ai-overview', 'doc-info-card', 'file-icon', 'chip'],
  codeSnippet: `<!-- Inline, end of a sentence -->
<fvdr-ai-citation
  label="Master Services Agreement.pdf"
  [page]="12"
  fileType="pdf"
  (opened)="openDoc(doc)"
></fvdr-ai-citation>

<!-- Numbered, matching a source list -->
<fvdr-ai-citation [index]="3" label="FY23 Audit.xlsx" fileType="xls" (opened)="openDoc(doc)"></fvdr-ai-citation>

<!-- Row of sources under a paragraph -->
<fvdr-ai-citation
  *ngFor="let s of answer.sources"
  variant="pill"
  [label]="s.name"
  [fileType]="s.type"
  (opened)="openDoc(s)"
></fvdr-ai-citation>

<!-- Chip — mid-sentence in an AI Overview, with the keyword marked -->
<p>
  The NDA is in
  <fvdr-ai-citation variant="chip" label="5.1 NDA — Acme.pdf" fileType="pdf" highlight="nda" (opened)="openDoc(doc)"></fvdr-ai-citation>
  and expires in March.
</p>`,
  claudePrompt:
    'Implement fvdr-ai-citation (FVDR DS, AI Assistant section). Inputs: label:string (required, document name), page?:number|string, index?:number, fileType:FvdrFileType="pdf", showIcon:boolean=true, variant:"inline"|"pill"|"chip"="inline", highlight:string="" (keyword to mark, case-insensitive). Output: opened. Renders a button: optional index marker (min-width 16px, height 16px, --color-primary-50 background, 10px semibold --color-primary-700, --radius-sm), then fvdr-file-icon, then the name (12px, ellipsis, no wrap), then "· p. N" in --color-text-secondary. Inline variant is link-styled in --color-primary-500 and underlines the name on hover. Pill variant adds a 1px --color-divider border, --radius-full, white background, --color-text-secondary text, and fills --color-hover-bg on hover. Chip variant: height 24px, padding 2px --space-2, gap --space-2, --color-stone-200 background, 1px --color-divider border, --radius-sm, 14px/20px --color-text-primary (page too), vertical-align middle; hover → --color-hover-bg + --color-stone-500 border, no underline. highlight: split the label on an escaped, case-insensitive RegExp and wrap matches in <mark> with --color-highlight-mark background and inherited colour. title/aria-label read "Open <name>, page <n>" / "Source: …". Tokens only. variant="number" renders only [index] as a 24px stone-300 box (Caption 1) — use it inside answer prose.',
};

const aiOverview: ComponentDocEntry = {
  id: 'ai-overview',
  name: 'AI Overview',
  selector: 'fvdr-ai-overview',
  category: 'ai',
  status: 'beta',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=234-13029',
  description:
    'An AI answer embedded at the top of a product page, above (or instead of) the regular results — the Documents page answers a question typed into Smart Search without opening the assistant. Gradient header with a sparkle, projected answer body, an action row with "Continue in AI Assistant", "What next?" follow-ups and an optional inline composer. Two header modes: collapse (V1, folds above a results table) and dismiss (V2, open-in-assistant + close, the card is the result).',
  whenToUse: [
    'A Smart Search query that reads as a question — answer it on the Documents page, above the matches',
    'Any page that can offer a cited summary before the raw list (search results, a folder, a report)',
    'When the user should be able to hand the thread over to the full AI Assistant',
  ],
  whenNotToUse: [
    'A running conversation — use AI Conversation inside AI Panel',
    'Plain keyword matches with nothing to summarise — show the results table alone',
    'System notices or tips (use Info Banner / Inline Message)',
    'Answers that cannot cite a document the user can open — show the permission note instead',
  ],
  anatomy: [
    { index: 1, part: 'Card',          spec: '--color-stone-0 · 1px --color-stone-300 · radius 4px · --shadow-card' },
    { index: 2, part: 'Header',        spec: 'min-height 48px · gradient --chip-bg-green → --chip-bg-indigo · sparkle 16px --color-primary-500 · 14px semibold title' },
    { index: 3, part: 'Header actions', spec: 'collapse: one 28×28 collapse/expand button (whole header clickable) · dismiss: link + close buttons' },
    { index: 4, part: 'Answer',        spec: 'ng-content · 14px/20px --color-text-primary · body padding 16px, gap 12px' },
    { index: 5, part: 'Action row',    spec: 'fvdr-ai-actions (copy · rate · more) + "Continue in AI Assistant" link in --color-primary-500' },
    { index: 6, part: 'What next?',    spec: 'semibold label + fvdr-ai-suggestions (max 3)' },
    { index: 7, part: 'Composer',      spec: 'optional fvdr-ai-composer layout="inline", no add-context' },
  ],
  states: [
    { name: 'Loading',   description: 'Body replaced by fvdr-thinking-orbs with loadingLabel ("Reading the documents…").' },
    { name: 'Answered',  description: 'Projected answer, action row, follow-ups and (optionally) the inline composer.' },
    { name: 'Collapsed', description: 'headerMode="collapse" only — folds to the header, border goes transparent. [(collapsed)] is two-way.' },
    { name: 'Dismiss header', description: 'headerMode="dismiss" — header carries Open in AI Assistant + Close; emits openInAssistant / dismissed (Figma 426:18769).' },
  ],
  tokens: [
    { token: '--color-stone-0',        value: '#FFFFFF', usage: 'Card background' },
    { token: '--color-stone-300',      value: '#ECEEF9', usage: 'Card border' },
    { token: '--shadow-card',          value: '0 1px 4px rgba(0,0,0,.08)', usage: 'Card elevation' },
    { token: '--chip-bg-green',        value: '#EAF6ED', usage: 'Header gradient start' },
    { token: '--chip-bg-indigo',       value: '#F0F0FF', usage: 'Header gradient end' },
    { token: '--color-primary-500',    value: '#2C9C74', usage: 'Sparkle · Continue link' },
    { token: '--color-text-primary',   value: '#1F2129', usage: 'Title · answer text' },
    { token: '--color-text-secondary', value: '#5F616A', usage: 'Header icon buttons' },
    { token: '--radius-sm',            value: '4px',     usage: 'Card radius' },
    { token: '--space-4',              value: '16px',    usage: 'Body padding' },
  ],
  usedIn: ['Documents — AI search (docs-ai-search prototype)'],
  relatedComponents: ['smart-search', 'ai-citation', 'ai-actions', 'ai-suggestions', 'ai-composer'],
  codeSnippet: `<!-- V1 — collapsible, above the results table -->
<fvdr-ai-overview
  [(collapsed)]="overviewCollapsed"
  [loading]="answering"
  [followUps]="['Who signed it?', 'When does it expire?']"
  (openInAssistant)="continueInAssistant()"
  (followUpChosen)="ask($event)"
>
  The NDA with Acme is in
  <fvdr-ai-citation variant="chip" label="5.1 NDA — Acme.pdf" fileType="pdf" (opened)="openDoc(nda)"></fvdr-ai-citation>
  and expires on 12 March 2025.
</fvdr-ai-overview>

<!-- V2 — the card is the result: dismiss header + inline follow-up -->
<fvdr-ai-overview
  headerMode="dismiss"
  [showComposer]="true"
  [(composerValue)]="followUp"
  (promptSubmitted)="ask($event)"
  (dismissed)="closeOverview()"
  (openInAssistant)="continueInAssistant()"
>…answer…</fvdr-ai-overview>`,
  claudePrompt:
    'Implement fvdr-ai-overview (FVDR DS, AI Assistant section; Figma AI-Assistant Vhy3jLaJ9nasbzTtqbu3qB, V1 234:13029, V2 426:18769). Inputs: title="AI Overview", headerMode:"collapse"|"dismiss"="collapse" (export type AiOverviewHeaderMode), collapsed:boolean (two-way with collapsedChange, collapse mode only), loading:boolean, loadingLabel="Reading the documents…", showActions=true, rating:AiRating, continueLabel="Continue in AI Assistant" (empty hides it), followUps:string[], followUpsLabel="What next?", showComposer=false, composerPlaceholder="Write a message...", composerValue (two-way with composerValueChange). Outputs: openInAssistant, dismissed, followUpChosen:string, promptSubmitted:string, rated:AiRating, copyRequested, moreRequested. Section card: --color-stone-0, 1px --color-stone-300, --radius-sm, --shadow-card, overflow hidden; collapsed → transparent border. Header min-height 48px, linear-gradient(90deg, --chip-bg-green, --chip-bg-indigo), fvdr-icon "sparkle" in --color-primary-500, 14px semibold h2; collapse mode → whole header toggles plus a 28×28 collapse/expand icon button with aria-expanded; dismiss mode → link + close icon buttons. Body (padding --space-4, gap --space-3): fvdr-thinking-orbs while loading, else ng-content answer, a foot row with fvdr-ai-actions [showRegenerate]=false (projected "more" button) and the continue link, fvdr-ai-suggestions [max]=3 after the "What next?" label, and fvdr-ai-composer layout="inline" [showAddContext]=false when showComposer. Tokens only, fvdr-icon only.',
};

const aiStatList: ComponentDocEntry = {
  id: 'ai-stat-list',
  name: 'AI Stat List',
  selector: 'fvdr-ai-stat-list',
  category: 'ai',
  status: 'beta',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=169-14737',
  description:
    'A few headline numbers an AI answer computed, with where they came from. Title, a scope meta line ("Project Nova · Last 7 days"), then a bordered box of label / value rows (bold lead value + optional plain note, e.g. "8 of 50 (16 %)") and a provenance footnote. The footnote is the audit trail — keep it (Figma 169:14737, in context 324:29930).',
  whenToUse: [
    'Analytics questions answered with 2–6 headline figures ("How active was the room this week?")',
    'Counts and ratios where the scope and freshness must be stated next to the numbers',
    'The summary block above a ranked bar list or people table in the same answer',
  ],
  whenNotToUse: [
    'Comparing many entities against each other — use AI Bar List',
    'Lists of people or events — use AI People Table',
    'A single number in running prose — just write it in the answer text',
    'Dashboard KPI tiles outside an AI answer — use the regular dashboard widgets',
  ],
  anatomy: [
    { index: 1, part: 'Title',    spec: '14px/20px semibold --color-text-primary' },
    { index: 2, part: 'Meta',     spec: '12px/16px --color-text-secondary · items joined by a 2px dot' },
    { index: 3, part: 'Box',      spec: 'inline-flex · min-width 280px · padding 16px · 1px --color-divider · radius 4px' },
    { index: 4, part: 'Stat row', spec: 'grid label | value · column-gap 32px · 4px vertical padding · value semibold, note regular' },
    { index: 5, part: 'Footnote', spec: '12px/16px --color-text-secondary · source + freshness' },
  ],
  states: [
    { name: 'Default',    description: 'Title, meta, stat rows and footnote.' },
    { name: 'With notes', description: 'AiStat.note adds a plain continuation after the bold value ("of 50 (16 %)").' },
    { name: 'Bare',       description: 'Empty title hides the header; empty footnote hides the provenance line (avoid — keep the source).' },
  ],
  tokens: [
    { token: '--color-text-primary',   value: '#1F2129', usage: 'Title · labels · values' },
    { token: '--color-text-secondary', value: '#5F616A', usage: 'Meta line · dot · footnote' },
    { token: '--color-divider',        value: '#DEE0EB', usage: 'Box border' },
    { token: '--radius-sm',            value: '4px',     usage: 'Box radius' },
    { token: '--space-4',              value: '16px',    usage: 'Box padding · gap to footnote' },
    { token: '--space-8',              value: '32px',    usage: 'Label / value column gap' },
  ],
  usedIn: ['Dashboard & Activity log — AI search (analytics-ai-search prototype)'],
  relatedComponents: ['ai-bar-list', 'ai-people-table', 'ai-overview'],
  codeSnippet: `<fvdr-ai-stat-list
  title="Activity this week"
  [meta]="['Project Nova', 'Last 7 days']"
  [stats]="[
    { label: 'Total sign-ins', value: '63' },
    { label: 'Active users', value: '8', note: 'of 50 (16 %)' },
    { label: 'Documents viewed', value: '214' }
  ]"
  footnote="Calculated from activity log · Updated 2 min ago"
></fvdr-ai-stat-list>`,
  claudePrompt:
    'Implement fvdr-ai-stat-list (FVDR DS, AI Assistant section; Figma AI-Assistant Vhy3jLaJ9nasbzTtqbu3qB, 169:14737 in context 324:29930). Inputs: title="", meta:string[]=[] (scope facts joined with a 2px round dot in --color-text-secondary), stats:AiStat[] (export interface AiStat { label; value; note? }), footnote="". Layout: section column gap --space-2; header h3 14px/20px semibold, meta 12px/16px --color-text-secondary. Box: inline-flex column, gap --space-4, align-self flex-start, min-width 280px, padding --space-4, 1px --color-divider border, --radius-sm. Stats as <dl>: each row a grid (minmax(140px,auto) 1fr), column-gap --space-8, padding --space-1 0, 14px/20px; <dd> holds <strong> semibold value + optional plain " note". Footnote 12px/16px --color-text-secondary. Font tokens with px fallbacks, tokens only.',
};

const aiBarList: ComponentDocEntry = {
  id: 'ai-bar-list',
  name: 'AI Bar List',
  selector: 'fvdr-ai-bar-list',
  category: 'ai',
  status: 'beta',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=174-4982',
  description:
    'A ranked horizontal bar list — one bar per entity (bidder group, user, folder), scaled against the leader. Title + meta, then a bordered box with a chart title, the bars (label · track · formatted value) and a provenance footnote. Bars under lowShare of the leader turn grey: that is the "gone quiet" signal the answer text usually points at (Figma 174:4982, in context 367:20630).',
  whenToUse: [
    'Comparing one metric across 3–10 entities ("Which bidder group spent the most time?")',
    'Engagement answers where a quiet entity should stand out',
    'Under an AI Stat List when the headline numbers need a breakdown',
  ],
  whenNotToUse: [
    'A handful of unrelated headline numbers — use AI Stat List',
    'Trends over time — a bar list has no time axis',
    'Individual people with dates — use AI People Table',
    'Long tails of 20+ items — summarise and link to the full report instead',
  ],
  anatomy: [
    { index: 1, part: 'Title + meta', spec: '14px/20px semibold title · 12px/16px --color-text-secondary meta, dot-joined' },
    { index: 2, part: 'Box',          spec: 'max-width 632px · padding 16px · 1px --color-stone-300 · radius 4px' },
    { index: 3, part: 'Chart title',  spec: '14px/20px semibold' },
    { index: 4, part: 'Bar row',      spec: 'grid 72px | 1fr | 80px · gap 12px · label ellipsis' },
    { index: 5, part: 'Track / fill', spec: 'height 14px · track --color-stone-300 · fill --color-primary-500 (low: --color-stone-500) · min 14px' },
    { index: 6, part: 'Value',        spec: '12px/16px semibold, no wrap' },
    { index: 7, part: 'Footnote',     spec: '12px/16px --color-text-secondary' },
  ],
  states: [
    { name: 'Default', description: 'Bars in --color-primary-500, widths scaled to the largest value.' },
    { name: 'Low',     description: 'value / max < lowShare (default 0.1) → the fill turns --color-stone-500.' },
    { name: 'Animated', description: 'Width transitions 0.4s ease when items change.' },
  ],
  tokens: [
    { token: '--color-primary-500',    value: '#2C9C74', usage: 'Bar fill' },
    { token: '--color-stone-500',      value: '#BBBDC8', usage: 'Low bar fill' },
    { token: '--color-stone-300',      value: '#ECEEF9', usage: 'Track · box border' },
    { token: '--color-text-primary',   value: '#1F2129', usage: 'Titles · labels · values' },
    { token: '--color-text-secondary', value: '#5F616A', usage: 'Meta · footnote' },
    { token: '--radius-sm',            value: '4px',     usage: 'Box · track · fill radius' },
    { token: '--space-3',              value: '12px',    usage: 'Row column gap' },
    { token: '--space-4',              value: '16px',    usage: 'Box padding' },
  ],
  usedIn: ['Dashboard & Activity log — AI search (analytics-ai-search prototype)'],
  relatedComponents: ['ai-stat-list', 'ai-people-table', 'ai-overview'],
  codeSnippet: `<fvdr-ai-bar-list
  title="Buyer engagement, this week"
  [meta]="['Project Nova', 'Last 7 days']"
  chartTitle="Time spent by bidder group"
  [items]="[
    { label: 'Bidder A', value: 860, display: '14 h 20 m' },
    { label: 'Bidder B', value: 510, display: '8 h 30 m' },
    { label: 'Bidder C', value: 40,  display: '40 m' }
  ]"
  footnote="Calculated from activity log · Updated 2 min ago"
></fvdr-ai-bar-list>`,
  claudePrompt:
    'Implement fvdr-ai-bar-list (FVDR DS, AI Assistant section; Figma AI-Assistant Vhy3jLaJ9nasbzTtqbu3qB, 174:4982 in context 367:20630). Inputs: title="", meta:string[]=[], chartTitle="", items:AiBarItem[] (export interface AiBarItem { label; value:number; display:string }), footnote="", lowShare=0.1. The host sorts items; the component scales each fill to value / max(values) as a width %. Header like fvdr-ai-stat-list (14px semibold title, 12px --color-text-secondary meta joined by a 2px dot). Box: column, gap --space-2, max-width 632px, padding --space-4, 1px --color-stone-300, --radius-sm. Chart title 14px semibold. Bars as <ul>: row grid 72px 1fr 80px, column-gap --space-3; label 14px ellipsis; track 14px tall --color-stone-300, --radius-sm, overflow hidden, role="img" with aria-label "label: display"; fill --color-primary-500, min-width 14px, transition width .4s; fill --color-stone-500 when value/max < lowShare; value 12px semibold. Footnote 12px --color-text-secondary. Tokens only, font tokens with px fallbacks.',
};

const aiPeopleTable: ComponentDocEntry = {
  id: 'ai-people-table',
  name: 'AI People Table',
  selector: 'fvdr-ai-people-table',
  category: 'ai',
  status: 'beta',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=190-18236',
  description:
    'Who did something, from which group, and when — the AI answer block for activity questions ("Who downloaded the SPA this week?"). Title + meta, a bordered table (#, avatar + name + email, group, sortable date column) that scrolls inside a fixed height under a sticky header, then a footer with "Showing N of M", a link to the full report and Share / Export list. The answer shows a slice; the report stays the source of truth (Figma 190:18236, in context 496:61652).',
  whenToUse: [
    'Activity questions whose answer is a list of people with a timestamp (downloads, sign-ins, views)',
    'When the result is a slice of a larger report the user may want to open',
    'Answers the user will likely share or export as-is',
  ],
  whenNotToUse: [
    'Aggregates per group — use AI Bar List',
    'Headline counts — use AI Stat List',
    'Documents rather than people — use AI Answer Doc List',
    'The full participants management table — use fvdr-table on the Participants page',
  ],
  anatomy: [
    { index: 1, part: 'Title + meta', spec: '14px/20px semibold title · 12px/16px --color-text-secondary meta, dot-joined' },
    { index: 2, part: 'Box',          spec: 'max-width 660px · 1px --color-stone-300 · radius 4px · overflow hidden' },
    { index: 3, part: 'Header row',   spec: 'sticky · min-height 48px · --color-stone-200 · semibold · sort icon on the date column' },
    { index: 4, part: 'Row',          spec: 'grid 40px | name | group | date · min-height 56px · zebra --color-stone-100' },
    { index: 5, part: 'Person',       spec: 'fvdr-avatar md · 14px name + 12px --color-text-secondary email, ellipsis' },
    { index: 6, part: 'Scroll area',  spec: 'max-height maxHeight px (default 272) · overflow-y auto' },
    { index: 7, part: 'Footer',       spec: '"Showing N of M noun" · report link --color-primary-500 · Share / Export list secondary buttons' },
  ],
  states: [
    { name: 'Default',     description: 'Rows fit — no scroll, footer count equals rows.length.' },
    { name: 'Scrolling',   description: 'More rows than maxHeight — body scrolls under the sticky header.' },
    { name: 'Slice',       description: 'total > rows.length → "Showing 5 of 23 downloads" + View activity log link.' },
    { name: 'No link',     description: 'reportLinkLabel="" hides the report link.' },
  ],
  tokens: [
    { token: '--color-stone-300',      value: '#ECEEF9', usage: 'Box border · footer divider' },
    { token: '--color-stone-200',      value: '#F7F7F7', usage: 'Header row background' },
    { token: '--color-stone-100',      value: '#FAFAFA', usage: 'Zebra rows' },
    { token: '--color-text-primary',   value: '#1F2129', usage: 'Cells · names' },
    { token: '--color-text-secondary', value: '#5F616A', usage: 'Emails · meta · sort icon' },
    { token: '--color-primary-500',    value: '#2C9C74', usage: 'Report link' },
    { token: '--radius-sm',            value: '4px',     usage: 'Box radius' },
    { token: '--space-4',              value: '16px',    usage: 'Row padding · column gap' },
  ],
  usedIn: ['Dashboard & Activity log — AI search (analytics-ai-search prototype)'],
  relatedComponents: ['ai-stat-list', 'ai-bar-list', 'ai-overview', 'avatar', 'button'],
  codeSnippet: `<fvdr-ai-people-table
  title="Who downloaded the SPA"
  [meta]="['Project Nova', 'Last 7 days']"
  [rows]="downloads"
  [total]="23"
  noun="downloads"
  whenLabel="Downloaded"
  (reportRequested)="openActivityLog()"
  (shared)="share()"
  (exported)="exportList()"
></fvdr-ai-people-table>`,
  claudePrompt:
    'Implement fvdr-ai-people-table (FVDR DS, AI Assistant section; Figma AI-Assistant Vhy3jLaJ9nasbzTtqbu3qB, 190:18236 in context 496:61652). Inputs: title="", meta:string[]=[], rows:AiPersonRow[] (export interface AiPersonRow { id; name; email; initials; group; when }), total?:number, noun="rows", whenLabel="Date", reportLinkLabel="View activity log" (empty hides it), maxHeight=272. Outputs: shared, exported, reportRequested. Header like fvdr-ai-stat-list. Box: max-width 660px, 1px --color-stone-300, --radius-sm, overflow hidden. Table (role="table") scrolls with overflow-y auto inside [style.max-height.px]=maxHeight; rows are a grid 40px / minmax(160px,1.2fr) / minmax(100px,1fr) / minmax(160px,1fr), min-height 56px, padding 0 --space-4, column-gap --space-4, odd body rows --color-stone-100. Header row sticky top 0, min-height 48px, --color-stone-200, semibold, date column with fvdr-icon "sort" in --color-text-secondary. Name cell: fvdr-avatar size md + name / 12px secondary email with ellipsis. Footer: border-top --color-stone-300, padding --space-3 --space-4, "Showing {rows.length} of {total ?? rows.length} {noun}" 12px, link button --color-primary-500 (hover --color-primary-600 underline), spacer, fvdr-btn secondary m "Share" and "Export list". Tokens only, fvdr-icon only.',
};

const aiActions: ComponentDocEntry = {
  id: 'ai-actions',
  name: 'AI Actions',
  selector: 'fvdr-ai-actions',
  category: 'ai',
  status: 'beta',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=1068-131126',
  description:
    'The action row under a finished assistant turn — regenerate, copy, and thumbs up/down. Copy confirms itself with a transient check; the rating is a toggle, so clicking the active thumb clears it. This is the feedback loop that tells us whether the assistant is trusted. Approved chat (Figma AI-Assistant V0–V1.1): "N sources" pill (stone fill, chain icon, Body 2) · copy · like · dislike · regenerate · "1 minute ago" (Caption, placeholder). Icon buttons carry fvdrTooltip.',
  whenToUse: [
    'Under every completed assistant answer',
    'Wherever answer-level feedback should be collected',
    'As the host for extra answer actions (Export, Save to Q&A) via content projection',
  ],
  whenNotToUse: [
    'While the answer is still streaming (wait for done)',
    'Under a user turn',
    'For document-level actions — those belong on the document row or the action bar',
  ],
  anatomy: [
    { index: 1, part: 'Row',        spec: 'flex · gap 4px' },
    { index: 2, part: 'Regenerate', spec: '28×28 ghost · refresh icon' },
    { index: 3, part: 'Copy',       spec: '28×28 ghost · copy icon → check icon in primary for 1.6s' },
    { index: 4, part: 'Thumbs',     spec: '2 × 28×28 ghost · thumbs-up / thumbs-down · active in --color-primary-500' },
    { index: 5, part: 'Slot',       spec: 'ng-content — extra actions (Export, Save to Q&A)' },
  ],
  states: [
    { name: 'Default',  description: 'All icons in --color-text-secondary; hover fills --color-hover-bg.' },
    { name: 'Copied',   description: 'Copy swaps to the check icon in --color-primary-500 for copiedTimeout ms (default 1600).' },
    { name: 'Rated',    description: 'The chosen thumb stays --color-primary-500 with aria-pressed="true"; clicking it again clears the rating.' },
  ],
  tokens: [
    { token: '--color-text-secondary', value: '#5F616A', usage: 'Resting icon colour' },
    { token: '--color-text-primary',   value: '#1F2129', usage: 'Hover icon colour' },
    { token: '--color-hover-bg',       value: '#ECEEF9', usage: 'Hover background' },
    { token: '--color-primary-500',    value: '#2C9C74', usage: 'Active rating · copied confirmation' },
    { token: '--radius-sm',            value: '4px',     usage: 'Button radius' },
  ],
  usedIn: ['AI Assistant (full screen)', 'AI Assistant (sidebar)', 'AI Assistant (floating)'],
  relatedComponents: ['ai-bubble', 'ai-feedback-modal', 'ghost-btn'],
  codeSnippet: `<fvdr-ai-actions
  *ngIf="message.done"
  [rating]="message.rating"
  (regenerated)="regenerate(message)"
  (copyRequested)="copyAnswer(message)"
  (rated)="saveRating(message, $event)"
></fvdr-ai-actions>

<!-- Copy only, plus a projected export action -->
<fvdr-ai-actions [showRegenerate]="false" [showRating]="false" (copyRequested)="copy()">
  <fvdr-btn variant="link" size="s" label="Export report" (clicked)="export()"></fvdr-btn>
</fvdr-ai-actions>`,
  claudePrompt:
    'Implement fvdr-ai-actions (FVDR DS, AI Assistant section). Inputs: showRegenerate:boolean=true, showCopy:boolean=true, showRating:boolean=true, rating:"up"|"down"|null=null, copiedTimeout:number=1600. Outputs: regenerated, copyRequested, rated:("up"|"down"|null). Row of 28×28 ghost icon buttons (--radius-sm, --color-text-secondary, hover --color-hover-bg + --color-text-primary) using fvdr-icon: refresh, copy, thumbs-up, thumbs-down. On copy: emit copyRequested, swap the icon to "check" in --color-primary-500 for copiedTimeout ms. Rating is a toggle — clicking the active thumb sets it back to null; the active thumb is --color-primary-500 with aria-pressed. Ends with an ng-content slot for extra answer actions. Tokens only, no raw hex. Inputs sources (count → pill) and timestamp; output sourcesClicked. Order: sources, copy, like, dislike, regenerate, time.',
};

// ─────────────────────────────────────────────────────────────────────────────
// Conversation core
// ─────────────────────────────────────────────────────────────────────────────

/** Where the section's components are used unless the entry says otherwise. */
const AI_SHELLS = ['AI Assistant (full screen)', 'AI Assistant (sidebar)', 'AI Assistant (floating)'];

/** Section defaults — every AI component stays `beta` until the chat ships. */
const ai = (
  e: Omit<ComponentDocEntry, 'category' | 'status' | 'anatomy' | 'tokens' | 'usedIn'> &
    Partial<Pick<ComponentDocEntry, 'anatomy' | 'tokens' | 'usedIn'>>,
): ComponentDocEntry => ({
  ...e,
  category: 'ai',
  status: 'beta',
  anatomy: e.anatomy ?? [],
  tokens: e.tokens ?? [],
  usedIn: e.usedIn ?? AI_SHELLS,
});

const aiConversation = ai({
  id: 'ai-conversation',
  name: 'AI Conversation',
  selector: 'fvdr-ai-conversation',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=1769-38960',
  description:
    'The transcript itself: scrollable turn list, auto-scroll to the newest turn, a docked composer, and the swap to the empty state when there are no messages. Owns scroll behaviour — including the "jump to latest" affordance when the user has scrolled up mid-stream. Approved chat (Figma AI-Assistant V0–V1.1): 760 reading column; answer parts in order — steps summary, answer, actions row (sources pill … time), "What next?"; prompt docked at the bottom with "AI-generated – check for accuracy" under it.',
  whenToUse: [
    'Any surface that hosts a full assistant conversation',
    'Inside all three shells — full screen, right sidebar, floating panel',
  ],
  whenNotToUse: [
    'A one-shot inline prompt with a single answer (use AI Inline Prompt)',
    'Q&A threads between participants',
  ],
  relatedComponents: ['ai-bubble', 'ai-composer', 'ai-empty-state', 'ai-panel'],
  anatomy: [
    { index: 1, part: 'Scroll container', spec: "flex 1 · overflow-y auto · padding 24px" },
    { index: 2, part: 'Reading column',   spec: "max-width 720px · centred · turn gap 24px" },
    { index: 3, part: 'Jump to latest',   spec: "28px pill · --radius-full · --shadow-card · only when scrolled away" },
    { index: 4, part: 'Dock',             spec: "composer, padding 12/24/20px · --color-stone-0" },
    { index: 5, part: 'Empty state',      spec: "fvdr-ai-empty-state, swapped in at zero messages" },
  ],
  states: [
    { name: 'Empty',         description: "No messages — the empty state owns the whole area, composer centred." },
    { name: 'Following',     description: "Reader is at the bottom, so new content scrolls into view automatically." },
    { name: 'Scrolled away', description: "Reader moved up: auto-scroll stops and 'Jump to latest' appears. Yanking the view mid-read is the mistake this exists to prevent." },
    { name: 'Compact',       description: "Sidebar/floating: tighter gutters, no reading-column cap, stacked starters." },
  ],
  tokens: [
    { token: '--space-6',       value: '24px',                      usage: "Scroll padding · turn gap" },
    { token: '--radius-full',   value: '9999px',                    usage: "Jump-to-latest pill" },
    { token: '--shadow-card',   value: '0 1px 4px rgba(0,0,0,.08)', usage: "Jump-to-latest elevation" },
    { token: '--color-divider', value: '#DEE0EB',                   usage: "Pill border" },
    { token: '--color-stone-0', value: '#FFFFFF',                   usage: "Dock surface" },
  ],
  codeSnippet: `<fvdr-ai-conversation
  [messages]="conv.messages()"
  [streaming]="engine.streaming()"
  [compact]="mode !== 'fullscreen'"
  (promptSubmitted)="engine.send($event)"
  (stopRequested)="engine.stop()"
></fvdr-ai-conversation>`,
  claudePrompt:
    'Implement fvdr-ai-conversation (FVDR DS, AI Assistant section). Inputs: messages:AiChatMessage[], streaming:boolean, disabled:boolean, compact:boolean, greeting:string, placeholder:string, suggestions:string[], answerTemplate?:TemplateRef<{ $implicit: AiChatMessage }>. Outputs: promptSubmitted:string, stopRequested, stepsToggled:AiChatMessage, regenerated:AiChatMessage, copyRequested:AiChatMessage, rated:{message,rating}, docOpened:AiDocRef, contextRequested, voiceRequested. Renders fvdr-ai-empty-state at zero messages; otherwise a scroll container of fvdr-ai-bubble turns — fvdr-ai-steps, then answerTemplate or fvdr-ai-markdown, then fvdr-ai-source-list, fvdr-ai-permission-note and fvdr-ai-actions — with fvdr-ai-composer docked below. Track whether the reader is within 24px of the bottom: follow new content only then, otherwise show a "Jump to latest" pill. Reading column max-width 720px, dropped when compact. Source-list expansion is local view state keyed by turn id. AiChatMessage gains timeLabel and followUps. Inputs scopeLabel, scopeResettable, disclaimer; outputs sourcesRequested, scopeClicked, scopeReset; Stop comes from the composer.',
});

const aiEmptyState = ai({
  id: 'ai-empty-state',
  name: 'AI Empty State',
  selector: 'fvdr-ai-empty-state',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=2741-63496',
  description:
    'The zero-message screen: the vortex thinking orb (80px, bare — Figma AI-Assistant 115:9784), greeting, the composer, and scope-aware starter prompts. This is where the assistant teaches what it can do, so the starters must change with the scope the chat was opened from (data room vs folder vs single document). Approved chat (Figma AI-Assistant V0–V1.1): VDR mark (32, primary) and the greeting in one row (Sub 1), the field prompt 32 below; scopeLabel adds the scope tab.',
  whenToUse: [
    'First open of the assistant, or after starting a new chat',
    'Teaching the three or four things worth asking in this scope',
  ],
  whenNotToUse: [
    'Error or unavailable states (use AI Error / AI Consent Banner)',
    'An active transcript',
  ],
  relatedComponents: ['ai-suggestions', 'ai-composer', 'ai-conversation'],
  anatomy: [
    { index: 1, part: 'Orb', spec: 'fvdr-thinking-orbs vortex · 80×80, no pill, no label (56px compact) · --ai-orb-dot' },
    { index: 2, part: 'Greeting',   spec: "24px semibold · --color-text-primary" },
    { index: 3, part: 'Subtitle',   spec: "optional · 14px --color-text-secondary · max-width 420px" },
    { index: 4, part: 'Composer',   spec: "fvdr-ai-composer, max-width 680px" },
    { index: 5, part: 'Starters',   spec: "fvdr-ai-suggestions — wrap, or stack when compact" },
  ],
  states: [
    { name: 'Default',  description: "Greeting plus starters, everything centred in the available height." },
    { name: 'Compact',  description: "Sidebar/floating: 28px mark, 16px greeting, chips stacked." },
    { name: 'Busy',     description: "A first answer is already streaming — the composer's send is muted." },
    { name: 'Disabled', description: "AI unavailable: composer inert, starters still visible as an explanation of what it would do." },
  ],
  tokens: [
    { token: '--ai-orb-dot', value: '#3BAE5B', usage: 'Orb dots (dark #3DFF74)' },
    { token: '--font-size-2xl',     value: '24px',    usage: "Greeting" },
    { token: '--space-8',           value: '32px',    usage: "Gap between intro and actions" },
    { token: '--space-3',           value: '12px',    usage: "Composer ↔ starters gap" },
  ],
  codeSnippet: `<fvdr-ai-empty-state
  greeting="How can I help you today?"
  [suggestions]="scopedSuggestions()"
  (promptSubmitted)="send($event)"
></fvdr-ai-empty-state>`,
  claudePrompt:
    'Implement fvdr-ai-empty-state (FVDR DS, AI Assistant section). Inputs: greeting:string="How can I help you today?", subtitle:string, placeholder:string, suggestions:string[], compact:boolean, busy:boolean, disabled:boolean. Outputs: promptSubmitted:string, contextRequested, voiceRequested. Public focus() forwards to the composer. Centred column: an 80px bare fvdr-thinking-orbs (vortex, [showPill]=false [showLabel]=false), 24px semibold greeting, then an actions block (max-width 680px) holding fvdr-ai-composer and fvdr-ai-suggestions. Composer and suggestions travel together so compact shells can dock the pair; compact drops the orb to 56px, the greeting to 16px and stacks the chips. The mark is fvdr-icon "vdr-mark" in --color-primary-500 (no orb animation). Inputs scopeLabel / scopeResettable; outputs scopeClicked / scopeReset.',
});

const aiOrb = ai({
  id: 'ai-orb',
  name: 'AI Orb',
  selector: 'fvdr-ai-orb',
  description:
    'The assistant’s mark, taken from the designer’s renders (Figma AI-Assistant 622:9873 · Chat V2). `hero` is the glowing sphere with sparkles on the chat empty state; `inline` is the small gradient ball next to "Thinking…", a live step or a suggested next question. `thinking` spins a 2px angular-gradient ring around the inline ball.',
  whenToUse: [
    'Chat empty state, above the greeting (variant="hero")',
    'The "Thinking…" row and the live step of a streaming answer ([thinking]="true")',
    'In front of a suggested next question under an answer',
  ],
  whenNotToUse: [
    'Long-running progress with a percentage (use Progress)',
    'Loading a regular page or table (use the spinner icon)',
    'Decoration outside AI surfaces',
  ],
  relatedComponents: ['ai-empty-state', 'ai-steps'],
  anatomy: [
    { index: 1, part: 'Hero', spec: '120×120 box, 236px render with the glow spilling out · gentle 6s float' },
    { index: 2, part: 'Ball', spec: 'inline · size (default 20px) · render is 1.4× for its halo' },
    { index: 3, part: 'Ring', spec: 'thinking only · 2px conic gradient --ai-ring-start/mid/end · 1.1s spin' },
    { index: 4, part: 'Label', spec: 'optional · 14px --color-text-secondary · also the accessible name' },
  ],
  states: [
    { name: 'Idle',     description: 'Ball only — next-question suggestions.' },
    { name: 'Thinking', description: 'Ring spins and the ball breathes; role="status" when labelled.' },
    { name: 'Reduced motion', description: 'All animation stops; the ring stays visible.' },
  ],
  tokens: [
    { token: '--ai-ring-start', value: 'rgba(43,182,115,0)',   usage: 'Ring gradient start' },
    { token: '--ai-ring-mid',   value: 'rgba(25,175,194,0.9)', usage: 'Ring gradient peak' },
    { token: '--ai-ring-end',   value: 'rgba(90,123,240,0)',   usage: 'Ring gradient end' },
  ],
  codeSnippet: `<fvdr-ai-orb variant="hero"></fvdr-ai-orb>
<fvdr-ai-orb [thinking]="true" label="Thinking..."></fvdr-ai-orb>
<fvdr-ai-orb [showLabel]="false"></fvdr-ai-orb>`,
  claudePrompt:
    'Implement fvdr-ai-orb (FVDR DS, AI Assistant section; Figma AI-Assistant Vhy3jLaJ9nasbzTtqbu3qB 622:72586 hero, 627:80203 inline). Inputs: variant:"hero"|"inline"="inline" (export type AiOrbVariant), size=20 (inline ball px), thinking=false, label="", showLabel=true. Hero: 120px box with assets/ai/orb-hero.png drawn at 236px centred (glow overflows, pointer-events none, 6s float). Inline: assets/ai/orb-ball.png at 1.4×size; thinking grows the box to 1.4×size and adds a 2px ring — conic-gradient(--ai-ring-start, --ai-ring-mid, --ai-ring-end) masked to a ring, spinning 1.1s linear; the ball breathes 0.92↔1. role="status" + aria-label when labelled, aria-hidden otherwise; prefers-reduced-motion stops all animation.',
});

const aiSuggestions = ai({
  id: 'ai-suggestions',
  name: 'AI Suggestions',
  selector: 'fvdr-ai-suggestions',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=1165-164245',
  description:
    'Starter and follow-up prompt chips. Two behaviours worth separating: a starter sends immediately, while a follow-up may instead pre-fill the composer so the user can edit it before sending. Approved chat (Figma AI-Assistant V0–V1.1): layout="list" — "What next?" (Label S) over 40px rows: enter-arrow icon + Body 2, stone hover; 24 above.',
  whenToUse: [
    'Under the greeting in the empty state',
    'After an answer, to offer the obvious next question',
    'To surface scope-specific actions ("Summarize this folder")',
  ],
  whenNotToUse: [
    'Filtering a list (use Filter Button or Chip)',
    'More than four suggestions — the point is to narrow, not to browse',
  ],
  relatedComponents: ['ai-empty-state', 'ai-composer', 'chip'],
  anatomy: [
    { index: 1, part: 'Row',           spec: "flex · wrap · gap 8px" },
    { index: 2, part: 'Chip',          spec: "fvdr-chip variant grey · size l · clickable" },
    { index: 3, part: 'Stack variant', spec: "flex-column, chips full width — for narrow shells" },
  ],
  states: [
    { name: 'Select', description: "layout=\"select\": a checklist card (Figma What next · multiple selection) — title, options, optional free-text row, \"n selected\" and Send. Emits submitted(string[])." },
    { name: 'Wrap',   description: "Default — chips flow onto as many lines as they need." },
    { name: 'Stack',  description: "Narrow shells: one chip per line. A half-wrapped chip reads as broken." },
    { name: 'Capped', description: "Anything past `max` (default 4) is dropped — the point is to narrow, not to browse." },
  ],
  tokens: [
    { token: '--space-2',            value: '8px',     usage: "Gap between chips" },
    { token: '--color-stone-200',    value: '#F7F7F7', usage: "Chip surface (grey variant)" },
    { token: '--color-text-primary', value: '#1F2129', usage: "Chip label" },
  ],
  codeSnippet: `<fvdr-ai-suggestions
  [items]="['Summarize the documents in this folder', 'Show all documents missing signatures']"
  layout="wrap"
  behaviour="send"
  (chosen)="send($event)"
></fvdr-ai-suggestions>`,
  claudePrompt:
    'Build fvdr-ai-suggestions: items:string[], layout:"wrap"|"stack"="wrap", behaviour:"send"|"prefill"="send", max:number=4; output chosen:string. Renders fvdr-chip variant="grey" size="l" [clickable]="true" per item. layout="stack" for narrow shells. Keyboard: each chip is a real button in tab order. layout="select" renders the multi-select card: title, allowCustom, customPlaceholder; outputs submitted(string[]), dismissed. layout="list" + title="What next?" renders the follow-up rows under an answer (approved chat).',
});

const aiMarkdown = ai({
  id: 'ai-markdown',
  name: 'AI Markdown',
  selector: 'fvdr-ai-markdown',
  description:
    'The prose renderer for assistant answers — headings, paragraphs, ordered and bulleted lists, bold, tables, blockquotes and code, all mapped onto FVDR type and spacing tokens. Handles partial markdown while streaming (an unclosed list or table must not flash broken layout) and shows the caret at the end of the streamed text.',
  whenToUse: [
    'Any free-text assistant answer longer than a sentence',
    'Streaming text, where the markup arrives incomplete',
  ],
  whenNotToUse: [
    'Structured results that deserve a real component (use the AI Answer blocks)',
    'User-authored rich text (use Text Editor)',
  ],
  relatedComponents: ['ai-bubble', 'ai-citation', 'text-editor'],
  anatomy: [
    { index: 1, part: 'Block flow', spec: "flex column · gap 12px" },
    { index: 2, part: 'Headings',   spec: "h2 16px semibold · h3 15px — an answer never owns an h1" },
    { index: 3, part: 'Lists',      spec: "padding-left 20px · item gap 4px" },
    { index: 4, part: 'Code block', spec: "1px --color-divider · --radius-md · language label + copy button" },
    { index: 5, part: 'Table',      spec: "own overflow-x container so the transcript never scrolls sideways" },
    { index: 6, part: 'Caret',      spec: "2px blinking bar after the last block while streaming" },
  ],
  states: [
    { name: 'Static',         description: "Fully arrived answer — no caret." },
    { name: 'Streaming',      description: "Caret blinks after the last block; unterminated fences, lists and tables render without flashing broken layout." },
    { name: 'Code copied',    description: "The copy button swaps to a check for 1.6s." },
    { name: 'Reduced motion', description: "prefers-reduced-motion stops the caret blink." },
  ],
  tokens: [
    { token: '--font-size-md',        value: '15px',    usage: "Body text" },
    { token: '--line-height-relaxed', value: '24px',    usage: "Body leading" },
    { token: '--color-stone-200',     value: '#F7F7F7', usage: "Inline code background" },
    { token: '--color-stone-100',     value: '#FAFAFA', usage: "Code block surface · table header" },
    { token: '--color-divider',       value: '#DEE0EB', usage: "Code, table and quote rules" },
    { token: '--color-primary-500',   value: '#2C9C74', usage: "Links" },
  ],
  codeSnippet: `<fvdr-ai-markdown [source]="answer.text" [streaming]="message.streaming"></fvdr-ai-markdown>`,
  claudePrompt:
    'Build fvdr-ai-markdown: source:string, streaming:boolean. Renders a safe markdown subset — h2/h3, p, ul/ol, strong/em, inline code, fenced code with a copy button, tables, blockquote, links. Sanitize all HTML; never render raw user/model HTML. While streaming, tolerate unterminated blocks and render a blinking 2px caret after the last character. Type comes from --font-size-md/15px, line-height --line-height-relaxed/24px; block spacing from --space-3/--space-4.',
});

const aiToolCall = ai({
  id: 'ai-tool-call',
  name: 'AI Tool Call',
  selector: 'fvdr-ai-tool-call',
  description:
    'A collapsible card for one action the assistant took on the room — searched documents, read a file, drafted a Q&A answer, created a folder. Distinct from AI Steps: steps narrate, a tool call is an auditable operation with a target, a result and a status.',
  whenToUse: [
    'The assistant performed a real operation on the data room',
    'The operation has a target the user may want to inspect',
    'Write operations that need an explicit confirm-before-run',
  ],
  whenNotToUse: [
    'Plain reasoning narration (use AI Steps)',
    'Final answers (use the AI Answer blocks)',
  ],
  relatedComponents: ['ai-steps', 'ai-citation'],
  anatomy: [
    { index: 1, part: 'Card',         spec: "1px --color-divider · --radius-md · min-height 40px" },
    { index: 2, part: 'Chevron',      spec: "12px · hidden while a confirm is pending" },
    { index: 3, part: 'Icon + title', spec: "16px fvdr-icon · 14px title" },
    { index: 4, part: 'Target',       spec: "13px --color-text-secondary · ellipsised" },
    { index: 5, part: 'Status slot',  spec: "spinner · result count · check · attention · Confirm+Cancel" },
    { index: 6, part: 'Body',         spec: "projected result, revealed on expand, 1px top rule" },
  ],
  states: [
    { name: 'Running',       description: "Spinner on the right; the card is expandable but usually empty." },
    { name: 'Done',          description: "Result count, or a check when there is nothing to count." },
    { name: 'Error',         description: "Red border and attention icon; the body carries the reason." },
    { name: 'Needs confirm', description: "Green surface with Cancel/Run. Required for every write — a tool call must never run without an explicit click." },
  ],
  tokens: [
    { token: '--color-divider',     value: '#DEE0EB', usage: "Card border" },
    { token: '--color-primary-500', value: '#2C9C74', usage: "Confirm border · done check" },
    { token: '--color-primary-50',  value: '#EBF8EF', usage: "Pending-confirm surface" },
    { token: '--color-error-600',   value: '#E54430', usage: "Error border and icon" },
    { token: '--radius-md',         value: '8px',     usage: "Card radius" },
  ],
  codeSnippet: `<fvdr-ai-tool-call
  icon="search"
  title="Searched documents"
  target="/Financials/FY23"
  status="done"
  [resultCount]="6"
  [expanded]="false"
  (toggled)="expanded = !expanded"
  (confirmed)="runWrite()"
></fvdr-ai-tool-call>`,
  claudePrompt:
    'Build fvdr-ai-tool-call: icon:FvdrIconName, title:string, target?:string, status:"running"|"done"|"error"|"needs-confirm", resultCount?:number, expanded:boolean; outputs toggled, confirmed, cancelled. Collapsed row: icon, title, target in --color-text-secondary, status affordance on the right (spinner icon / check / error / Confirm+Cancel buttons). Expanded reveals the projected result. Border 1px --color-divider, --radius-md. needs-confirm is required for any write operation — it must never run without an explicit click.',
});

const aiAttachment = ai({
  id: 'ai-attachment',
  name: 'AI Attachment',
  selector: 'fvdr-ai-attachment',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=115-9497',
  description:
    'A context chip inside the composer: the documents or folders this prompt is pinned to. In a VDR the attachment is a reference to something already in the room, not an upload — so it carries the file icon, the name, and a remove affordance.',
  whenToUse: [
    'The user added explicit context via the composer\'s add-context button',
    'A chat opened from a document or folder, which seeds the first attachment',
  ],
  whenNotToUse: [
    'Sources of an answer (use AI Citation)',
    'Uploading new files into the room (use Drop Area)',
  ],
  relatedComponents: ['ai-composer', 'ai-scope-bar', 'chip', 'file-icon'],
  anatomy: [
    { index: 1, part: 'Chip',      spec: "26px tall · 1px --color-divider · --radius-sm · white" },
    { index: 2, part: 'File icon', spec: "fvdr-file-icon 20×18px" },
    { index: 3, part: 'Name',      spec: "12px · ellipsised" },
    { index: 4, part: 'Meta',      spec: "optional '24 docs' · --color-text-secondary" },
    { index: 5, part: 'Remove',    spec: "18px close button" },
  ],
  states: [
    { name: 'Ready',         description: "The document is indexed and will be used as context." },
    { name: 'Indexing',      description: "Spinner — the file is in the room but not yet searchable." },
    { name: 'Error',         description: "Red border: encrypted, corrupt or otherwise unreadable. Say so before the prompt is sent, not after." },
    { name: 'Not removable', description: "Seeded by the surface the chat was opened from." },
  ],
  tokens: [
    { token: '--color-divider',   value: '#DEE0EB', usage: "Chip border" },
    { token: '--color-error-600', value: '#E54430', usage: "Border and icon when unreadable" },
    { token: '--radius-sm',       value: '4px',     usage: "Chip radius" },
    { token: '--color-hover-bg',  value: '#ECEEF9', usage: "Remove hover" },
  ],
  codeSnippet: `<fvdr-ai-attachment
  label="Master Services Agreement.pdf"
  fileType="pdf"
  [removable]="true"
  (removed)="detach(doc)"
></fvdr-ai-attachment>`,
  claudePrompt:
    'Build fvdr-ai-attachment: label:string, fileType:FvdrFileType, meta?:string (e.g. "24 docs"), removable:boolean=true, state:"ready"|"indexing"|"error"="ready"; output removed. Compact chip with fvdr-file-icon, ellipsised name, optional meta, and a close icon button. indexing shows the spinner icon; error shows the attention icon in --color-error-600. Sits in a wrapping row above the composer textarea.',
});

const aiError = ai({
  id: 'ai-error',
  name: 'AI Error',
  selector: 'fvdr-ai-error',
  description:
    'The failure state of a turn — timeout, rate limit, model unavailable, or a permission refusal. Says what happened in one line, keeps the prompt recoverable, and offers exactly one primary way forward (Retry). Never blames the user, never dumps a stack trace.',
  whenToUse: [
    'A turn failed and the user must decide whether to retry',
    'The assistant refused because of permissions or policy',
    'Quota or rate limits were hit',
  ],
  whenNotToUse: [
    'Form validation (use Inline Message)',
    'Transient success or info feedback (use Toast)',
  ],
  relatedComponents: ['inline-message', 'info-banner', 'ai-actions'],
  anatomy: [
    { index: 1, part: 'Container', spec: "1px --color-divider · --radius-md · --color-stone-100" },
    { index: 2, part: 'Icon',      spec: "16px attention · --color-error-600 — the only red in the block" },
    { index: 3, part: 'Message',   spec: "14px --color-text-primary" },
    { index: 4, part: 'Hint',      spec: "12px --color-text-secondary · variant default" },
    { index: 5, part: 'Retry',     spec: "secondary button, size s · hidden for permission refusals" },
  ],
  states: [
    { name: 'Timeout',     description: "'The assistant took too long' + 'Narrowing the scope usually helps.'" },
    { name: 'Rate limit',  description: "'Too many questions at once' + try again shortly." },
    { name: 'Unavailable', description: "Service down — the prompt is still in the transcript." },
    { name: 'Permission',  description: "No access to the documents needed. No Retry: retrying cannot help, and offering it teaches people to hammer it." },
    { name: 'Generic',     description: "Fallback copy, Retry offered." },
  ],
  tokens: [
    { token: '--color-stone-100', value: '#FAFAFA', usage: "Surface" },
    { token: '--color-divider',   value: '#DEE0EB', usage: "Border" },
    { token: '--color-error-600', value: '#E54430', usage: "Icon only" },
    { token: '--radius-md',       value: '8px',     usage: "Container radius" },
  ],
  codeSnippet: `<fvdr-ai-error
  variant="timeout"
  message="The assistant took too long to answer."
  [retryable]="true"
  (retried)="regenerate()"
></fvdr-ai-error>`,
  claudePrompt:
    'Build fvdr-ai-error: variant:"timeout"|"rate-limit"|"unavailable"|"permission"|"generic", message:string, hint?:string, retryable:boolean=true; output retried. Renders inside the assistant turn, not as a toast: attention icon, message in --color-text-primary, hint in --color-text-secondary, and a single secondary Retry button. Surface --color-stone-100 with a 1px --color-divider border and --radius-md; use --color-error-600 for the icon only. The failed prompt must remain in the transcript so it can be re-sent.',
});

// ─────────────────────────────────────────────────────────────────────────────
// VDR answer blocks — what makes this a data-room assistant, not just a chat
// ─────────────────────────────────────────────────────────────────────────────

const aiAnswerDocList = ai({
  id: 'ai-answer-doc-list',
  name: 'AI Answer · Document List',
  selector: 'fvdr-ai-answer-doc-list',
  description:
    'Numbered document results for narrow shells: index, file icon, name, folder path, each row opening the document or its folder. The compact counterpart of AI Answer · Table.',
  whenToUse: [
    'A find/search answer rendered in the sidebar or floating panel',
    'Fewer than ~10 results where a table would be too heavy',
  ],
  whenNotToUse: [
    'Full-screen results with comparable columns (use AI Answer · Table)',
    'Browsing the whole room (that is the Documents module)',
  ],
  relatedComponents: ['ai-answer-table', 'ai-citation', 'file-icon'],
  anatomy: [
    { index: 1, part: 'Intro',     spec: "15px lead-in above the rows" },
    { index: 2, part: 'Ordinal',   spec: "16px min-width · 12px --color-text-secondary · right-aligned" },
    { index: 3, part: 'File icon', spec: "fvdr-file-icon per extension" },
    { index: 4, part: 'Name',      spec: "14px --color-primary-500 button" },
    { index: 5, part: 'Meta',      spec: "folder · index · size · status, 12px, separated by ·" },
    { index: 6, part: 'Row rule',  spec: "1px --color-divider, none on the last row" },
  ],
  states: [
    { name: 'Default',     description: "Rows separated by dividers — never boxed into cards. FVDR content areas are white and borderless." },
    { name: 'Folder link', description: "The folder path is its own target, so a user can widen the search instead of opening a file." },
    { name: 'Last row',    description: "No bottom rule, so the block does not look truncated." },
  ],
  tokens: [
    { token: '--color-primary-500',    value: '#2C9C74', usage: "Document name" },
    { token: '--color-divider',        value: '#DEE0EB', usage: "Row separators" },
    { token: '--color-text-secondary', value: '#5F616A', usage: "Ordinal and meta" },
    { token: '--space-2',              value: '8px',     usage: "Row padding and gaps" },
  ],
  codeSnippet: `<fvdr-ai-answer-doc-list
  [intro]="answer.summary"
  [docs]="answer.docs"
  (docOpened)="openDoc($event)"
  (folderOpened)="openFolder($event)"
></fvdr-ai-answer-doc-list>`,
  claudePrompt:
    'Build fvdr-ai-answer-doc-list: intro?:string, docs:AiDocRef[], followUp?:string; outputs docOpened, folderOpened. AiDocRef = { id, name, type, folderPath, index?, size? }. Numbered rows: ordinal in --color-text-secondary, fvdr-file-icon, name as a primary-coloured button, folder path on a second line in 12px --color-text-secondary. Rows separated by 1px --color-divider, no card.',
});

const aiAnswerTable = ai({
  id: 'ai-answer-table',
  name: 'AI Answer · Table',
  selector: 'fvdr-ai-answer-table',
  description:
    'Tabular results inside an answer — documents against comparable columns (index, size, signature status, expiry). Scrolls horizontally inside its own container so a wide result never breaks the transcript.',
  whenToUse: [
    'Full-screen answers comparing many documents on the same attributes',
    'Compliance sweeps ("which contracts are unsigned")',
  ],
  whenNotToUse: [
    'Narrow shells (use AI Answer · Document List)',
    'Prose answers with a handful of sources (use citations)',
  ],
  relatedComponents: ['table', 'ai-answer-doc-list', 'ai-citation'],
  anatomy: [
    { index: 1, part: 'Summary',          spec: "15px lead-in, e.g. 'Here are all 6 unsigned contracts:'" },
    { index: 2, part: 'Scroll container', spec: "overflow-x auto — the one place a sideways scrollbar is allowed" },
    { index: 3, part: 'Header',           spec: "12px semibold --color-text-secondary · 1px bottom rule" },
    { index: 4, part: 'Name cell',        spec: "file icon + primary-coloured button · max-width 380px" },
    { index: 5, part: 'Signature cell',   spec: "fvdr-status pill (signatures variant)" },
    { index: 6, part: 'Folder cell',      spec: "13px secondary button" },
  ],
  states: [
    { name: 'Default',     description: "Name / Index / Size / Folder." },
    { name: 'Signatures',  description: "Index and Size give way to a signature-status pill — the compliance sweep this shape exists for." },
    { name: 'Overflowing', description: "The table scrolls inside its own box; the transcript stays put." },
  ],
  tokens: [
    { token: '--color-divider',     value: '#DEE0EB', usage: "Header and row rules" },
    { token: '--color-primary-500', value: '#2C9C74', usage: "Document names" },
    { token: '--font-size-xs',      value: '12px',    usage: "Column headers" },
    { token: '--space-3',           value: '12px',    usage: "Cell padding" },
  ],
  codeSnippet: `<fvdr-ai-answer-table
  [summary]="answer.summary"
  [docs]="answer.docs"
  variant="signatures"
  (docOpened)="openDoc($event)"
></fvdr-ai-answer-table>`,
  claudePrompt:
    'Build fvdr-ai-answer-table: summary?:string, docs:AiDocRef[], variant:"default"|"signatures"="default", followUp?:string; outputs docOpened, folderOpened. Wraps fvdr-table. default columns Name / Index / Size / Folder; signatures swaps Index+Size for a Signature status column using fvdr-status. The table lives in an overflow-x:auto container — the transcript must never scroll sideways.',
});

const aiAnswerSummary = ai({
  id: 'ai-answer-summary',
  name: 'AI Answer · Summary',
  selector: 'fvdr-ai-answer-summary',
  description:
    'A grouped summary: overview paragraph, then key points grouped by folder or document, every point citing its source. The default shape for "summarize this folder / this data room" and the block where citations matter most.',
  whenToUse: [
    'Summarizing a folder, a data room, or a set of documents',
    'Any answer that condenses many sources into key points',
  ],
  whenNotToUse: [
    'Single-document answers (use the single-doc answer)',
    'Lists of results (use the doc list or table)',
  ],
  relatedComponents: ['ai-citation', 'ai-answer-report', 'ai-permission-note'],
  anatomy: [
    { index: 1, part: 'Scope',         spec: "12px caption, e.g. '12 documents in /Financials'" },
    { index: 2, part: 'Overview',      spec: "15px paragraph · line-height 24px" },
    { index: 3, part: 'Group heading', spec: "file/folder icon + semibold primary button" },
    { index: 4, part: 'Points',        spec: "1px --color-divider left rule · 16px indent · gap 8px" },
    { index: 5, part: 'Citation',      spec: "fvdr-ai-citation under each point" },
    { index: 6, part: 'Export',        spec: "link-styled action after the follow-up line" },
  ],
  states: [
    { name: 'Grouped by folder',   description: "Group heading is a folder — the usual shape for a room-wide summary." },
    { name: 'Grouped by document', description: "titleDoc set, so the heading itself is a citation." },
    { name: 'Uncited point',       description: "Renders without a citation. Allowed, but it is the shape to avoid: a summary without sources is a rumour." },
  ],
  tokens: [
    { token: '--color-divider',     value: '#DEE0EB', usage: "Left rule of the point list" },
    { token: '--color-primary-500', value: '#2C9C74', usage: "Group titles · citations · export" },
    { token: '--space-4',           value: '16px',    usage: "Group gap and point indent" },
    { token: '--font-size-md',      value: '15px',    usage: "Overview and follow-up" },
  ],
  codeSnippet: `<fvdr-ai-answer-summary
  [overview]="answer.overview"
  [groups]="answer.groups"
  [scopeLabel]="answer.scopeLabel"
  (docOpened)="openDoc($event)"
  (exported)="exportSummary()"
></fvdr-ai-answer-summary>`,
  claudePrompt:
    'Build fvdr-ai-answer-summary: overview:string, groups:AiSummaryGroup[], scopeLabel?:string, followUp?:string; outputs docOpened, folderOpened, exported. AiSummaryGroup = { title, titleDoc?, points: { text, source }[] }. Group heading: fvdr-file-icon + title button (semibold, primary). Points sit in a ul with a 1px --color-divider left rule, each with the text on one line and an fvdr-ai-citation under it. Ends with the follow-up line plus an Export action.',
});

const aiAnswerReport = ai({
  id: 'ai-answer-report',
  name: 'AI Answer · Report',
  selector: 'fvdr-ai-answer-report',
  description:
    'A long generated artifact — a due-diligence report draft, a red-flag list, a disclosure schedule — presented as a titled document with sections, findings and severities, plus export and save-to-room actions. The VDR equivalent of a Claude artifact.',
  whenToUse: [
    'The answer is a deliverable the user will export or share',
    'Multi-section output with findings and severities',
    'Anything a user would want saved back into the room as a document',
  ],
  whenNotToUse: [
    'Short answers (keep them in the transcript)',
    'Results better read as a table',
  ],
  relatedComponents: ['ai-answer-summary', 'ai-citation', 'ai-actions'],
  anatomy: [
    { index: 1, part: 'Surface',         spec: "1px --color-divider · --radius-lg · white · own scroll" },
    { index: 2, part: 'Header',          spec: "title + Draft badge · Export and Save to room" },
    { index: 3, part: 'Legend',          spec: "optional severity key on --color-stone-100" },
    { index: 4, part: 'Section heading', spec: "14px semibold" },
    { index: 5, part: 'Finding row',     spec: "severity tag + text + pill citations · 1px bottom rule" },
    { index: 6, part: 'Body',            spec: "max-height 520px, scrolls internally" },
  ],
  states: [
    { name: 'Draft',       description: "Default — a Draft badge until a human signs off. The assistant does not get to publish a due-diligence finding." },
    { name: 'Final',       description: "draft=false drops the badge; use it only after review." },
    { name: 'With legend', description: "Severity key shown when findings are graded." },
    { name: 'Long',        description: "Body scrolls at 520px — a 40-page draft cannot own the whole transcript." },
  ],
  tokens: [
    { token: '--radius-lg',        value: '12px',    usage: "Document surface" },
    { token: '--color-error-bg',   value: '#FDF0EE', usage: "High severity tag" },
    { token: '--color-warning-bg', value: '#FFFAE0', usage: "Medium severity tag" },
    { token: '--color-stone-200',  value: '#F7F7F7', usage: "Low severity tag" },
    { token: '--color-divider',    value: '#DEE0EB', usage: "Section and finding rules" },
  ],
  codeSnippet: `<fvdr-ai-answer-report
  title="Due diligence report — draft"
  [sections]="answer.sections"
  [severityLegend]="true"
  (exported)="exportPdf()"
  (savedToRoom)="saveAsDocument()"
></fvdr-ai-answer-report>`,
  claudePrompt:
    'Build fvdr-ai-answer-report: title:string, subtitle?:string, sections:AiReportSection[], severityLegend:boolean=false, draft:boolean=true; outputs exported, savedToRoom, docOpened. AiReportSection = { heading, findings: { text, severity?: "high"|"medium"|"low", sources: AiDocRef[] }[] }. Renders as a bordered document surface (--color-stone-0, 1px --color-divider, --radius-lg): sticky-ish title row with a "Draft" fvdr-badge and the export/save actions, then sections with findings, severity via fvdr-status, and fvdr-ai-citation per source. Long reports scroll inside their own container with a max-height.',
});

const aiSourceList = ai({
  id: 'ai-source-list',
  name: 'AI Source List',
  selector: 'fvdr-ai-source-list',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=1068-140638',
  description:
    'The collected sources of one answer, numbered to match the inline citation markers, collapsed by default ("6 sources"). Gives a reviewer one place to check everything the answer stood on.',
  whenToUse: [
    'Answers drawing on more than two or three documents',
    'When inline citations use numbered markers',
  ],
  whenNotToUse: [
    'One or two sources (inline citations are enough)',
    'Sources of a different turn',
  ],
  relatedComponents: ['ai-citation', 'ai-permission-note'],
  anatomy: [
    { index: 1, part: 'Toggle', spec: "12px text button — 'N sources' / 'Hide sources'" },
    { index: 2, part: 'List',   spec: "numbered fvdr-ai-citation rows, indexes matching the inline markers" },
  ],
  states: [
    { name: 'Collapsed', description: "Default — one quiet line, so a well-cited answer is not buried under its own footnotes." },
    { name: 'Expanded',  description: "Every source, numbered to match the markers in the prose." },
    { name: 'Empty',     description: "Renders nothing — no '0 sources' line." },
  ],
  tokens: [
    { token: '--color-text-secondary', value: '#5F616A', usage: "Toggle" },
    { token: '--space-1',              value: '4px',     usage: "Row gap" },
  ],
  codeSnippet: `<fvdr-ai-source-list [sources]="answer.sources" [expanded]="false" (docOpened)="openDoc($event)"></fvdr-ai-source-list>`,
  claudePrompt:
    'Build fvdr-ai-source-list: sources:AiDocRef[], expanded:boolean=false; outputs toggled, docOpened. Collapsed: a text button "N sources" in --color-text-secondary. Expanded: numbered fvdr-ai-citation rows whose indexes match the inline markers in the answer.',
});

const aiPermissionNote = ai({
  id: 'ai-permission-note',
  name: 'AI Permission Note',
  selector: 'fvdr-ai-permission-note',
  description:
    'The line that tells the reader an answer is permission-filtered — "Results filtered by your access; some documents are hidden." Non-negotiable in a data room: an incomplete answer that looks complete is a liability, and this is what keeps the assistant honest.',
  whenToUse: [
    'Retrieval hit documents the current user cannot see',
    'Answers rendered under View-As or a restricted group',
    'Any scope where results were trimmed before generation',
  ],
  whenNotToUse: [
    'Hard permission refusals (use AI Error, variant="permission")',
    'General AI disclaimers (use AI Consent Banner)',
  ],
  relatedComponents: ['ai-citation', 'ai-error', 'inline-message'],
  anatomy: [
    { index: 1, part: 'Line',    spec: "flex · gap 8px · 12px --color-text-secondary" },
    { index: 2, part: 'Icon',    spec: "fvdr-icon 'lock-close'" },
    { index: 3, part: 'Message', spec: "count-derived by default, overridable" },
  ],
  states: [
    { name: 'Info',    description: "Default. Deliberately quiet — no card, no fill. It must inform without looking like an error, or people learn to ignore it." },
    { name: 'Warning', description: "For scopes where the gap materially changes the answer." },
    { name: 'Counted', description: "'3 documents are hidden' when the number is known; vaguer copy when it is not." },
  ],
  tokens: [
    { token: '--color-text-secondary', value: '#5F616A', usage: "Text and icon" },
    { token: '--color-warning-600',    value: '#FFDA07', usage: "Icon in the warning tone" },
    { token: '--font-size-xs',         value: '12px',    usage: "Line size" },
  ],
  codeSnippet: `<fvdr-ai-permission-note
  [hiddenCount]="3"
  message="Results filtered by your access — 3 documents are hidden."
></fvdr-ai-permission-note>`,
  claudePrompt:
    'Build fvdr-ai-permission-note: message:string, hiddenCount?:number, tone:"info"|"warning"="info". One quiet line under the answer: fvdr-icon "lock-close" plus 12px --color-text-secondary text. No card, no colour fill — it must inform without looking like an error.',
});

const aiScopeBar = ai({
  id: 'ai-scope-bar',
  name: 'AI Scope Bar',
  selector: 'fvdr-ai-scope-bar',
  description:
    'What the assistant is currently allowed to look at — "Data room · Project Atlas" or "/Financials/FY23 · 24 documents" — and the control to change it. Scope is the single biggest driver of answer quality in a VDR, so it must be visible before the user types, not buried in a menu.',
  whenToUse: [
    'Above the composer in every shell',
    'When a chat is opened from a folder or document context',
    'Where the user should be able to narrow or widen retrieval',
  ],
  whenNotToUse: [
    'Per-prompt context pins (use AI Attachment)',
    'Navigation (use Breadcrumbs)',
  ],
  relatedComponents: ['ai-attachment', 'ai-composer'],
  anatomy: [
    { index: 1, part: 'Row',       spec: "32px tall · no border · no fill — reads as a caption" },
    { index: 2, part: 'Kind icon', spec: "fvdr-file-icon for room / folder / document / selection" },
    { index: 3, part: 'Label',     spec: "13px --color-text-primary · ellipsised" },
    { index: 4, part: 'Count',     spec: "'· 24 documents'" },
    { index: 5, part: 'Change',    spec: "primary-coloured text button, right-aligned" },
  ],
  states: [
    { name: 'Banner', description: "variant=\"banner\": the primary-50 strip above the composer after a scope is applied — \"Answers are limited to 1 folder and 2 files (5 documents)\" · Edit · Reset to all files (resetRequested)." },
    { name: 'Room',      description: "Whole data room — the widest scope, and the slowest." },
    { name: 'Folder',    description: "Seeded from the folder the chat was opened in." },
    { name: 'Document',  description: "Single file, the viewer's inline case." },
    { name: 'Selection', description: "An explicit multi-select from the documents table." },
    { name: 'Locked',    description: "editable=false — a chat pinned to its origin, e.g. a Q&A draft." },
  ],
  tokens: [
    { token: '--color-text-primary',   value: '#1F2129', usage: "Scope label" },
    { token: '--color-text-secondary', value: '#5F616A', usage: "Count" },
    { token: '--color-primary-500',    value: '#2C9C74', usage: "Change action" },
    { token: '--font-size-sm',         value: '13px',    usage: "Row size" },
  ],
  codeSnippet: `<fvdr-ai-scope-bar
  kind="folder"
  label="/Financials/FY23"
  [docCount]="24"
  [editable]="true"
  (changeRequested)="openScopePicker()"
></fvdr-ai-scope-bar>`,
  claudePrompt:
    'Build fvdr-ai-scope-bar: kind:"room"|"folder"|"document"|"selection", label:string, docCount?:number, editable:boolean=true; output changeRequested. A single quiet row: fvdr-file-icon for the kind, the label (ellipsised, 13px --color-text-secondary), "· N documents", and a "Change" text button on the right. Height 32px, no border — it reads as a caption, not a toolbar. variant="banner" shows the applied-scope strip (label = the sentence) with Edit and Reset to all files; output resetRequested.',
});

const aiInlinePrompt = ai({
  id: 'ai-inline-prompt',
  name: 'AI Inline Prompt',
  selector: 'fvdr-ai-inline-prompt',
  description:
    'The one-shot assistant, embedded in a product surface — "Ask about this document" in the viewer, "Draft an answer" in Q&A, "Explain this activity" in the log. Prompt in, one answer out, with a link into the full conversation if the user wants to keep going.',
  whenToUse: [
    'Document viewer, Q&A answer editor, activity log, permission review',
    'Where the answer is needed in place, without leaving the task',
  ],
  whenNotToUse: [
    'Multi-turn work (open the full assistant)',
    'The main assistant surface (use AI Conversation)',
  ],
  relatedComponents: ['ai-composer', 'ai-panel', 'ask-ideon'],
  anatomy: [
    { index: 1, part: 'Card',          spec: "max-width 420px · --radius-lg · --shadow-popover" },
    { index: 2, part: 'Scope caption', spec: "Ideon glyph + what it is reading" },
    { index: 3, part: 'Composer',      spec: "showAddContext/showVoice off — scope is fixed here" },
    { index: 4, part: 'Starters',      spec: "up to 3 chips, hidden once an answer exists" },
    { index: 5, part: 'Waiting',       spec: "fvdr-thinking-orbs at 28px" },
    { index: 6, part: 'Answer',        spec: "markdown, max-height 320px, own scroll" },
    { index: 7, part: 'Footer',        spec: "copy + rating, and 'Continue in assistant'" },
  ],
  states: [
    { name: 'Idle',        description: "Scope, composer, starters." },
    { name: 'Streaming',   description: "Orbs while empty, then the caret inside the answer." },
    { name: 'Answered',    description: "Actions and the way into the full conversation." },
    { name: 'Overflowing', description: "Answer scrolls at 320px — an inline answer must not outgrow the surface it is embedded in." },
  ],
  tokens: [
    { token: '--shadow-popover',    value: '0 4px 16px rgba(0,0,0,.12)', usage: "Card elevation" },
    { token: '--radius-lg',         value: '12px',                       usage: "Card radius" },
    { token: '--color-primary-500', value: '#2C9C74',                    usage: "Ideon glyph · expand link" },
    { token: '--space-3',           value: '12px',                       usage: "Card padding and gaps" },
  ],
  usedIn: ['Document viewer', 'Q&A answer editor', 'Activity log'],
  codeSnippet: `<fvdr-ai-inline-prompt
  placeholder="Ask about this document…"
  [scopeLabel]="doc.name"
  [suggestions]="['Summarize', 'List obligations', 'Find dates']"
  (promptSubmitted)="askInline($event)"
  (expandRequested)="openFullAssistant()"
></fvdr-ai-inline-prompt>`,
  claudePrompt:
    'Build fvdr-ai-inline-prompt: placeholder:string, scopeLabel:string, suggestions:string[], answer?:string, streaming:boolean; outputs promptSubmitted, expandRequested, dismissed. A compact popover-sized column: scope caption, composer with showAddContext=false, suggestion chips, then the streamed answer with fvdr-ai-actions and a "Continue in assistant" link. Max-width 420px.',
});

// ─────────────────────────────────────────────────────────────────────────────
// Shells, history & governance
// ─────────────────────────────────────────────────────────────────────────────

const aiPanel = ai({
  id: 'ai-panel',
  name: 'AI Panel',
  selector: 'fvdr-ai-panel',
  description:
    'The shell the conversation lives in, in three modes — full screen, right sidebar (resizable, pushes the layout) and floating (draggable card over the content) — plus the header that switches between them. One conversation, three containers: the mode must never reset the thread.',
  whenToUse: [
    'Hosting the assistant anywhere in the product',
    'Letting the user keep the chat open while working in the room',
  ],
  whenNotToUse: [
    'One-shot in-place answers (use AI Inline Prompt)',
    'Modal confirmations (use Modal)',
  ],
  relatedComponents: ['ai-conversation', 'ai-thread-list', 'modal'],
  anatomy: [
    { index: 1, part: 'Header',      spec: "48px · title · new chat · history · mode switcher · close" },
    { index: 2, part: 'Fullscreen',  spec: "fills the content area" },
    { index: 3, part: 'Sidebar',     spec: "400–560px right rail, in the layout flow so content reflows" },
    { index: 4, part: 'Floating',    spec: "380×560 card, --shadow-toast, dragged by its header" },
    { index: 5, part: 'Resize grip', spec: "8px hit area straddling the sidebar border" },
    { index: 6, part: 'Body',        spec: "projected transcript" },
  ],
  states: [
    { name: 'Full screen',  description: "Reading mode — the assistant is the task." },
    { name: 'Side panel',   description: "Working mode — the room stays usable; drag the grip to widen." },
    { name: 'Floating',     description: "Glance mode — over the content, draggable, clamped to the viewport." },
    { name: 'History open', description: "The recents rail is shown alongside the transcript." },
    { name: 'Under 1024px', description: "No room for a rail: sidebar becomes a full sheet, floating shrinks to a bottom card." },
    { name: 'Closed',       description: "open=false renders nothing; the thread is the host's state, so reopening resumes it." },
  ],
  tokens: [
    { token: '--color-divider',     value: '#DEE0EB',                    usage: "Header rule · rail border" },
    { token: '--shadow-toast',      value: '0 8px 24px rgba(0,0,0,.16)', usage: "Floating elevation" },
    { token: '--radius-lg',         value: '12px',                       usage: "Floating card radius" },
    { token: '--color-primary-500', value: '#2C9C74',                    usage: "Active mode and history icons" },
    { token: '--space-6',           value: '24px',                       usage: "Floating offset from its corner" },
  ],
  usedIn: ['AI Assistant'],
  codeSnippet: `<fvdr-ai-panel
  [(mode)]="aiMode"
  [(open)]="aiOpen"
  title="AI assistant"
  [showHistory]="true"
  (newChat)="conv.start()"
>
  <fvdr-ai-conversation [messages]="conv.messages()"></fvdr-ai-conversation>
</fvdr-ai-panel>`,
  claudePrompt:
    'Implement fvdr-ai-panel (FVDR DS, AI Assistant section). Inputs: mode:"fullscreen"|"sidebar"|"floating" (two-way with modeChange), open:boolean (two-way with openChange), title:string, showHistory:boolean, historyOpen:boolean, width:number=440 (two-way with widthChange), minWidth=400, maxWidth=560. Outputs: newChat, historyToggled, closed. Header (48px): title, new-chat (fvdr-icon "new-session"), history toggle, a 3-button mode switcher ("panel-window" / "sidebar-mode" / "floating-mode") and close. Fullscreen fills the host area; sidebar is a right rail in the layout flow with an 8px pointer-driven resize grip clamped to [minWidth,maxWidth]; floating is a 380×560 fixed card with --shadow-toast, dragged by its header and clamped to the viewport (ignore pointerdown that lands on a button). Under 1024px the sidebar becomes a full sheet and floating shrinks to a bottom card. Content is projected, so switching mode never resets the thread.',
});

const aiThreadList = ai({
  id: 'ai-thread-list',
  name: 'AI Thread List',
  selector: 'fvdr-ai-thread-list',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=2741-151417',
  description:
    'Recent conversations: title, preview, relative time, grouped by day, with rename, pin and delete. In a VDR a thread is also a record of what was asked about the room, so deletion needs a confirm and pinning matters for long deals. Approved chat (Figma AI-Assistant V0–V1.1): "Chats" header (Label M) + collapse · "New ⌘N" · collapsible "Pinned" / "Recents" (Caption 2, secondary) · 40px rows, Body 3, active primary-50; hover shows Pin and "…" (Rename, Delete).',
  whenToUse: [
    'The assistant\'s left rail or history drawer',
    'Resuming a conversation from earlier in a deal',
  ],
  whenNotToUse: [
    'Q&A threads between participants',
    'Activity or audit logs',
  ],
  relatedComponents: ['ai-panel', 'droplist', 'tree'],
  anatomy: [
    { index: 1, part: 'Group label', spec: "11px uppercase --color-text-secondary" },
    { index: 2, part: 'Row',         spec: "2-line button · title 14px · preview 12px ellipsised" },
    { index: 3, part: 'Pin glyph',   spec: "11px, leading the title of a pinned thread" },
    { index: 4, part: 'Row actions', spec: "3 × 24px buttons, revealed on hover or focus-within" },
    { index: 5, part: 'Active row',  spec: "bold title, no background fill" },
  ],
  states: [
    { name: 'Default',       description: "Grouped by the updatedAt label, newest group first." },
    { name: 'Pinned',        description: "Hoisted into their own group — long deals accumulate threads worth keeping." },
    { name: 'Active',        description: "Bold title only. FVDR sidebars never fill the active row." },
    { name: 'Hover / focus', description: "Pin, rename and delete appear. Hidden by default: three icons per row is noise." },
    { name: 'Empty',         description: "'No conversations yet.'" },
  ],
  tokens: [
    { token: '--color-hover-bg',   value: '#ECEEF9', usage: "Row hover" },
    { token: '--color-stone-300',  value: '#ECEEF9', usage: "Action button hover" },
    { token: '--color-error-600',  value: '#E54430', usage: "Delete on hover" },
    { token: '--font-weight-semi', value: '600',     usage: "Active row title" },
  ],
  usedIn: ['AI Assistant (history rail)'],
  codeSnippet: `<fvdr-ai-thread-list
  [threads]="conv.recents()"
  [activeId]="conv.activeId()"
  (opened)="conv.open($event)"
  (renamed)="conv.rename($event)"
  (deleted)="confirmDelete($event)"
></fvdr-ai-thread-list>`,
  claudePrompt:
    'Use <fvdr-ai-thread-list> for the chat history rail (280 wide, divider on the right). Inputs: threads: AiThread[], activeId, title="Chats" (empty hides the header), collapsible=true, showNew=true, newShortcut="⌘N", groupByDay=false (Pinned / Recents). Outputs: opened, newChat, collapsed, pinned, renamed, deleted. Rows are one line with ellipsis; hover shows Pin / Unpin and a "…" droplist (Rename, Delete). Confirm deletion in the host.',
});

const aiFeedbackModal = ai({
  id: 'ai-feedback-modal',
  name: 'AI Feedback Modal',
  selector: 'fvdr-ai-feedback-modal',
  description:
    'What opens after a thumbs-down: pick a reason (wrong, incomplete, missed a document, permission leak), add a comment, and choose whether to attach the transcript. The permission-leak reason routes differently from ordinary quality feedback — that one is a security report.',
  whenToUse: [
    'After a negative rating on an answer',
    'Collecting structured quality signal from a pilot data room',
  ],
  whenNotToUse: [
    'Positive ratings (record and move on)',
    'Product-wide NPS surveys',
  ],
  relatedComponents: ['ai-actions', 'modal', 'radio', 'textarea'],
  anatomy: [
    { index: 1, part: 'Modal',           spec: "fvdr-modal size m · 'Send feedback' disabled until a reason is picked" },
    { index: 2, part: 'Reasons',         spec: "fvdr-radio, vertical" },
    { index: 3, part: 'Security notice', spec: "fvdr-inline-message warning, on the leak reason only" },
    { index: 4, part: 'Comment',         spec: "fvdr-textarea, 500 chars, optional" },
    { index: 5, part: 'Transcript',      spec: "fvdr-checkbox — forced on for a security report" },
  ],
  states: [
    { name: 'Empty',           description: "Send is disabled — a rating without a reason tells us nothing." },
    { name: 'Quality reason',  description: "Comment and the transcript opt-in." },
    { name: 'Security reason', description: "'Showed something I should not see' is not quality feedback. The modal says so, attaches the conversation regardless, and flags it for the access team." },
    { name: 'Submitted',       description: "Fields reset, so the next thumbs-down starts clean." },
  ],
  tokens: [
    { token: '--space-4',           value: '16px',    usage: "Field spacing" },
    { token: '--color-warning-600', value: '#FFDA07', usage: "Security notice accent" },
  ],
  usedIn: ['AI Assistant (after a negative rating)'],
  codeSnippet: `<fvdr-ai-feedback-modal
  [visible]="feedbackOpen"
  [reasons]="['Incorrect', 'Incomplete', 'Missed a document', 'Showed something I should not see']"
  (submitted)="sendFeedback($event)"
  (cancelled)="feedbackOpen = false"
></fvdr-ai-feedback-modal>`,
  claudePrompt:
    'Build fvdr-ai-feedback-modal: visible:boolean, reasons:string[], allowTranscript:boolean=true; outputs submitted:{reason,comment,includeTranscript}, cancelled. Wraps fvdr-modal size="m": fvdr-radio reason list, fvdr-textarea comment, fvdr-checkbox "Include this conversation". The "showed something I should not see" reason must be flagged as a security report, not quality feedback.',
});

const aiConsentBanner = ai({
  id: 'ai-consent-banner',
  name: 'AI Consent Banner',
  selector: 'fvdr-ai-consent-banner',
  description:
    'The first-run notice explaining what the assistant does with room content, where it is processed, and that answers may be wrong and must be verified against the source. Also the surface for an admin having disabled AI for a data room. Legal and enterprise buyers gate on this screen.',
  whenToUse: [
    'First use of the assistant by a user, or after the terms change',
    'Telling a user AI is disabled for this room and who can enable it',
  ],
  whenNotToUse: [
    'Per-answer caveats (use AI Permission Note)',
    'Runtime errors (use AI Error)',
  ],
  relatedComponents: ['info-banner', 'modal', 'ai-error'],
  anatomy: [
    { index: 1, part: 'Mark',          spec: "36px Ideon glyph, or lock-close when disabled" },
    { index: 2, part: 'Title',         spec: "16px semibold, max-width 420px" },
    { index: 3, part: 'Points',        spec: "3 rows: what it reads · retention · verify against the source" },
    { index: 4, part: 'Docs link',     spec: "13px primary link" },
    { index: 5, part: 'Actions',       spec: "'Not now' (ghost) + 'Accept and continue' (primary)" },
    { index: 6, part: 'Disabled note', spec: "who can switch it on" },
  ],
  states: [
    { name: 'First run',     description: "Three plain sentences and two exits. Never auto-accepts, and Accept is never the only way out." },
    { name: 'Updated terms', description: "Same content, 'Got it' instead of Accept." },
    { name: 'Disabled',      description: "An admin switched AI off for this room: no actions, just who to ask." },
  ],
  tokens: [
    { token: '--color-primary-500', value: '#2C9C74', usage: "Ideon mark and link" },
    { token: '--color-stone-600',   value: '#9C9EA8', usage: "Point icons · lock mark" },
    { token: '--font-size-lg',      value: '16px',    usage: "Title" },
    { token: '--space-4',           value: '16px',    usage: "Block spacing" },
  ],
  usedIn: ['AI Assistant (first run)', 'Data room settings'],
  codeSnippet: `<fvdr-ai-consent-banner
  variant="first-run"
  [terms]="aiTerms"
  (accepted)="enableAssistant()"
  (declined)="closeAssistant()"
></fvdr-ai-consent-banner>`,
  claudePrompt:
    'Build fvdr-ai-consent-banner: variant:"first-run"|"disabled"|"updated-terms", terms:{ processing:string, retention:string, docsUrl:string }, dismissible:boolean; outputs accepted, declined, learnMore. first-run is a centred card with the Ideon mark, three short bullets (what it reads, where it is processed, verify against sources), a link to the docs and Accept/Not now. disabled is a quiet full-height empty state naming the admin who can turn it on. Never auto-accept.',
});

const aiUsageMeter = ai({
  id: 'ai-usage-meter',
  name: 'AI Usage Meter',
  selector: 'fvdr-ai-usage-meter',
  description:
    'AI consumption against the plan\'s allowance — questions or credits used this period, with a warning threshold and an upgrade path. Lives in billing and, compactly, in the assistant header once the allowance runs low.',
  whenToUse: [
    'Billing and subscription screens',
    'The assistant header when usage crosses the warning threshold',
    'Explaining why the composer is disabled',
  ],
  whenNotToUse: [
    'Storage usage (that has its own meter)',
    'Per-answer latency or token counts — not the user\'s concern',
  ],
  relatedComponents: ['progress', 'ai-composer', 'ai-error'],
  anatomy: [
    { index: 1, part: 'Head',    spec: "'820 of 1,000 questions this month' + Upgrade" },
    { index: 2, part: 'Bar',     spec: "fvdr-progress, variant driven by the level" },
    { index: 3, part: 'Note',    spec: "red line when the allowance is spent" },
    { index: 4, part: 'Compact', spec: "one 12px line, no bar — for the assistant header" },
  ],
  states: [
    { name: 'OK',      description: "Under warnAt (default 80%) — no Upgrade prompt, no colour." },
    { name: 'Warning', description: "Past the threshold: amber bar and an Upgrade link." },
    { name: 'Full',    description: "Red bar plus the consequence in words — this is the answer to 'why is the composer disabled'." },
    { name: 'Compact', description: "Header variant: one line, no bar, still linked to billing." },
  ],
  tokens: [
    { token: '--color-primary-500', value: '#2C9C74', usage: "Bar under the threshold · Upgrade link" },
    { token: '--color-warning-600', value: '#FFDA07', usage: "Bar past warnAt" },
    { token: '--color-error-600',   value: '#E54430', usage: "Bar and note at the limit" },
    { token: '--font-size-base',    value: '14px',    usage: "Head line" },
  ],
  usedIn: ['Billing', 'AI Assistant (header)'],
  codeSnippet: `<fvdr-ai-usage-meter
  [used]="820"
  [limit]="1000"
  unit="questions"
  periodLabel="this month"
  [warnAt]="0.8"
  (upgradeRequested)="openBilling()"
></fvdr-ai-usage-meter>`,
  claudePrompt:
    'Build fvdr-ai-usage-meter: used:number, limit:number, unit:string="questions", periodLabel:string, warnAt:number=0.8, compact:boolean=false; output upgradeRequested. Wraps fvdr-progress: "820 of 1,000 questions this month", bar turns --color-warning-600 past warnAt and --color-error-600 at the limit, with an Upgrade link. compact renders a single 12px line with no bar for the assistant header.',
});

// ─────────────────────────────────────────────────────────────────────────────
// SECTION EXPORT — order is the order shown in the /ds sidebar
// ─────────────────────────────────────────────────────────────────────────────

/** The five atoms the section started from, plus the answer surfaces built straight on them. */
// ─────────────────────────────────────────────────────────────────────────────
// Chat V1.1 — scope, sources, coverage (Figma "Chat · 1.1", documented 2026-11-26)
// ─────────────────────────────────────────────────────────────────────────────

const aiScopePicker = ai({
  id: 'ai-scope-picker',
  name: 'AI Scope Picker',
  selector: 'fvdr-ai-scope-picker',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=2739-60220',
  description:
    'Lets the user limit what the assistant may use in this chat to chosen folders and files. Popover — a compact tree above the composer. Dialog — the full picker: tree on the left, the Selected list and the document count on the right. A folder checkbox selects everything inside it; nothing selected means the whole project.',
  whenToUse: [
    'The scope control of the composer ("All files and folders" ▾)',
    'Edit scope / View scope from an answer or from the scope banner',
    'Dialog — when the user needs to review a long selection or search a big project',
  ],
  whenNotToUse: [
    'Attaching one file to a single prompt — use AI Attachment',
    'Choosing files to download or move — that is a Documents action, not chat scope',
  ],
  relatedComponents: ['ai-scope-bar', 'ai-composer', 'ai-coverage', 'tree'],
  anatomy: [
    { index: 1, part: 'Header',     spec: 'Popover: "Use in this chat" (Label L) + close · Dialog: title, subtitle, close' },
    { index: 2, part: 'Search',     spec: 'fvdr-search M · filters the tree and opens matching folders' },
    { index: 3, part: 'All row',    spec: 'Popover only: "All files and folders" · tri-state checkbox · total count · stone-200 strip' },
    { index: 4, part: 'Tree',       spec: '35px rows · caret · fvdr-checkbox (mixed for partly selected folders) · fvdr-file-icon · name · leaf count · selected rows primary-50' },
    { index: 5, part: 'Footer',     spec: 'Popover: "1 folder, 2 files selected" + "5 documents will be used" · Clear (ghost) · Apply (primary)' },
    { index: 6, part: 'Selected',   spec: 'Dialog right pane (stone-100): cards with icon, name, "3 files" or path, remove × · Clear all · info note with the document count' },
    { index: 7, part: 'Dialog footer', spec: '"Reset to all files" on the left · Cancel (secondary) + Apply (primary) on the right' },
  ],
  states: [
    { name: 'Whole project', description: 'Nothing picked — Apply returns ids: [] and the chat uses every file' },
    { name: 'Folder',        description: 'A fully selected folder collapses to the folder id in the result' },
    { name: 'Mixed',         description: 'Some files in a folder — the folder checkbox shows the mixed state and the files are returned one by one' },
  ],
  codeSnippet: `<!-- Popover above the composer -->
<fvdr-ai-scope-picker mode="popover" [open]="scopeOpen" [nodes]="projectTree"
  [selected]="scopeIds" (applied)="onScope($event)" (closed)="scopeOpen = false">
</fvdr-ai-scope-picker>

<!-- Full dialog -->
<fvdr-ai-scope-picker mode="dialog" [open]="dialogOpen" projectName="Project Atlas"
  [nodes]="projectTree" [selected]="scopeIds"
  (applied)="onScope($event)" (closed)="dialogOpen = false">
</fvdr-ai-scope-picker>`,
  claudePrompt:
    'For chat scope use <fvdr-ai-scope-picker>: mode "popover"|"dialog", open, nodes: AiScopeNode[] {id, name, type: FvdrFileType, path?, children?}, selected: string[] (applied ids; [] = whole project), title, projectName. Output applied: AiScopeSelection {ids, folders, files, documents}; closed. The parent positions the popover (above the composer). After Apply show fvdr-ai-scope-bar variant="banner" ("Answers are limited to 1 folder and 2 files (5 documents)") with Edit / Reset to all files.',
});

const aiSourcesPanel = ai({
  id: 'ai-sources-panel',
  name: 'AI Sources Panel',
  selector: 'fvdr-ai-sources-panel',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=2739-61739',
  description:
    'Every citation of the chat in a drawer next to the conversation. By file — grouped by folder, each file with the citation numbers it backs and an old-version marker. By question — grouped by the question asked; a citation opens its quoted passage with "Open in Documents". Footer: Export list, Use as chat scope.',
  whenToUse: [
    'The "N sources" action under an answer, or the sources icon in the chat header',
    'Reviewing everything a long conversation relied on before quoting it in a memo',
  ],
  whenNotToUse: [
    'The short list under a single answer — use AI Source List',
    'One inline marker in the answer text — use AI Citation',
  ],
  relatedComponents: ['ai-source-list', 'ai-citation', 'drawer', 'ai-scope-picker'],
  anatomy: [
    { index: 1, part: 'Drawer',   spec: 'fvdr-drawer 440 · header "Sources" + total count pill · close / Esc' },
    { index: 2, part: 'Tabs',     spec: 'fvdr-tabs S: By file · By question · divider below' },
    { index: 3, part: 'Search',   spec: 'fvdr-search M · filters files (and questions)' },
    { index: 4, part: 'Meta row', spec: '"11 citations from 7 files" / "3 questions · 11 citations" · Collapse all / Expand all link' },
    { index: 5, part: 'Group',    spec: 'By file: folder strip (stone-200, Label S, count) · By question: the question (Label S, ellipsised) + "5 sources"' },
    { index: 6, part: 'Row',      spec: 'fvdr-file-icon · name (Body 3) + locator (Caption) · version badge (blue, xs, rounded) · citation numbers · "…" (fvdrTooltip)' },
    { index: 7, part: 'Quote',    spec: 'By question: the open citation (number turns primary) shows the quoted passage + "Open in Documents"' },
    { index: 8, part: 'Footer',   spec: 'Export list · Use as chat scope — both secondary with icons' },
  ],
  codeSnippet: `<fvdr-ai-sources-panel [folders]="sourceFolders" [questions]="sourceQuestions"
  [(view)]="sourcesView" (docOpened)="openDoc($event)"
  (useAsScope)="scopeFromSources()" (exportRequested)="exportSources()"
  (closed)="sourcesOpen = false">
</fvdr-ai-sources-panel>`,
  claudePrompt:
    'For all citations of a chat use <fvdr-ai-sources-panel> (it is an fvdr-drawer, place it as the last child of the chat row). Inputs: folders: AiSourceFolder[] {name, files: AiSourceFile[] {doc, locator?, citations: number[], version?}}, questions: AiSourceQuestion[] {question, citations: AiSourceCitation[] {n, doc, locator?, quote?}}, view "file"|"question" (two-way), open, mode. Outputs: closed, docOpened(AiDocRef), moreClicked, exportRequested, useAsScope.',
});

const aiCoverage = ai({
  id: 'ai-coverage',
  name: 'AI Answer Coverage',
  selector: 'fvdr-ai-coverage',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=2798-199636',
  description:
    'Says how much of the question the answer could cover inside the chat scope. Everything found — one quiet line ("Based on 2 of 11 documents in scope · All requested data found · View scope"). Something missing — a card that names what was not found and offers Expand scope and Search all files. The assistant never fills a gap by guessing; this component is where it says so.',
  whenToUse: [
    'Under every answer in a chat with a scope',
    'Partial — some requested data is outside the scope',
    'Not found — nothing in scope; the answer says it won’t guess',
  ],
  whenNotToUse: [
    'Answers filtered by the user’s permissions — use AI Permission Note',
    'A failed request (timeout, rate limit) — use AI Error',
  ],
  relatedComponents: ['ai-permission-note', 'ai-scope-picker', 'ai-scope-bar'],
  anatomy: [
    { index: 1, part: 'Line',    spec: 'complete / narrowed: finished icon (primary) · Body 3 secondary · View scope / Edit scope link (semibold primary)' },
    { index: 2, part: 'Card',    spec: 'partial / not-found: stone-100 · 1px divider · radius-md · padding 12/16/16' },
    { index: 3, part: 'Title',   spec: 'attention icon (yellow) + Label M: "Based on 2 of 11 documents in scope" / "Not found in scope"' },
    { index: 4, part: 'Text',    spec: 'Body 3 secondary: "Not found in scope: a · b" / where the data may be' },
    { index: 5, part: 'Actions', spec: 'Expand scope · Search all files — fvdr-btn secondary S' },
  ],
  states: [
    { name: 'complete',  description: 'Whole-project scope, all data found' },
    { name: 'narrowed',  description: 'All data found inside a narrowed scope — the line names it and offers Edit scope' },
    { name: 'partial',   description: 'Some data not in scope — card lists what is missing' },
    { name: 'not-found', description: 'Nothing in scope — card says where the data may be instead' },
  ],
  codeSnippet: `<fvdr-ai-coverage state="complete" [used]="2" [inScope]="11"></fvdr-ai-coverage>
<fvdr-ai-coverage state="narrowed" scopeLabel="1. Financial and 2 selected files"></fvdr-ai-coverage>
<fvdr-ai-coverage state="partial" [used]="2" [inScope]="11"
  [missing]="['regional breakdown outside Europe', 'FY2026 forecast']"
  (expandScope)="openScope()" (searchAll)="searchEverywhere()">
</fvdr-ai-coverage>
<fvdr-ai-coverage state="not-found" hint="Files outside this chat’s scope, for example in “1. Financial”, may contain this data."></fvdr-ai-coverage>`,
  claudePrompt:
    'Under every scoped answer put <fvdr-ai-coverage>: state "complete"|"narrowed"|"partial"|"not-found", used, inScope, scopeLabel (narrowed), missing: string[] (partial), hint (not-found). Outputs scopeRequested (View/Edit scope), expandScope, searchAll. Never let an answer that missed data look complete.',
});

const aiChatHeader = ai({
  id: 'ai-chat-header',
  name: 'AI Chat Header',
  selector: 'fvdr-ai-chat-header',
  figmaNode: 'https://www.figma.com/design/Vhy3jLaJ9nasbzTtqbu3qB/AI-Assistant?node-id=2741-189812',
  description:
    'The bar above a full-screen chat (Figma approved chat, "Actions top"): the sidepanel button while the history rail is closed, the chat title with a chevron that opens the chat menu, and the Sources icon on the right.',
  whenToUse: [
    'Top of the full-screen AI assistant, under the product header',
    'Next to fvdr-ai-thread-list — the rail closes, this button opens it again',
  ],
  whenNotToUse: [
    'Sidebar and floating shells — fvdr-ai-panel has its own header',
  ],
  relatedComponents: ['ai-thread-list', 'ai-conversation', 'ai-sources-panel'],
  anatomy: [
    { index: 1, part: 'Bar',        spec: '56 high · padding 8 16 8 8' },
    { index: 2, part: 'Sidepanel',  spec: '40px icon button (sidepanel-left) · only while the rail is closed · tooltip "Open sidebar"' },
    { index: 3, part: 'Title',      spec: 'Body 2 + chevron-down · 40 high · 16 sides · ellipsis · emits titleClicked' },
    { index: 4, part: 'Sources',    spec: '40px icon button (note) on the right · tooltip "Sources" · emits sourcesClicked' },
  ],
  codeSnippet: `<fvdr-ai-chat-header [title]="chat.title" [showHistoryToggle]="!historyOpen" [showSources]="true"
  (historyToggled)="historyOpen = true" (sourcesClicked)="sourcesOpen = true">
</fvdr-ai-chat-header>`,
  claudePrompt:
    'Use <fvdr-ai-chat-header> above a full-screen chat: title, showHistoryToggle (true while the history rail is closed), showSources; outputs historyToggled, titleClicked, sourcesClicked. Extra icon actions go in ng-content, each with fvdrTooltip.',
});

export const DS_AI_SHIPPED: ComponentDocEntry[] = [
  aiComposer,
  aiSteps,
  aiBubble,
  aiCitation,
  aiOverview,
  aiStatList,
  aiBarList,
  aiPeopleTable,
  aiActions,
];

/** Everything built on top of them. */
export const DS_AI_PLANNED: ComponentDocEntry[] = [
  // Conversation core
  aiConversation,
  aiEmptyState,
  aiOrb,
  aiSuggestions,
  aiMarkdown,
  aiToolCall,
  aiAttachment,
  aiError,
  // VDR answer blocks
  aiAnswerDocList,
  aiAnswerTable,
  aiAnswerSummary,
  aiAnswerReport,
  aiSourceList,
  aiPermissionNote,
  aiScopeBar,
  aiScopePicker,
  aiSourcesPanel,
  aiCoverage,
  aiInlinePrompt,
  // Shells, history & governance
  aiPanel,
  aiThreadList,
  aiChatHeader,
  aiFeedbackModal,
  aiConsentBanner,
  aiUsageMeter,
];

export const DS_AI_REGISTRY: ComponentDocEntry[] = [...DS_AI_SHIPPED, ...DS_AI_PLANNED];
