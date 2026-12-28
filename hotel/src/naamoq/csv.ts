/**
 * Sanitizes a cell value to prevent CSV Formula Injection (CWE-1236).
 * Prepend a single quote (') if the string starts with =, +, -, @, tab, or CR.
 */
export function sanitizeCSVValue(val: unknown): string {
  if (val === undefined || val === null) return '';
  let str = String(val);
  if (/^[=+-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function downloadTableCSV(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | undefined | null)[][],
) {
  if (!rows.length) return;
  const csvLines = [headers.map((h) => sanitizeCSVValue(h)).join(',')];
  for (const row of rows) {
    csvLines.push(row.map((cell) => sanitizeCSVValue(cell)).join(','));
  }
  const blob = new Blob(['\ufeff'+csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('hidden', '');
  a.setAttribute('href', url);
  a.setAttribute('download', filename);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}


