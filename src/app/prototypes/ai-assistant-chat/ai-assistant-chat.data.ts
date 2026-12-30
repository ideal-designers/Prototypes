import type { TreeNode } from '../../shared/ds';
import type { FvdrFileType } from '../../shared/ds/components/file-icon/file-icon.component';

/**
 * Project structure the scope picker works on. Names and numbering follow the Figma
 * mockups (AI-Assistant, section "AI assistant - Chat V1.1"): 11 documents in 5 folders.
 */
export const PROJECT_NAME = 'Project Atlas';
export const PROJECT_MARK = 'RN';
export const TOTAL_DOCS = 11;

/** The two documents the revenue example is built from. */
export const REVENUE_AUDIT_ID = 'd-audit';
export const REVENUE_MGMT_ID = 'd-mgmt';

const file = (id: string, label: string, fileType: FvdrFileType): TreeNode => ({ id, label, fileType });
const folder = (id: string, label: string, children: TreeNode[], expanded = false): TreeNode =>
  ({ id, label, fileType: 'folder-colored', children, expanded });

/** Fresh tree per call — fvdr-tree and the picker write node state back. */
export function buildProjectTree(): TreeNode[] {
  return [{
    id: 'root', label: PROJECT_NAME, mark: PROJECT_MARK, expanded: true, children: [
      folder('f1', '1 Financial', [
        file(REVENUE_AUDIT_ID, '1.1 FY2025 audit report.pdf', 'pdf'),
        file('d-budget', '1.2 Budget FY2026.xlsx', 'xls'),
      ]),
      folder('f2', '2 Legal', [
        file('d-spa', '2.1 Share Purchase Agreement.pdf', 'pdf'),
        file('d-litigation', '2.2 Pending litigation register.xlsx', 'xls'),
      ]),
      folder('f3', '3 Commercial', [
        folder('f3-1', '3.1 Customer contracts', [
          folder('f3-1-1', '3.1.1 Framework agreements', [
            file('d-helios', '3.1.1 Framework Agreement – Helios Retail.pdf', 'pdf'),
          ]),
          file('d-adler', '3.1.2 Supply Agreement – Adler GmbH.pdf', 'pdf'),
          file('d-nordlicht', '3.1.3 Distribution – Nordlicht AG.pdf', 'pdf'),
        ], true),
        folder('f3-2', '3.2 Pricing and discounts', [
          file('d-pricing', 'Pricing policy 2026.xlsx', 'xls'),
        ]),
      ], true),
      folder('f4', '4 HR & employment', [
        file('d-hr', 'Employment agreements register.xlsx', 'xls'),
      ]),
      folder('f5', '5 Management', [
        file('d-board', '5.1 Board minutes Oct 2026.pdf', 'pdf'),
        file(REVENUE_MGMT_ID, '5.2 Management accounts Q4.xlsx', 'xls'),
      ]),
    ],
  }];
}

