const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

async function generateTasksExcelBuffer(tasks, metaTitle = 'Daily Task Report') {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Task Report');

  ws.mergeCells('A1:K1');
  ws.getCell('A1').value = `TaskFlow Manufacturing — ${metaTitle}`;
  ws.getCell('A1').font = { size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
  ws.getRow(1).height = 28;

  const headers = [
    'Task ID', 'Title', 'Department', 'Assigned Employee', 'Supervisor',
    'Priority', 'Status', 'Start Date', 'Due Date', 'Completion Date', 'Overdue'
  ];
  ws.addRow(headers);
  const hdrRow = ws.getRow(2);
  hdrRow.font = { bold: true, color: { argb: 'FF0F172A' } };
  hdrRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };

  for (const t of tasks) {
    ws.addRow([
      t.task_code,
      t.title,
      t.department_name || '',
      t.assigned_name || '',
      t.supervisor_name || '',
      t.priority,
      t.status,
      t.start_date ? new Date(t.start_date).toISOString().slice(0, 10) : '',
      t.due_date ? new Date(t.due_date).toLocaleString() : '',
      t.completion_date ? new Date(t.completion_date).toLocaleString() : '',
      t.is_overdue ? 'YES' : 'NO'
    ]);
  }

  ws.columns.forEach((col, i) => {
    col.width = i === 1 ? 34 : 18;
  });

  return wb.xlsx.writeBuffer();
}

function streamTasksPdf(res, tasks, metaTitle = 'Daily Task Report') {
  const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="TaskFlow_Report.pdf"');
  doc.pipe(res);

  doc.fontSize(16).fillColor('#1E3A5F').text(`TaskFlow Manufacturing — ${metaTitle}`);
  doc.fontSize(9).fillColor('#475569').text(`Generated: ${new Date().toLocaleString()} | Total Tasks: ${tasks.length}`);
  doc.moveDown(0.8);

  const cols = [
    { label: 'Task ID', x: 36, w: 80 },
    { label: 'Title', x: 118, w: 205 },
    { label: 'Dept', x: 326, w: 85 },
    { label: 'Employee', x: 414, w: 105 },
    { label: 'Priority', x: 522, w: 58 },
    { label: 'Status', x: 582, w: 115 },
    { label: 'Due Date', x: 700, w: 105 }
  ];

  const drawHeader = () => {
    const y = doc.y;
    doc.rect(36, y, 770, 18).fill('#1E3A5F');
    doc.fillColor('#FFFFFF').fontSize(8.5);
    cols.forEach((c) => doc.text(c.label, c.x + 3, y + 5, { width: c.w - 4, ellipsis: true }));
    doc.y = y + 22;
  };

  drawHeader();

  tasks.forEach((t, idx) => {
    if (doc.y > 530) {
      doc.addPage();
      drawHeader();
    }
    const y = doc.y;
    if (idx % 2 === 1) doc.rect(36, y - 2, 770, 18).fill('#F8FAFC');
    doc.fillColor('#0F172A').fontSize(8);
    doc.text(t.task_code, cols[0].x + 3, y, { width: cols[0].w - 4 });
    doc.text(t.title, cols[1].x + 3, y, { width: cols[1].w - 4, ellipsis: true });
    doc.text(t.department_name || '-', cols[2].x + 3, y, { width: cols[2].w - 4, ellipsis: true });
    doc.text(t.assigned_name || '-', cols[3].x + 3, y, { width: cols[3].w - 4, ellipsis: true });
    doc.text(t.priority, cols[4].x + 3, y, { width: cols[4].w - 4 });
    doc.text(t.status, cols[5].x + 3, y, { width: cols[5].w - 4, ellipsis: true });
    doc.text(t.due_date ? new Date(t.due_date).toISOString().slice(0, 10) : '-', cols[6].x + 3, y, { width: cols[6].w - 4 });
    doc.y = y + 18;
  });

  doc.end();
}

module.exports = { generateTasksExcelBuffer, streamTasksPdf };
