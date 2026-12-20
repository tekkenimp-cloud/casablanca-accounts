import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import * as XLSX from 'xlsx';
import type { FinancialSummary, FullDataset } from '../types';
import { isDateInRange } from '../utils/calculations';
import {
  CHANNEL_LABELS,
  formatArabicDate,
  formatMoney,
  formatNumber,
  LOSS_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
} from '../utils/format';

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function saveOrShareBinaryFile(
  filename: string,
  bytes: Uint8Array,
  mimeType: string,
  shareTitle: string
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const base64Data = uint8ArrayToBase64(bytes);
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: shareTitle,
      url: saved.uri,
      dialogTitle: shareTitle,
    });
    return;
  }

  const blob = new Blob([bytes as unknown as BlobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function saveOrShareTextFile(
  filename: string,
  content: string,
  mimeType: string,
  shareTitle: string
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const saved = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({
      title: shareTitle,
      url: saved.uri,
      dialogTitle: shareTitle,
    });
    return;
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function setRtlSheet(ws: XLSX.WorkSheet, colWidths: number[]): XLSX.WorkSheet {
  ws['!views'] = [{ RTL: true }];
  ws['!cols'] = colWidths.map((wch) => ({ wch }));
  return ws;
}

/**
 * Generates a standard binary .xlsx workbook using SheetJS with proper Arabic RTL sheets
 * that opens reliably in Microsoft Excel and WPS Office on Android & iPhone.
 */
export async function exportFinancialExcel(
  dataset: FullDataset,
  summary: FinancialSummary,
  startDate: string,
  endDate: string,
  periodLabel: string
): Promise<void> {
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  const restaurantName = dataset.settings.restaurant_name || 'كازا بلانكا';
  const currency = dataset.settings.currency || 'د.ل';

  // 1. Summary Sheet (الملخص المالي)
  const summaryRows: Array<Array<string | number>> = [
    [`التقرير المالي - ${restaurantName}`, ''],
    ['الفترة', periodLabel],
    ['من تاريخ', startDate],
    ['إلى تاريخ', endDate],
    ['العملة', currency],
    ['', ''],
    ['البند المالي', `القيمة (${currency})`],
    ['مبيعات نقدي (كاش)', summary.salesCash],
    ['مبيعات بطاقة مصرفية', summary.salesCard],
    ['مبيعات بريستو', summary.salesPresto],
    ['إجمالي المبيعات', summary.totalSales],
    ['', ''],
    ['إجمالي المشتريات', summary.totalPurchases],
    ['المرتبات الصافية المدفوعة', summary.salariesPaid],
    ['إجمالي خصومات وسلف المرتبات', summary.salariesDeductions],
    ['الإيجارات والمصاريف المدفوعة', summary.rentsPaid],
    ['الإيجارات والمصاريف المستحقة (غير مدفوعة)', summary.rentsDue],
    ['إجمالي الخسائر', summary.totalLosses],
    ['إجمالي المصروفات والخسائر', summary.totalExpenses],
    ['', ''],
    ['الكاش المفترض في الدرج', summary.expectedDrawerCash],
    [summary.netProfit >= 0 ? 'صافي المربح' : 'صافي الخسارة', summary.netProfit],
  ];
  const wsSummary = setRtlSheet(XLSX.utils.aoa_to_sheet(summaryRows), [38, 22]);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'الملخص المالي');

  // 2. Sales Sheet (المبيعات)
  const salesFiltered = dataset.sales
    .filter((s) => !s.deleted_at && isDateInRange(s.date, startDate, endDate))
    .sort((a, b) => b.date.localeCompare(a.date));
  const salesRows: Array<Array<string | number>> = [
    ['التاريخ', 'طريقة التحصيل', `المبلغ (${currency})`, 'ملاحظة'],
    ...salesFiltered.map((s) => [s.date, CHANNEL_LABELS[s.channel], s.amount, s.note || '-']),
    ['الإجمالي', '', summary.totalSales, ''],
  ];
  XLSX.utils.book_append_sheet(wb, setRtlSheet(XLSX.utils.aoa_to_sheet(salesRows), [16, 18, 18, 32]), 'المبيعات');

  // 3. Purchases Sheet (المشتريات)
  const purchasesFiltered = dataset.purchases
    .filter((p) => !p.deleted_at && isDateInRange(p.date, startDate, endDate))
    .sort((a, b) => b.date.localeCompare(a.date));
  const purchaseRows: Array<Array<string | number>> = [
    ['التاريخ', 'البيان / المورد', 'طريقة الدفع', `المبلغ (${currency})`, 'ملاحظة'],
    ...purchasesFiltered.map((p) => [
      p.date,
      p.description,
      PAYMENT_METHOD_LABELS[p.payment_method],
      p.amount,
      p.note || '-',
    ]),
    ['الإجمالي', '', '', summary.totalPurchases, ''],
  ];
  XLSX.utils.book_append_sheet(
    wb,
    setRtlSheet(XLSX.utils.aoa_to_sheet(purchaseRows), [16, 26, 18, 18, 28]),
    'المشتريات'
  );

  // 4. Salaries & Deductions Sheet (المرتبات والخصومات)
  const empMap = new Map(dataset.employees.map((e) => [e.id, e]));
  const paymentsFiltered = dataset.salary_payments
    .filter((sp) => !sp.deleted_at && isDateInRange(sp.paid_date, startDate, endDate))
    .sort((a, b) => b.paid_date.localeCompare(a.paid_date));
  const deductionsFiltered = dataset.salary_deductions
    .filter((sd) => !sd.deleted_at && isDateInRange(sd.date, startDate, endDate))
    .sort((a, b) => b.date.localeCompare(a.date));

  const salaryRows: Array<Array<string | number>> = [
    ['المرتبات المصروفة', '', '', '', '', '', ''],
    ['تاريخ الصرف', 'الشهر', 'الموظف', 'الراتب الأساسي', 'الخصومات', 'الصافي المدفوع', 'طريقة الدفع'],
    ...paymentsFiltered.map((sp) => [
      sp.paid_date,
      sp.month,
      empMap.get(sp.employee_id)?.name || 'موظف',
      sp.base_salary,
      sp.total_deductions,
      sp.net_paid,
      PAYMENT_METHOD_LABELS[sp.payment_method],
    ]),
    ['', '', '', '', '', '', ''],
    ['سجل الخصومات والسلف خلال الفترة', '', '', '', '', '', ''],
    ['التاريخ', 'الشهر', 'الموظف', `المبلغ (${currency})`, 'السبب', '', ''],
    ...deductionsFiltered.map((sd) => [
      sd.date,
      sd.month,
      empMap.get(sd.employee_id)?.name || 'موظف',
      sd.amount,
      sd.reason || '-',
      '',
      '',
    ]),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    setRtlSheet(XLSX.utils.aoa_to_sheet(salaryRows), [16, 12, 22, 16, 16, 16, 18]),
    'المرتبات والخصومات'
  );

  // 5. Rents Sheet (الإيجارات والمصاريف)
  const rentsFiltered = dataset.rents
    .filter((r) => !r.deleted_at && isDateInRange(r.date, startDate, endDate))
    .sort((a, b) => b.date.localeCompare(a.date));
  const rentRows: Array<Array<string | number>> = [
    ['التاريخ', 'الشهر', 'التصنيف', 'الحالة', 'طريقة الدفع', `المبلغ (${currency})`, 'ملاحظة'],
    ...rentsFiltered.map((r) => [
      r.date,
      r.month,
      r.category,
      r.status === 'paid' ? 'مدفوع' : 'مستحق',
      PAYMENT_METHOD_LABELS[r.payment_method],
      r.amount,
      r.note || '-',
    ]),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    setRtlSheet(XLSX.utils.aoa_to_sheet(rentRows), [16, 12, 18, 12, 16, 16, 26]),
    'الإيجارات والمصاريف'
  );

  // 6. Losses Sheet (الخسائر)
  const lossesFiltered = dataset.losses
    .filter((l) => !l.deleted_at && isDateInRange(l.date, startDate, endDate))
    .sort((a, b) => b.date.localeCompare(a.date));
  const lossRows: Array<Array<string | number>> = [
    ['التاريخ', 'نوع الخسارة', `القيمة (${currency})`, 'السبب / ملاحظة'],
    ...lossesFiltered.map((l) => [l.date, LOSS_TYPE_LABELS[l.loss_type], l.amount, l.reason || '-']),
    ['الإجمالي', '', summary.totalLosses, ''],
  ];
  XLSX.utils.book_append_sheet(wb, setRtlSheet(XLSX.utils.aoa_to_sheet(lossRows), [16, 18, 18, 32]), 'الخسائر');

  // 7. Inventory Sheet (المخزون)
  const activeInv = dataset.inventory_items.filter((i) => !i.deleted_at);
  const invRows: Array<Array<string | number>> = [
    ['الصنف', 'الوحدة', 'الكمية الحالية', 'حد التنبيه', 'الحالة', `القيمة التقديرية (${currency})`],
    ...activeInv.map((item) => [
      item.name,
      item.unit,
      item.current_quantity,
      item.min_threshold,
      item.current_quantity <= item.min_threshold ? 'نقص بالمخزون' : 'متوفر',
      item.approx_cost ?? 0,
    ]),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    setRtlSheet(XLSX.utils.aoa_to_sheet(invRows), [24, 12, 14, 14, 16, 20]),
    'المخزون'
  );

  // 8. Daily Closings Archive (أرشيف التقفيلات)
  const activeClosings = dataset.daily_closings
    .filter((c) => !c.deleted_at && isDateInRange(c.closing_date, startDate, endDate))
    .sort((a, b) => b.closing_date.localeCompare(a.closing_date));
  const closingRows: Array<Array<string | number>> = [
    [
      'تاريخ التقفيل',
      'كاش',
      'بطاقة',
      'بريستو',
      'إجمالي المبيعات',
      'المشتريات',
      'المرتبات',
      'الإيجارات',
      'الخسائر',
      'الكاش المفترض بالدرج',
      'صافي اليوم',
      'ملاحظة',
    ],
    ...activeClosings.map((c) => [
      c.closing_date,
      c.sales_cash,
      c.sales_card,
      c.sales_presto,
      c.total_sales,
      c.total_purchases,
      c.salaries_paid,
      c.rents_paid,
      c.total_losses,
      c.expected_drawer_cash,
      c.net_profit,
      c.note || '-',
    ]),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    setRtlSheet(XLSX.utils.aoa_to_sheet(closingRows), [15, 13, 13, 13, 16, 14, 14, 14, 13, 20, 15, 24]),
    'أرشيف التقفيلات'
  );

  const arrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const bytes = new Uint8Array(arrayBuffer);
  const safeName = `تقرير_كازا_بلانكا_${startDate}_${endDate}.xlsx`;

  await saveOrShareBinaryFile(
    safeName,
    bytes,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    `التقرير المالي - ${restaurantName}`
  );
}

/**
 * Generates a standalone printable Arabic HTML report and either triggers print (Web/iPhone Safari)
 * or opens/shares a clean HTML document on Android Capacitor for instant printing/saving as PDF.
 */
export async function printOrShareArabicReport(
  dataset: FullDataset,
  summary: FinancialSummary,
  startDate: string,
  endDate: string,
  periodLabel: string
): Promise<void> {
  const restaurantName = dataset.settings.restaurant_name || 'كازا بلانكا';
  const currency = dataset.settings.currency || 'د.ل';

  const salesFiltered = dataset.sales
    .filter((s) => !s.deleted_at && isDateInRange(s.date, startDate, endDate))
    .sort((a, b) => b.date.localeCompare(a.date));
  const purchasesFiltered = dataset.purchases
    .filter((p) => !p.deleted_at && isDateInRange(p.date, startDate, endDate))
    .sort((a, b) => b.date.localeCompare(a.date));
  const lossesFiltered = dataset.losses
    .filter((l) => !l.deleted_at && isDateInRange(l.date, startDate, endDate))
    .sort((a, b) => b.date.localeCompare(a.date));
  const rentsFiltered = dataset.rents
    .filter((r) => !r.deleted_at && isDateInRange(r.date, startDate, endDate))
    .sort((a, b) => b.date.localeCompare(a.date));

  const escapeHtml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const logoHtml = dataset.settings.logo_data_url
    ? `<img src="${dataset.settings.logo_data_url}" alt="الشعار" style="width:58px;height:58px;object-fit:cover;border-radius:12px;border:1px solid #cbd5e1;" />`
    : '';

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<title>التقرير المالي - ${escapeHtml(restaurantName)}</title>
<style>
  * { box-sizing: border-box; }
  body {
    font-family: 'Cairo', 'Segoe UI', Tahoma, Arial, sans-serif;
    direction: rtl;
    margin: 0;
    padding: 24px;
    background: #fff;
    color: #0f172a;
    font-size: 13px;
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 2px solid #0f172a;
    padding-bottom: 14px;
    margin-bottom: 20px;
  }
  .brand { display: flex; align-items: center; gap: 12px; }
  .brand h1 { margin: 0; font-size: 22px; color: #0f172a; }
  .brand p { margin: 3px 0 0; color: #475569; font-size: 12px; }
  .meta { text-align: left; font-size: 12px; color: #334155; }
  .hero {
    padding: 16px 20px;
    border-radius: 12px;
    margin-bottom: 18px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    border: 2px solid ${summary.netProfit >= 0 ? '#10b981' : '#f43f5e'};
    background: ${summary.netProfit >= 0 ? '#ecfdf5' : '#fff1f2'};
  }
  .hero-label { font-size: 14px; font-weight: 700; color: ${summary.netProfit >= 0 ? '#065f46' : '#9f1239'}; }
  .hero-val { font-size: 26px; font-weight: 900; color: ${summary.netProfit >= 0 ? '#047857' : '#be123c'}; }
  .grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin-bottom: 20px;
  }
  .box {
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    padding: 10px 12px;
    background: #f8fafc;
  }
  .box .lbl { font-size: 11px; color: #475569; margin-bottom: 4px; }
  .box .val { font-size: 16px; font-weight: 800; color: #0f172a; }
  h2 {
    font-size: 15px;
    margin: 18px 0 8px;
    padding-bottom: 4px;
    border-bottom: 1px solid #e2e8f0;
    color: #0f172a;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 14px;
  }
  th, td {
    border: 1px solid #cbd5e1;
    padding: 7px 10px;
    text-align: right;
  }
  th {
    background: #f1f5f9;
    font-weight: 700;
    color: #0f172a;
  }
  .footer {
    margin-top: 26px;
    padding-top: 10px;
    border-top: 1px dashed #94a3b8;
    font-size: 11px;
    color: #64748b;
    display: flex;
    justify-content: space-between;
  }
  @media print {
    body { padding: 0; }
    .no-print-btn { display: none !important; }
  }
</style>
</head>
<body>
  <div class="header">
    <div class="brand">
      ${logoHtml}
      <div>
        <h1>${escapeHtml(restaurantName)}</h1>
        <p>التقرير المالي الشامل — ${escapeHtml(periodLabel)}</p>
      </div>
    </div>
    <div class="meta">
      <div>من: ${escapeHtml(formatArabicDate(startDate))}</div>
      <div>إلى: ${escapeHtml(formatArabicDate(endDate))}</div>
      <div>تاريخ الطباعة: ${escapeHtml(formatArabicDate(new Date().toISOString().slice(0, 10)))}</div>
    </div>
  </div>

  <div class="hero">
    <div>
      <div class="hero-label">${summary.netProfit >= 0 ? 'صافي المربح خلال الفترة' : 'صافي الخسارة خلال الفترة'}</div>
      <div style="font-size:11px;color:#475569;margin-top:4px;">
        المبيعات (${formatNumber(summary.totalSales)}) − المصروفات والخسائر (${formatNumber(summary.totalExpenses)})
      </div>
    </div>
    <div class="hero-val">${escapeHtml(formatMoney(summary.netProfit, currency))}</div>
  </div>

  <div class="grid">
    <div class="box"><div class="lbl">إجمالي المبيعات</div><div class="val">${escapeHtml(formatMoney(summary.totalSales, currency))}</div></div>
    <div class="box"><div class="lbl">مبيعات نقدي (كاش)</div><div class="val">${escapeHtml(formatMoney(summary.salesCash, currency))}</div></div>
    <div class="box"><div class="lbl">مبيعات بطاقة مصرفية</div><div class="val">${escapeHtml(formatMoney(summary.salesCard, currency))}</div></div>
    <div class="box"><div class="lbl">مبيعات بريستو</div><div class="val">${escapeHtml(formatMoney(summary.salesPresto, currency))}</div></div>
    <div class="box"><div class="lbl">إجمالي المشتريات</div><div class="val">${escapeHtml(formatMoney(summary.totalPurchases, currency))}</div></div>
    <div class="box"><div class="lbl">المرتبات المدفوعة (الخصومات: ${formatNumber(summary.salariesDeductions)})</div><div class="val">${escapeHtml(formatMoney(summary.salariesPaid, currency))}</div></div>
    <div class="box"><div class="lbl">الإيجارات والمصاريف المدفوعة</div><div class="val">${escapeHtml(formatMoney(summary.rentsPaid, currency))}</div></div>
    <div class="box"><div class="lbl">إجمالي الخسائر</div><div class="val">${escapeHtml(formatMoney(summary.totalLosses, currency))}</div></div>
    <div class="box"><div class="lbl">الكاش المفترض في الدرج</div><div class="val">${escapeHtml(formatMoney(summary.expectedDrawerCash, currency))}</div></div>
  </div>

  ${
    salesFiltered.length > 0
      ? `<h2>تفاصيل المبيعات (${salesFiltered.length})</h2>
  <table>
    <thead><tr><th>التاريخ</th><th>طريقة التحصيل</th><th>المبلغ</th><th>ملاحظة</th></tr></thead>
    <tbody>
      ${salesFiltered
        .map(
          (s) =>
            `<tr><td>${escapeHtml(s.date)}</td><td>${escapeHtml(CHANNEL_LABELS[s.channel])}</td><td>${escapeHtml(formatMoney(s.amount, currency))}</td><td>${escapeHtml(s.note || '-')}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>`
      : ''
  }

  ${
    purchasesFiltered.length > 0
      ? `<h2>تفاصيل المشتريات (${purchasesFiltered.length})</h2>
  <table>
    <thead><tr><th>التاريخ</th><th>البيان / المورد</th><th>طريقة الدفع</th><th>المبلغ</th><th>ملاحظة</th></tr></thead>
    <tbody>
      ${purchasesFiltered
        .map(
          (p) =>
            `<tr><td>${escapeHtml(p.date)}</td><td>${escapeHtml(p.description)}</td><td>${escapeHtml(PAYMENT_METHOD_LABELS[p.payment_method])}</td><td>${escapeHtml(formatMoney(p.amount, currency))}</td><td>${escapeHtml(p.note || '-')}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>`
      : ''
  }

  ${
    rentsFiltered.length > 0
      ? `<h2>الإيجارات والمصاريف الثابتة (${rentsFiltered.length})</h2>
  <table>
    <thead><tr><th>التاريخ</th><th>التصنيف</th><th>الحالة</th><th>المبلغ</th><th>ملاحظة</th></tr></thead>
    <tbody>
      ${rentsFiltered
        .map(
          (r) =>
            `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.category)}</td><td>${r.status === 'paid' ? 'مدفوع' : 'مستحق'}</td><td>${escapeHtml(formatMoney(r.amount, currency))}</td><td>${escapeHtml(r.note || '-')}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>`
      : ''
  }

  ${
    lossesFiltered.length > 0
      ? `<h2>الخسائر والهالك (${lossesFiltered.length})</h2>
  <table>
    <thead><tr><th>التاريخ</th><th>النوع</th><th>القيمة</th><th>السبب</th></tr></thead>
    <tbody>
      ${lossesFiltered
        .map(
          (l) =>
            `<tr><td>${escapeHtml(l.date)}</td><td>${escapeHtml(LOSS_TYPE_LABELS[l.loss_type])}</td><td>${escapeHtml(formatMoney(l.amount, currency))}</td><td>${escapeHtml(l.reason || '-')}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>`
      : ''
  }

  <div class="footer">
    <span>منظومة ${escapeHtml(restaurantName)} للحسابات والتقفيل المالي</span>
    <span>تم التوليد آلياً</span>
  </div>
</body>
</html>`;

  if (Capacitor.isNativePlatform()) {
    await saveOrShareTextFile(
      `تقرير_كازا_بلانكا_${startDate}_${endDate}.html`,
      html,
      'text/html;charset=utf-8',
      `التقرير المالي - ${restaurantName}`
    );
    return;
  }

  // On Desktop & iPhone Safari, print cleanly via hidden iframe (no popup blocker issues!)
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 2000);
    }, 350);
  }
}

export async function exportJsonBackup(dataset: FullDataset): Promise<void> {
  const payload = {
    app: 'casablanca-accounts',
    exported_at: new Date().toISOString(),
    data: dataset,
  };
  const dateStr = new Date().toISOString().slice(0, 10);
  await saveOrShareTextFile(
    `نسخة_احتياطية_كازا_بلانكا_${dateStr}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8',
    'نسخة احتياطية - كازا بلانكا'
  );
}