/** Sample history: every chat opens with one question and a canned answer. */
export const CHAT_THREADS: { id: string; title: string; pinned?: boolean; q?: string; a?: string }[] = [
  { id: 'qna', title: 'Open Q&A questions – Project Atlas', pinned: true,
    q: 'Which Q&A questions are still open?',
    a: 'There are 7 open questions. 4 are about customer contracts, 2 about tax and 1 about HR. The oldest one, on the change of control consent for Helios Retail, has been waiting for 6 days.' },
  { id: 'current', title: 'What was our revenue growth in FY2025?' },
  { id: 't1', title: 'Key Financial Highlights',
    q: 'What are the key financial highlights?',
    a: 'FY2025 revenue was $448M (+12%), EBITDA $81M and net debt $64M. Cash conversion improved from 71% to 78%.' },
  { id: 't2', title: 'Change of control clauses in customer contracts',
    q: 'Are there change of control clauses in customer contracts?',
    a: 'Yes, 2 of the 3 customer contracts have one. Helios Retail needs prior written consent, and Adler GmbH may terminate within 60 days. The Nordlicht AG agreement has no such clause.' },
  { id: 't3', title: 'Key financial highlights FY2025',
    q: 'Summarize the key financial highlights for FY2025.',
    a: 'Revenue grew 12% to $448M, driven by direct-to-consumer sales (+21%). Gross margin was 43% and EBITDA margin 18%.' },
  { id: 't4', title: 'Pending litigation and contingent liabilities',
    q: 'What litigation is pending and what are the contingent liabilities?',
    a: 'The register lists 3 open cases with a total exposure of $4.2M. The largest is a supplier dispute ($2.6M) with a hearing expected in Q2.' },
  { id: 't5', title: 'EBITDA adjustments: FY2023 vs FY2025',
    q: 'How did EBITDA adjustments change from FY2023 to FY2025?',
    a: 'Adjustments fell from $9.4M to $5.1M. Most of the difference is one-off restructuring costs that did not repeat after FY2023.' },
  { id: 't6', title: 'Which employment agreements have non-competes?',
    q: 'Which employment agreements have non-competes?',
    a: '12 agreements include a non-compete, mostly for management and sales. The usual term is 12 months.' },
  { id: 't7', title: 'IP ownership and license gaps',
    q: 'Are there any gaps in IP ownership or licences?',
    a: 'Two gaps stand out: no signed IP assignment from one former contractor, and a software licence that expires in March 2027.' },
  { id: 't8', title: 'Red flags summary for the IC memo',
    q: 'Give me a red flags summary for the IC memo.',
    a: 'Top risks: change of control consents in key contracts, $4.2M of pending litigation and revenue concentration in the top 10 customers.' },
  { id: 't9', title: 'Lease expiry dates for all properties',
    q: 'When do the property leases expire?',
    a: 'I found no lease agreements in this project, so I cannot give expiry dates. Ask the seller to add them to the data room.' },
  { id: 't10', title: 'Tax audit findings 2022–2024',
    q: 'What did the tax audits find for 2022–2024?',
    a: 'The project has no tax audit reports. The audit report mentions a $0.8M provision for an open VAT review.' },
  { id: 't11', title: 'Top 10 customers by revenue concentration',
    q: 'How concentrated is revenue among the top 10 customers?',
    a: 'The top 10 customers bring 46% of revenue. The largest single customer accounts for 11%.' },
  { id: 't12', title: 'Missing documents in Legal folder',
    q: 'Which documents are missing in the Legal folder?',
    a: 'Usually expected but not found: articles of association, a shareholder register and material lease agreements.' },
  { id: 't13', title: 'GDPR and data privacy compliance review',
    q: 'Is the company compliant with GDPR and data privacy rules?',
    a: 'I found no privacy policy or processing records in the project, so compliance cannot be confirmed.' },
  { id: 't14', title: 'Summarize management presentation',
    q: 'Summarize the management presentation.',
    a: 'The presentation is not in this project. The latest board minutes focus on European pricing, direct-to-consumer growth and the FY2026 budget.' },
];

export const REVENUE_QUESTION = 'What was our revenue growth in FY2025 and what drove it?';

/** One row of the "Completed 4 steps" trace under an answer. */
export interface TraceStep { title: string; text: string; open: boolean }

/** Files the sample history "picked" per chat; an empty list = the project has nothing on the topic. */
const TRACE_FILES: Record<string, string[]> = {
  qna: ['3.1.1 Framework Agreement – Helios Retail.pdf', 'Employment agreements register.xlsx'],
  t1: ['1.1 FY2025 audit report.pdf', '5.2 Management accounts Q4.xlsx'],
  t2: ['3.1.1 Framework Agreement – Helios Retail.pdf', '3.1.2 Supply Agreement – Adler GmbH.pdf', '3.1.3 Distribution – Nordlicht AG.pdf'],
  t3: ['1.1 FY2025 audit report.pdf', '5.2 Management accounts Q4.xlsx'],
  t4: ['2.2 Pending litigation register.xlsx'],
  t5: ['1.1 FY2025 audit report.pdf', '5.2 Management accounts Q4.xlsx'],
  t6: ['Employment agreements register.xlsx'],
  t7: ['2.1 Share Purchase Agreement.pdf', 'Employment agreements register.xlsx'],
  t8: ['2.2 Pending litigation register.xlsx', '3.1.1 Framework Agreement – Helios Retail.pdf'],
  t9: [], t10: ['1.1 FY2025 audit report.pdf'], t11: ['5.2 Management accounts Q4.xlsx'],
  t12: [], t13: [], t14: ['5.1 Board minutes Oct 2026.pdf'],
};
const REVENUE_FILES = ['1.1 FY2025 audit report.pdf', '5.2 Management accounts Q4.xlsx'];

/** `selected` — names of the files the scope was limited to; empty = the entire project. */
export function buildTrace(chatId: string, question: string, selected: string[]): TraceStep[] {
  const picked = selected.length ? selected.slice(0, 3) : TRACE_FILES[chatId] ?? REVENUE_FILES;
  const more = selected.length > 3 ? ` and ${selected.length - 3} more` : '';
  const step = (title: string, text: string, open = false) => ({ title, text, open });
  return [
    step('Understood the request', chatId === 'current' && question === REVENUE_QUESTION || !question
      ? 'Looking for FY2025 revenue, growth vs FY2024 and the drivers behind it' : `Looking for an answer to “${question}”`, true),
    step('Searched documents', selected.length
      ? `Searched the ${selected.length} ${selected.length === 1 ? 'document' : 'documents'} you selected`
      : `Searched all ${TOTAL_DOCS} documents in the project`),
    step('Picked the most relevant files', picked.length ? picked.join(', ') + more : 'No document in the project covers this directly'),
    step('Wrote the answer', picked.length ? 'Summarised the findings and linked the sources' : 'Explained what is missing from the project'),
  ];
}
