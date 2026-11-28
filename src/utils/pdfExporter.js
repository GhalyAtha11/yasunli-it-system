import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateID, getTodayDateString, NAMA_BULAN } from './dateHelper';

export function buildPeriodLabel(filter) {
  if (!filter) return 'Semua Periode';
  if (filter.mode === 'month') {
    const bulanNama = NAMA_BULAN[(Number(filter.month) || 1) - 1] || '';
    return `Bulan ${bulanNama} ${filter.year}`;
  }
  if (filter.mode === 'year') {
    return `Tahun ${filter.year}`;
  }
  if (filter.mode === 'custom') {
    const start = filter.startDate ? formatDateID(filter.startDate, false) : '-';
    const end = filter.endDate ? formatDateID(filter.endDate, false) : '-';
    return `${start} s/d ${end}`;
  }
  return 'Semua Periode';
}

/**
 * Export laporan Aktivitas IT ke PDF format profesional perusahaan
 */
export function exportActivityReportPDF({
  activities = [],
  filter,
  userEmail = '',
  fileName = 'Laporan-Aktivitas-IT-Yasunli',
}) {
  if (!Array.isArray(activities) || activities.length === 0) {
    return false;
  }

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const periodText = buildPeriodLabel(filter);
  const printDate = formatDateID(getTodayDateString(), false);

  // Header Banner Perusahaan
  doc.setFillColor(15, 23, 42); // Slate 900
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setFillColor(37, 99, 235); // Blue 600 accent bar
  doc.rect(0, 26, pageWidth, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('PT YASUNLI ABADI UTAMA PLASTIK', 14, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text('IT Support System Activity • Penempatan: Plant 3 (Kawasan Industri Bekasi)', 14, 17);
  doc.text(`Dicetak pada: ${printDate}`, pageWidth - 14, 11, { align: 'right' });
  if (userEmail) {
    doc.text(`Petugas: ${userEmail}`, pageWidth - 14, 17, { align: 'right' });
  }

  // Judul & Metadata Laporan
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('LAPORAN AKTIVITAS HARIAN IT SUPPORT', 14, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Periode: ${periodText}`, 14, 42);
  doc.text(`Total Aktivitas: ${activities.length} catatan`, pageWidth - 14, 42, {
    align: 'right',
  });

  // Tabel Data Aktivitas
  const tableBody = activities.map((item, idx) => [
    String(idx + 1),
    `${formatDateID(item.tanggal)}\n(${item.hari || '-'})`,
    item.plant || '-',
    item.departemen || '-',
    item.kategori || '-',
    item.pelapor || '-',
    item.deskripsi || '-',
    item.tindakan || '-',
  ]);

  autoTable(doc, {
    startY: 46,
    head: [
      [
        'No',
        'Tanggal',
        'Plant',
        'Departemen',
        'Kategori',
        'Pelapor',
        'Deskripsi Masalah',
        'Tindakan',
      ],
    ],
    body: tableBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.15,
      valign: 'top',
    },
    headStyles: {
      fillColor: [30, 64, 175], // Blue 800
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252], // Slate 50
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 25 },
      2: { cellWidth: 18 },
      3: { cellWidth: 27 },
      4: { cellWidth: 28 },
      5: { cellWidth: 34 },
      6: { cellWidth: 67 },
      7: { cellWidth: 68 },
    },
    margin: { left: 14, right: 14, bottom: 26 },
    didDrawPage: (data) => {
      const pageCount = doc.internal.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Dokumen internal IT Support — PT Yasunli Abadi Utama Plastik`,
        14,
        doc.internal.pageSize.getHeight() - 8
      );
      doc.text(
        `Halaman ${data.pageNumber} dari ${pageCount}`,
        pageWidth - 14,
        doc.internal.pageSize.getHeight() - 8,
        { align: 'right' }
      );
    },
  });

  // Blok Pengesahan / Tanda Tangan di akhir laporan
  const finalY = doc.lastAutoTable?.finalY || 120;
  const pageHeight = doc.internal.pageSize.getHeight();
  const signY = finalY + 10 > pageHeight - 32 ? pageHeight - 32 : finalY + 10;

  if (finalY + 26 <= pageHeight - 12) {
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Dibuat Oleh (IT Support),', pageWidth - 70, signY, { align: 'center' });
    doc.text('( _________________________ )', pageWidth - 70, signY + 16, {
      align: 'center',
    });
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Ghaly • IT Support Plant 3', pageWidth - 70, signY + 20, {
      align: 'center',
    });
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9-_]/g, '_');
  doc.save(`${safeName}.pdf`);
  return true;
}