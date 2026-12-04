import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  HardHat,
  Search,
} from 'lucide-react';
import { KARAWANG_KECAMATAN } from '../data/karawangData';
import type { ProjectStatus, RoadProject2026 } from '../types';
import { formatDateId, formatRupiahCompact, formatRupiahFull } from '../utils/formatters';

interface ProjectsTableSectionProps {
  projects: RoadProject2026[];
  loading: boolean;
  onSelectProject: (project: RoadProject2026) => void;
}

const STATUS_TABS: ('Semua' | ProjectStatus)[] = [
  'Semua',
  'Sedang Berjalan',
  'Dianggarkan 2026',
  'Proses Lelang',
  'Selesai',
];

function StatusIndicator({ status }: { status: ProjectStatus }) {
  if (status === 'Selesai') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Selesai
      </span>
    );
  }
  if (status === 'Sedang Berjalan') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 whitespace-nowrap">
        <HardHat className="w-3.5 h-3.5 shrink-0" />
        Sedang Berjalan
      </span>
    );
  }
  if (status === 'Proses Lelang') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        Proses Lelang
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap">
      <Calendar className="w-3.5 h-3.5 shrink-0" />
      Dianggarkan 2026
    </span>
  );
}

export const ProjectsTableSection: React.FC<ProjectsTableSectionProps> = ({
  projects,
  loading,
  onSelectProject,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | ProjectStatus>('Semua');
  const [kecamatanFilter, setKecamatanFilter] = useState('Semua');
  const [sortField, setSortField] = useState<'budget' | 'progress' | 'target'>('budget');
  const [sortAsc, setSortAsc] = useState(false);

  const summary = useMemo(() => {
    const totalBudget = projects.reduce((acc, p) => acc + p.budgetAmount, 0);
    const totalDisbursed = projects.reduce((acc, p) => acc + p.disbursedAmount, 0);
    const totalKm = projects.reduce((acc, p) => acc + p.lengthMeters, 0) / 1000;
    const activeCount = projects.filter((p) => p.status === 'Sedang Berjalan').length;
    const budgetedCount = projects.filter(
      (p) => p.status === 'Dianggarkan 2026' || p.status === 'Proses Lelang'
    ).length;
    return { totalBudget, totalDisbursed, totalKm, activeCount, budgetedCount };
  }, [projects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (statusFilter !== 'Semua' && p.status !== statusFilter) return false;
        if (kecamatanFilter !== 'Semua' && p.kecamatan !== kecamatanFilter) return false;
        if (!q) return true;
        return (
          p.projectName.toLowerCase().includes(q) ||
          p.roadSegment.toLowerCase().includes(q) ||
          p.vendorName.toLowerCase().includes(q) ||
          p.contractNumber.toLowerCase().includes(q) ||
          p.kecamatan.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'budget') cmp = a.budgetAmount - b.budgetAmount;
        else if (sortField === 'progress') cmp = a.physicalProgress - b.physicalProgress;
        else cmp = new Date(a.targetEndDate).getTime() - new Date(b.targetEndDate).getTime();
        return sortAsc ? cmp : -cmp;
      });
  }, [projects, search, statusFilter, kecamatanFilter, sortField, sortAsc]);

  const handleExportCsv = () => {
    const headers = [
      'ID Proyek',
      'No Kontrak',
      'Nama Proyek',
      'Ruas Jalan',
      'Kecamatan',
      'Jenis Pekerjaan',
      'Sumber Anggaran',
      'Nilai Anggaran (Rp)',
      'Realisasi (Rp)',
      'Vendor Pelaksana',
      'Panjang (m)',
      'Mulai',
      'Target Selesai',
      'Progres Fisik (%)',
      'Status',
    ];
    const rows = filtered.map((p) => [
      p.id,
      p.contractNumber,
      p.projectName,
      p.roadSegment,
      p.kecamatan,
      p.workCategory,
      p.budgetSource,
      String(p.budgetAmount),
      String(p.disbursedAmount),
      p.vendorName,
      String(p.lengthMeters),
      p.startDate,
      p.targetEndDate,
      String(p.physicalProgress),
      p.status,
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'proyek-jalan-karawang-2026.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const toggleSort = (field: 'budget' | 'progress' | 'target') => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  return (
    <section id="proyek-2026" className="py-12 md:py-16 border-t border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-medium text-teal-700 mb-1.5">
              Transparansi Infrastruktur Daerah · Tahun Anggaran 2026
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              Daftar Proyek Jalan Kabupaten Karawang 2026
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
              Data lengkap paket pekerjaan betonisasi, pengaspalan hotmix, jembatan, dan rehabilitasi jalan yang sedang berjalan maupun telah dianggarkan pada tahun 2026.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <Download className="w-4 h-4 text-slate-600" />
            Unduh Data CSV ({filtered.length})
          </button>
        </div>

        {/* Budget & Volume Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-slate-50/60 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 mb-8">
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500">Total Pagu Proyek 2026</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {formatRupiahCompact(summary.totalBudget)}
            </p>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
              {formatRupiahFull(summary.totalBudget)}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500">Realisasi Serapan Anggaran</p>
            <p className="text-xl sm:text-2xl font-bold text-teal-700 font-mono tabular-nums mt-1">
              {formatRupiahCompact(summary.totalDisbursed)}
            </p>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
              {summary.totalBudget > 0
                ? `${Math.round((summary.totalDisbursed / summary.totalBudget) * 100)}% dari total pagu`
                : '0%'}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500">Total Panjang Penanganan</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {summary.totalKm.toFixed(2)} km
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Tersebar di {new Set(projects.map((p) => p.kecamatan)).size} kecamatan prioritas
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500">Status Pelaksanaan 2026</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {summary.activeCount} Aktif · {summary.budgetedCount} Rencana
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {projects.filter((p) => p.status === 'Selesai').length} paket telah rampung 100%
            </p>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ruas jalan, vendor, kontrak..."
                className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>

            <select
              value={kecamatanFilter}
              onChange={(e) => setKecamatanFilter(e.target.value)}
              aria-label="Filter kecamatan proyek"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            >
              <option value="Semua">Semua Kecamatan</option>
              {KARAWANG_KECAMATAN.map((k) => (
                <option key={k.name} value={k.name}>
                  Kec. {k.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="border border-slate-200 rounded-xl divide-y divide-slate-200">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="p-4 flex items-center justify-between gap-4 animate-pulse">
                <div className="space-y-2 flex-1">
                  <div className="h-4 bg-slate-200 rounded w-1/2" />
                  <div className="h-3 bg-slate-100 rounded w-1/3" />
                </div>
                <div className="h-4 bg-slate-200 rounded w-24" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="border border-slate-200 rounded-xl p-10 text-center bg-slate-50/40">
            <FileSpreadsheet className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-900">
              Tidak ada proyek jalan yang cocok dengan filter
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Coba ubah kata kunci pencarian atau pilih semua status proyek tahun 2026.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('Semua');
                setKecamatanFilter('Semua');
              }}
              className="mt-4 px-4 py-2 text-xs font-medium text-teal-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Reset Filter Proyek
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Paket Pekerjaan & Ruas Jalan</th>
                      <th className="py-3 px-4">Vendor / Kontraktor</th>
                      <th className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('budget')}
                          className="inline-flex items-center gap-1 hover:text-slate-900"
                        >
                          Anggaran & Sumber
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => toggleSort('target')}
                          className="inline-flex items-center gap-1 hover:text-slate-900"
                        >
                          Target Waktu
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('progress')}
                          className="inline-flex items-center gap-1 hover:text-slate-900"
                        >
                          Progres
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filtered.map((project) => (
                      <tr
                        key={project.id}
                        onClick={() => onSelectProject(project)}
                        className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 max-w-sm">
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            {project.contractNumber} · Kec. {project.kecamatan}
                          </div>
                          <div className="font-semibold text-slate-900 leading-snug mt-0.5">
                            {project.projectName}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">
                            {project.workCategory} · {(project.lengthMeters / 1000).toFixed(2)} km × {project.widthMeters} m
                          </div>
                        </td>
                        <td className="py-3.5 px-4 max-w-[220px]">
                          <div className="font-medium text-slate-800 leading-snug">
                            {project.vendorName}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 truncate">
                            Pengawas: {project.supervisorConsultant}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="font-semibold text-slate-900 font-mono tabular-nums">
                            {formatRupiahCompact(project.budgetAmount)}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 whitespace-nowrap">
                            {project.budgetSource}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="text-slate-900 font-mono tabular-nums text-xs">
                            {formatDateId(project.targetEndDate)}
                          </div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                            {project.durationDays} hari kalender
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="font-semibold text-slate-900 font-mono tabular-nums">
                            {project.physicalProgress}%
                          </div>
                          <div className="w-20 h-1.5 bg-slate-200 rounded-full overflow-hidden ml-auto mt-1.5">
                            <div
                              className={`h-full rounded-full ${
                                project.physicalProgress === 100
                                  ? 'bg-emerald-600'
                                  : project.physicalProgress > 0
                                  ? 'bg-teal-600'
                                  : 'bg-slate-300'
                              }`}
                              style={{ width: `${project.physicalProgress}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusIndicator status={project.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectProject(project);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:text-teal-900 hover:bg-teal-50 rounded-md transition-colors whitespace-nowrap"
                          >
                            Detail
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile & Tablet Compact Cards */}
            <div className="lg:hidden divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white">
              {filtered.map((project) => (
                <div
                  key={project.id}
                  onClick={() => onSelectProject(project)}
                  className="p-4 space-y-3 active:bg-slate-50 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500 font-mono">
                        Kec. {project.kecamatan} · {project.workCategory}
                      </p>
                      <h3 className="text-sm font-semibold text-slate-900 mt-0.5 leading-snug">
                        {project.projectName}
                      </h3>
                    </div>
                    <StatusIndicator status={project.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-slate-500">Anggaran ({project.budgetSource.split(' ')[0]})</p>
                      <p className="font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
                        {formatRupiahCompact(project.budgetAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Target Selesai</p>
                      <p className="font-medium text-slate-900 font-mono tabular-nums mt-0.5">
                        {formatDateId(project.targetEndDate)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-600 truncate">
                      <Building2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{project.vendorName}</span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-teal-700 shrink-0">
                      Progres {project.physicalProgress}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
};
