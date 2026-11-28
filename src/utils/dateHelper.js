const NAMA_HARI = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/**
 * Mengembalikan tanggal lokal hari ini dalam format YYYY-MM-DD
 */
export function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Mengubah string tanggal (YYYY-MM-DD) menjadi nama hari Indonesia
 */
export function getDayNameID(dateString) {
  if (!dateString) return '';
  const [year, month, day] = dateString.split('-').map(Number);
  const dateObj = new Date(year, month - 1, day);
  if (Number.isNaN(dateObj.getTime())) return '';
  return NAMA_HARI[dateObj.getDay()];
}

/**
 * Memformat tanggal YYYY-MM-DD menjadi "27 Nov 2026" atau "27 November 2026"
 */
export function formatDateID(dateString, shortMonth = true) {
  if (!dateString) return '-';
  const [year, month, day] = dateString.split('-').map(Number);
  const dateObj = new Date(year, month - 1, day);
  if (Number.isNaN(dateObj.getTime())) return dateString;

  const monthLabel = shortMonth
    ? NAMA_BULAN[dateObj.getMonth()].slice(0, 3)
    : NAMA_BULAN[dateObj.getMonth()];

  return `${String(day).padStart(2, '0')} ${monthLabel} ${year}`;
}

/**
 * Menentukan periode lembur berdasarkan tanggal (YYYY-MM-DD):
 * - Tanggal 1 - 15  -> 'P1_1_15' (cair tanggal 20)
 * - Tanggal 16 - end -> 'P2_16_END' (cair tanggal 5 bulan berikutnya)
 */
export function getOvertimePeriod(dateString) {
  if (!dateString) return 'P1_1_15';
  const day = Number(dateString.split('-')[2]);
  return day <= 15 ? 'P1_1_15' : 'P2_16_END';
}

export { NAMA_HARI, NAMA_BULAN };