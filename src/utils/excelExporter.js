import * as XLSX from 'xlsx';

/**
 * Mengekspor data ke file Excel (.xlsx) dengan lebar kolom rapi
 * @param {Array<Object>} rows - Baris data yang sudah diformat
 * @param {string} fileName - Nama file tanpa ekstensi (misal: 'rekap-aktivitas-it')
 * @param {string} sheetName - Nama sheet di dalam Excel
 */
export function exportToExcel(rows, fileName = 'export-data', sheetName = 'Data') {
  if (!Array.isArray(rows) || rows.length === 0) {
    return false;
  }

  const worksheet = XLSX.utils.json_to_sheet(rows);

  // Hitung lebar kolom otomatis berdasarkan panjang teks header & isi
  const headers = Object.keys(rows[0]);
  worksheet['!cols'] = headers.map((header) => {
    const maxContentLength = rows.reduce((maxLen, row) => {
      const val = row[header] == null ? '' : String(row[header]);
      return Math.max(maxLen, val.length);
    }, header.length);

    return { wch: Math.min(Math.max(maxContentLength + 4, 12), 55) };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  const safeName = fileName.replace(/[^a-zA-Z0-9-_]/g, '_');
  XLSX.writeFile(workbook, `${safeName}.xlsx`);
  return true;
}