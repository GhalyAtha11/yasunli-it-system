import React from 'react';
import { Calendar } from 'lucide-react';
import { NAMA_BULAN, getTodayDateString } from '../utils/dateHelper';

export function filterItemsByDateMode(items, filterState, dateField = 'tanggal') {
  const { mode, month, year, startDate, endDate } = filterState;

  return items.filter((item) => {
    const rawDate = item[dateField];
    if (!rawDate) return false;

    if (mode === 'month') {
      const [y, m] = rawDate.split('-').map(Number);
      return y === Number(year) && m === Number(month);
    }

    if (mode === 'year') {
      const [y] = rawDate.split('-').map(Number);
      return y === Number(year);
    }

    if (mode === 'custom') {
      if (startDate && rawDate < startDate) return false;
      if (endDate && rawDate > endDate) return false;
      return true;
    }

    return true;
  });
}

export function createInitialFilterState() {
  const today = getTodayDateString();
  const [y, m] = today.split('-').map(Number);
  const firstDayOfMonth = `${y}-${String(m).padStart(2, '0')}-01`;

  return {
    mode: 'month',
    month: m,
    year: y,
    startDate: firstDayOfMonth,
    endDate: today,
  };
}

export default function DateFilterBar({ filter, onChange }) {
  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 6 }, (_, idx) => currentYear - 2 + idx);

  const handleModeChange = (mode) => {
    onChange({ ...filter, mode });
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 px-1">
        <Calendar className="w-4 h-4 text-blue-600" />
        <span>Filter:</span>
      </div>

      <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 text-xs">
        <button
          type="button"
          onClick={() => handleModeChange('month')}
          className={`px-2.5 py-1.5 rounded-md font-medium transition ${
            filter.mode === 'month'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Bulan
        </button>
        <button
          type="button"
          onClick={() => handleModeChange('year')}
          className={`px-2.5 py-1.5 rounded-md font-medium transition ${
            filter.mode === 'year'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Tahun
        </button>
        <button
          type="button"
          onClick={() => handleModeChange('custom')}
          className={`px-2.5 py-1.5 rounded-md font-medium transition ${
            filter.mode === 'custom'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Custom
        </button>
      </div>

      {filter.mode === 'month' && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filter.month}
            onChange={(e) => onChange({ ...filter, month: Number(e.target.value) })}
            className="text-xs bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {NAMA_BULAN.map((nama, idx) => (
              <option key={nama} value={idx + 1}>
                {nama}
              </option>
            ))}
          </select>

          <select
            value={filter.year}
            onChange={(e) => onChange({ ...filter, year: Number(e.target.value) })}
            className="text-xs bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      )}

      {filter.mode === 'year' && (
        <select
          value={filter.year}
          onChange={(e) => onChange({ ...filter, year: Number(e.target.value) })}
          className="text-xs bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {yearOptions.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>
      )}

      {filter.mode === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            value={filter.startDate}
            onChange={(e) => onChange({ ...filter, startDate: e.target.value })}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <span className="text-slate-400">s/d</span>
          <input
            type="date"
            value={filter.endDate}
            onChange={(e) => onChange({ ...filter, endDate: e.target.value })}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      )}
    </div>
  );
}