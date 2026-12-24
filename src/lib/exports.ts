import * as XLSX from 'xlsx';
import type {
  BidItemRecord,
  BusinessProfile,
  DocumentRecord,
  EligibilityRecord,
  RequirementRecord,
  ReviewRecord,
  TenderIQStateData,
  TenderRecord,
} from '@/types/models';
import { calculateBidLine, formatDisplayDate, formatINR, safeDownloadBlob } from './utils';

export function exportRowsToCSV(
  rows: Record<string, string | number | boolean | null | undefined>[],
  filename: string
): void {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escapeCell = (val: unknown) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  safeDownloadBlob(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportRowsToExcel(
  rows: Record<string, string | number | boolean | null | undefined>[],
  sheetName: string,
  filename: string
): void {
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Note: 'No matching records' }]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  safeDownloadBlob(blob, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportStateBackupJSON(state: TenderIQStateData): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    application: 'LEO TenderIQ (Legendary One)',
    demoNotice: 'Frontend-only local demo backup. Not production security.',
    ...state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  safeDownloadBlob(blob, `leo-tenderiq-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

export interface ParsedCSV {
  headers: string[];
  rows: string[][];
}

export function parseCSVText(text: string): ParsedCSV {
  const lines: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++;
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c.length > 0)) {
        lines.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }
  currentRow.push(currentCell.trim());
  if (currentRow.some((c) => c.length > 0)) {
    lines.push(currentRow);
  }

  if (!lines.length) return { headers: [], rows: [] };
  return { headers: lines[0], rows: lines.slice(1) };
}

export interface TenderPackPayload {
  profile: BusinessProfile;
  tender: TenderRecord;
  requirements: RequirementRecord[];
  eligibility: EligibilityRecord[];
  documents: DocumentRecord[];
  bids: BidItemRecord[];
  reviews: ReviewRecord[];
  dateFormat: 'DD MMM YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
}

export function downloadTenderExportPackJSON(pack: TenderPackPayload): void {
  const bidTotals = pack.bids.reduce(
    (acc, item) => {
      const c = calculateBidLine(item.qty, item.cost, item.discountPercent, item.taxPercent);
      return {
        subtotal: acc.subtotal + c.lineSubtotal,
        discount: acc.discount + c.discountAmount,
        tax: acc.tax + c.taxAmount,
        total: acc.total + c.lineTotal,
      };
    },
    { subtotal: 0, discount: 0, tax: 0, total: 0 }
  );

  const summary = {
    notice: 'SIMULATED / LOCAL DEMO EXPORT PACK — NOT AN OFFICIAL SUBMISSION',
    generatedAt: new Date().toISOString(),
    company: pack.profile.companyName,
    product: pack.profile.productName,
    tender: pack.tender,
    counts: {
      requirements: pack.requirements.length,
      eligibilityItems: pack.eligibility.length,
      documents: pack.documents.length,
      bidItems: pack.bids.length,
      reviews: pack.reviews.length,
    },
    bidTotalsINR: bidTotals,
    requirements: pack.requirements,
    eligibility: pack.eligibility,
    documents: pack.documents.map(({ localPreviewContent: _omit, ...meta }) => meta),
    bids: pack.bids,
    reviews: pack.reviews,
  };

  const blob = new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' });
  safeDownloadBlob(blob, `${pack.tender.referenceId}-demo-export-pack.json`);
}

export function openPrintableTenderPack(pack: TenderPackPayload): void {
  const bidRows = pack.bids
    .map((b) => {
      const calc = calculateBidLine(b.qty, b.cost, b.discountPercent, b.taxPercent);
      return `<tr>
        <td>${escapeHtml(b.referenceId)}</td>
        <td>${escapeHtml(b.technicalItem)}</td>
        <td>${escapeHtml(b.commercialItem)}</td>
        <td style="text-align:right">${b.qty}</td>
        <td style="text-align:right">${formatINR(b.cost)}</td>
        <td style="text-align:right">${b.discountPercent}%</td>
        <td style="text-align:right">${b.taxPercent}%</td>
        <td style="text-align:right"><strong>${formatINR(calc.lineTotal)}</strong></td>
      </tr>`;
    })
    .join('');

  const grandTotal = pack.bids.reduce((sum, b) => {
    return sum + calculateBidLine(b.qty, b.cost, b.discountPercent, b.taxPercent).lineTotal;
  }, 0);

  const elgRows = pack.eligibility
    .map(
      (e) => `<tr>
        <td>${escapeHtml(e.referenceId)}</td>
        <td>${escapeHtml(e.answer.toUpperCase())}</td>
        <td>${escapeHtml(e.evidenceReference || '—')}</td>
        <td>${formatDisplayDate(e.expiry, pack.dateFormat)}</td>
        <td>${escapeHtml(e.status)}</td>
      </tr>`
    )
    .join('');

  const docRows = pack.documents
    .map(
      (d) => `<tr>
        <td>${escapeHtml(d.referenceId)}</td>
        <td>${escapeHtml(d.documentName)}</td>
        <td>${escapeHtml(d.version)}</td>
        <td>${formatDisplayDate(d.expiry, pack.dateFormat)}</td>
        <td>${escapeHtml(d.status)}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(pack.tender.referenceId)} — Bid Export Pack (Demo)</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; margin: 28px; color: #0f172a; font-size: 12px; }
    .banner { background: #fef3c7; border: 1px solid #f59e0b; color: #78350f; padding: 8px 12px; border-radius: 6px; margin-bottom: 16px; font-weight: 600; }
    header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0a1628; padding-bottom: 12px; margin-bottom: 18px; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img { height: 38px; object-fit: contain; }
    h1 { font-size: 18px; margin: 0; color: #0a1628; }
    h2 { font-size: 14px; margin: 18px 0 8px; color: #0a1628; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
    .meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; background: #f8fafc; padding: 10px; border-radius: 6px; border: 1px solid #e2e8f0; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #0a1628; color: #ffffff; font-size: 11px; }
    .total { text-align: right; font-size: 14px; font-weight: 700; margin-top: 8px; }
    footer { margin-top: 24px; font-size: 10px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 8px; display: flex; justify-content: space-between; }
    @media print { button { display: none; } }
  </style>
</head>
<body>
  <div class="banner">SIMULATED / LOCAL DEMO EXPORT PACK — For demonstration only. Not an official tender submission or legal eligibility opinion.</div>
  <header>
    <div class="brand">
      <img src="${escapeHtml(pack.profile.logoUrl)}" alt="${escapeHtml(pack.profile.companyName)}" onerror="this.style.display='none'" />
      <div>
        <h1>${escapeHtml(pack.profile.productName)} — Bid Export Pack</h1>
        <div>${escapeHtml(pack.profile.companyName)} • ${escapeHtml(pack.profile.tagline)}</div>
      </div>
    </div>
    <div style="text-align:right">
      <div><strong>${escapeHtml(pack.tender.referenceId)}</strong></div>
      <div>${escapeHtml(pack.profile.city)}, ${escapeHtml(pack.profile.state)}</div>
      <div>Generated: ${new Date().toLocaleDateString('en-IN')}</div>
    </div>
  </header>

  <div class="meta">
    <div><strong>Tender Title:</strong><br/>${escapeHtml(pack.tender.title)}</div>
    <div><strong>Notice Reference:</strong><br/>${escapeHtml(pack.tender.reference)}</div>
    <div><strong>Authority Alias:</strong><br/>${escapeHtml(pack.tender.authorityAlias)}</div>
    <div><strong>Category:</strong><br/>${escapeHtml(pack.tender.category)}</div>
    <div><strong>Estimated Value:</strong><br/>${formatINR(pack.tender.estimatedValue)}</div>
    <div><strong>Closing Date:</strong><br/>${formatDisplayDate(pack.tender.closingDate, pack.dateFormat)}</div>
  </div>

  <h2>Eligibility Checklist (${pack.eligibility.length})</h2>
  <table>
    <thead><tr><th>Ref ID</th><th>Answer</th><th>Evidence Reference</th><th>Expiry</th><th>Status</th></tr></thead>
    <tbody>${elgRows || '<tr><td colspan="5">No eligibility records linked.</td></tr>'}</tbody>
  </table>

  <h2>Linked Documents (${pack.documents.length})</h2>
  <table>
    <thead><tr><th>Ref ID</th><th>Document Name</th><th>Version</th><th>Expiry</th><th>Status</th></tr></thead>
    <tbody>${docRows || '<tr><td colspan="5">No documents linked.</td></tr>'}</tbody>
  </table>

  <h2>Bid Costing Schedule (${pack.bids.length})</h2>
  <table>
    <thead><tr><th>Ref ID</th><th>Technical Item</th><th>Commercial Item</th><th>Qty</th><th>Unit Cost</th><th>Disc</th><th>Tax</th><th>Line Total</th></tr></thead>
    <tbody>${bidRows || '<tr><td colspan="8">No bid line items linked.</td></tr>'}</tbody>
  </table>
  <div class="total">Estimated Bid Pack Total (incl. GST demo rate): ${formatINR(grandTotal)}</div>

  <p style="margin-top:16px"><button onclick="window.print()" style="padding:6px 14px;background:#0a1628;color:#fff;border:none;border-radius:4px;cursor:pointer;">Print / Save as PDF</button></p>

  <footer>
    <span>Powered by ${escapeHtml(pack.profile.companyName)} (${escapeHtml(pack.profile.website)})</span>
    <span>GSTIN (Demo): ${escapeHtml(pack.profile.gstinDemo)} • Local Browser Demo</span>
  </footer>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=960,height=760');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
