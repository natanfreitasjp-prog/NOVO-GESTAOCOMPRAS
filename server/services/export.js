import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { IS_DEMO } from '../config.js';

export const fmt = (v, type) => {
  if (v === null || v === undefined || v === '') return '';
  if (type === 'date') return String(v).slice(0, 10).split('-').reverse().join('/');
  if (type === 'money') return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  return String(v);
};

// Envia um relatório tabular { title, subtitle, columns, rows } como Excel ou PDF
export async function sendTable(res, rep, format, fname, userName) {
  if (format === 'xlsx') {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Central de Compras';
    const ws = wb.addWorksheet(rep.title.slice(0, 30));
    ws.addRow([rep.title + (IS_DEMO ? ' — AMBIENTE DE DEMONSTRAÇÃO' : '')]).font = { bold: true, size: 14 };
    ws.addRow([rep.subtitle]);
    ws.addRow([]);
    const header = ws.addRow(rep.columns.map((c) => c.label));
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } }; });
    for (const row of rep.rows) {
      ws.addRow(rep.columns.map((c) => {
        const v = row[c.key];
        if (v === null || v === undefined) return '';
        if (c.type === 'number' || c.type === 'money') return Number(v);
        if (c.type === 'date') return fmt(v, 'date');
        return v;
      }));
    }
    rep.columns.forEach((c, i) => {
      ws.getColumn(i + 1).width = Math.min(45, Math.max(12, c.label.length + 2));
      if (c.type === 'money') ws.getColumn(i + 1).numFmt = '"R$" #,##0.00';
    });
    ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: rep.columns.length } };
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fname}.xlsx"`);
    await wb.xlsx.write(res);
    return res.end();
  }
  if (format === 'pdf') {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 30 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fname}.pdf"`);
    doc.pipe(res);
    doc.fontSize(16).fillColor('#111827').text(rep.title);
    doc.fontSize(9).fillColor('#6b7280').text(`${rep.subtitle} · Gerado em ${new Date().toLocaleString('pt-BR')} por ${userName}`);
    if (IS_DEMO) doc.fillColor('#b45309').text('AMBIENTE DE DEMONSTRAÇÃO — dados fictícios');
    doc.moveDown(0.8);
    const width = doc.page.width - 60;
    const colW = width / rep.columns.length;
    const drawHeader = () => {
      const y = doc.y;
      doc.rect(30, y - 2, width, 22).fill('#4f46e5');
      doc.fillColor('#ffffff').fontSize(7.5);
      rep.columns.forEach((c, i) => doc.text(c.label, 32 + i * colW, y + 1, { width: colW - 4, height: 18, ellipsis: true }));
      doc.y = y + 24;
    };
    drawHeader();
    rep.rows.forEach((row, idx) => {
      if (doc.y > doc.page.height - 50) { doc.addPage(); drawHeader(); }
      const y = doc.y;
      if (idx % 2) doc.rect(30, y - 2, width, 20).fill('#f3f4f6');
      doc.fillColor('#111827').fontSize(7.5);
      rep.columns.forEach((c, i) => doc.text(fmt(row[c.key], c.type), 32 + i * colW, y + 1, { width: colW - 4, height: 18, ellipsis: true }));
      doc.y = y + 20;
    });
    if (!rep.rows.length) doc.fillColor('#6b7280').fontSize(10).text('Nenhum registro encontrado para os filtros informados.', 30);
    doc.end();
    return;
  }
  throw Object.assign(new Error('Formato inválido'), { status: 400 });
}

// Ficha em PDF de um registro (campos + histórico de acompanhamentos)
export function sendRecordPdf(res, { title, subtitle, fields, events = [], dateChanges = [] }, fname, userName) {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${fname}.pdf"`);
  doc.pipe(res);
  doc.fontSize(16).fillColor('#111827').text(title);
  doc.fontSize(9).fillColor('#6b7280').text(`${subtitle} · Gerado em ${new Date().toLocaleString('pt-BR')} por ${userName}`);
  if (IS_DEMO) doc.fillColor('#b45309').text('AMBIENTE DE DEMONSTRAÇÃO — dados fictícios');
  doc.moveDown();
  const W = doc.page.width - 80;
  for (const f of fields) {
    if (doc.y > doc.page.height - 70) doc.addPage();
    const y = doc.y;
    doc.fontSize(8).fillColor('#6b7280').text(f.label, 40, y, { width: 170 });
    doc.fontSize(10).fillColor('#111827').text(f.value || '—', 215, y, { width: W - 175 });
    doc.y = Math.max(doc.y, y + 14) + 4;
    doc.moveTo(40, doc.y - 2).lineTo(40 + W, doc.y - 2).strokeColor('#e5e7eb').lineWidth(0.5).stroke();
  }
  const section = (t) => { doc.moveDown(); if (doc.y > doc.page.height - 90) doc.addPage(); doc.fontSize(12).fillColor('#4f46e5').text(t, 40); doc.moveDown(0.3); };
  if (events.length) {
    section('Acompanhamentos');
    for (const e of events) {
      if (doc.y > doc.page.height - 60) doc.addPage();
      doc.fontSize(8).fillColor('#6b7280').text(`${fmt(e.event_date, 'date')} · ${e.label} · ${e.user_name || ''}${e.new_forecast ? ` · nova previsão ${fmt(e.new_forecast, 'date')}` : ''}`, 40);
      doc.fontSize(10).fillColor('#111827').text(e.info || '', 40, doc.y, { width: W });
      doc.moveDown(0.4);
    }
  }
  if (dateChanges.length) {
    section('Histórico de prazos e previsões');
    for (const d of dateChanges) {
      if (doc.y > doc.page.height - 50) doc.addPage();
      doc.fontSize(9).fillColor('#111827').text(`${fmt(d.created_at, 'date')} · ${d.label}: de ${fmt(d.old_value, 'date') || '—'} para ${fmt(d.new_value, 'date')} · ${d.reason || ''} (${d.user_name || ''})`, 40, doc.y, { width: W });
    }
  }
  doc.end();
}
