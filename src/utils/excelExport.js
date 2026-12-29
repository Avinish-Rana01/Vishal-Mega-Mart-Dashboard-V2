/**
 * Shared frontend Excel exporter matching the C# server's MiniExcel formatting
 * (`Features/Dashboard/Export/UniversalExportService.cs`):
 *  - Calibri 11pt font
 *  - Header fill #4472C4 with white text & thin black borders
 *  - Thin black borders & center alignment (horizontal + vertical) on all cells
 *  - Frozen header row (ySplit: 1)
 *  - Same smart column-width rules as the backend (plus header length floor)
 *  - Numeric preservation and trailing midnight time trimming (yyyy-MM-dd)
 *
 * Dynamically imports `exceljs` so it adds 0 KB to the initial page bundle.
 */

const THIN_BLACK_BORDER = {
  top: { style: 'thin', color: { argb: 'FF000000' } },
  left: { style: 'thin', color: { argb: 'FF000000' } },
  bottom: { style: 'thin', color: { argb: 'FF000000' } },
  right: { style: 'thin', color: { argb: 'FF000000' } },
};

const HEADER_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF4472C4' },
};

const HEADER_FONT = {
  name: 'Calibri',
  size: 11,
  color: { argb: 'FFFFFFFF' },
};

const DATA_FONT = {
  name: 'Calibri',
  size: 11,
  color: { argb: 'FF000000' },
};

const CENTER_ALIGNMENT = {
  horizontal: 'center',
  vertical: 'center',
};

function sanitizeSheetName(rawName) {
  const cleaned = String(rawName || 'Sheet1')
    .replace(/[\\/*?:[\]]/g, '_')
    .trim();
  const base = cleaned || 'Sheet1';
  return base.length > 28 ? base.slice(0, 28) : base;
}

function getColumnWidth(colName) {
  const label = String(colName || '');
  const upper = label.toUpperCase();
  let width = 16;

  if (upper.includes('DATE')) width = 16;
  else if (
    upper.includes('DESC') ||
    upper.includes('NAME') ||
    upper.includes('REASON') ||
    upper.includes('REMARK')
  ) {
    width = 32;
  } else if (
    upper.includes('ARTICLE') ||
    upper.includes('TID') ||
    upper.includes('EPC') ||
    upper.includes('BARCODE') ||
    upper.includes('HU_NO')
  ) {
    width = 24;
  } else if (
    upper.includes('CODE') ||
    upper.includes('STATUS') ||
    upper.includes('LOCATION')
  ) {
    width = 18;
  } else if (
    upper.includes('QTY') ||
    upper.includes('STOCK') ||
    upper.includes('COUNT') ||
    upper.includes('DIFF') ||
    upper.includes('SALE')
  ) {
    width = 14;
  } else {
    width = Math.max(label.length + 4, 16);
  }

  return Math.max(width, label.length + 3) + 0.71;
}

function formatCellValue(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'boolean') return val;
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return null;
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    const isMidnight =
      val.getHours() === 0 && val.getMinutes() === 0 && val.getSeconds() === 0;
    if (isMidnight) return `${y}-${m}-${d}`;
    const hh = String(val.getHours()).padStart(2, '0');
    const mm = String(val.getMinutes()).padStart(2, '0');
    const ss = String(val.getSeconds()).padStart(2, '0');
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
  }

  let str = String(val);
  if (str.endsWith(' 00:00:00') || str.endsWith('T00:00:00')) {
    str = str.slice(0, -9);
  }
  return str;
}

function triggerDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates and downloads a formatted `.xlsx` workbook matching server exports.
 *
 * @param {Object} options
 * @param {Array<Object>} options.rows - Array of row objects keyed by header label.
 * @param {Array<string>} [options.headers] - Explicit column order (defaults to keys of first row).
 * @param {string} [options.fileName='Report.xlsx'] - Output filename.
 * @param {string} [options.sheetName='Sheet1'] - Worksheet tab name (max 28 chars).
 * @param {Object<string, number>} [options.columnWidths] - Optional per-header width overrides.
 */
export async function exportFormattedExcel({
  rows = [],
  headers = null,
  fileName = 'Report.xlsx',
  sheetName = 'Sheet1',
  columnWidths = null,
}) {
  if (!Array.isArray(rows) || rows.length === 0) return false;

  const columnHeaders =
    Array.isArray(headers) && headers.length > 0
      ? headers
      : Object.keys(rows[0]);

  const ExcelJSModule = await import('exceljs');
  const ExcelJS = ExcelJSModule.default || ExcelJSModule;

  const workbook = new ExcelJS.Workbook();
  const safeSheet = sanitizeSheetName(sheetName);
  const worksheet = workbook.addWorksheet(safeSheet, {
    views: [{ state: 'frozen', ySplit: 1, activeCell: 'A2' }],
  });

  worksheet.columns = columnHeaders.map((header) => {
    const key = String(header);
    const override = columnWidths && Number.isFinite(columnWidths[key]) ? columnWidths[key] : null;
    return {
      header: key,
      key,
      width: override ?? getColumnWidth(key),
    };
  });

  // Style header row (matches MiniExcel #4472C4 blue fill, white Calibri 11, thin black border)
  const headerRow = worksheet.getRow(1);
  columnHeaders.forEach((_, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.font = HEADER_FONT;
    cell.fill = HEADER_FILL;
    cell.border = THIN_BLACK_BORDER;
    cell.alignment = CENTER_ALIGNMENT;
  });

  // Add & style data rows (matches MiniExcel center-aligned Calibri 11, thin black border)
  rows.forEach((rawRow) => {
    const values = columnHeaders.map((header) => formatCellValue(rawRow[header]));
    const dataRow = worksheet.addRow(values);
    columnHeaders.forEach((_, idx) => {
      const cell = dataRow.getCell(idx + 1);
      cell.font = DATA_FONT;
      cell.border = THIN_BLACK_BORDER;
      cell.alignment = CENTER_ALIGNMENT;
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const finalName = fileName.toLowerCase().endsWith('.xlsx')
    ? fileName
    : `${fileName.replace(/\.csv$/i, '')}.xlsx`;

  triggerDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    finalName
  );
  return true;
}
