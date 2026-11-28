export function formatRupiah(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Menentukan periode gajian di PT Yasunli:
 * - Tanggal 1 - 15 -> Periode 1 (dibayar tanggal 20)
 * - Tanggal 16 - akhir bulan -> Periode 2 (dibayar tanggal 5)
 */
export function getPayPeriodInfo(dateStr) {
  if (!dateStr) {
    return { code: 'p1', label: 'Periode 1 (Tgl 1–15 • Cair Tgl 20)' };
  }
  const parts = String(dateStr).split('-');
  const day = Number(parts[2]) || 1;

  if (day <= 15) {
    return {
      code: 'p1',
      label: 'Periode 1 (Tgl 1–15 • Cair Tgl 20)',
    };
  }
  return {
    code: 'p2',
    label: 'Periode 2 (Tgl 16–Akhir • Cair Tgl 5)',
  };
}

/**
 * Menghitung bobot jam lembur & nominal rupiah berdasarkan pembagi 173 (Kepmenaker):
 * - Hari libur / tanggal merah / Minggu:
 *   jam ke-1 x 2, jam ke-2..8 x 2, jam ke-9 x 3, jam ke-10+ x 4
 * - Hari kerja biasa (Senin - Sabtu non-libur):
 *   jam ke-1 x 1.5, jam ke-2+ x 2
 */
export function calculateOvertimeWeight(hours, isHolidayOrSunday = false) {
  const h = Math.max(0, Number(hours) || 0);
  if (h === 0) return 0;

  let weight = 0;

  if (isHolidayOrSunday) {
    for (let i = 1; i <= Math.floor(h); i += 1) {
      if (i <= 8) weight += 2;
      else if (i === 9) weight += 3;
      else weight += 4;
    }
    const remainder = h - Math.floor(h);
    if (remainder > 0) {
      const nextHour = Math.floor(h) + 1;
      const mult = nextHour <= 8 ? 2 : nextHour === 9 ? 3 : 4;
      weight += remainder * mult;
    }
    return Number(weight.toFixed(2));
  }

  // Hari kerja biasa
  const firstHour = Math.min(1, h);
  weight += firstHour * 1.5;

  if (h > 1) {
    weight += (h - 1) * 2;
  }

  return Number(weight.toFixed(2));
}

export function calculateOvertimeEntry(entry, gajiPokok = 0) {
  const gp = Math.max(0, Number(gajiPokok) || 0);
  const upahPerJam = gp > 0 ? gp / 173 : 0;
  const jamLemburAsli =
    entry?.kehadiran === 'Masuk' ? Math.max(0, Number(entry?.lembur_jam) || 0) : 0;

  const isSunday = (entry?.hari || '').toLowerCase() === 'minggu';
  const isHolidayOrSunday = Boolean(entry?.tanggal_merah) || isSunday;

  const jamBobot = calculateOvertimeWeight(jamLemburAsli, isHolidayOrSunday);
  const upahLembur = Math.round(upahPerJam * jamBobot);

  let tipeHariLabel = 'Hari Kerja Biasa';
  if (entry?.tanggal_merah && isSunday) {
    tipeHariLabel = 'Minggu & Tanggal Merah';
  } else if (entry?.tanggal_merah) {
    tipeHariLabel = 'Tanggal Merah / Libur';
  } else if (isSunday) {
    tipeHariLabel = 'Hari Minggu';
  }

  return {
    jamLemburAsli,
    jamBobot,
    upahPerJam: Math.round(upahPerJam),
    upahLembur,
    tipeHariLabel,
  };
}