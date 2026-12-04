import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Search,
  ThumbsUp,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { KARAWANG_KECAMATAN } from '../data/karawangData';
import type { ReportStatus, RoadReport, SeverityLevel } from '../types';
import { formatCoords, formatDateTimeId } from '../utils/formatters';

interface ReportsFeedSectionProps {
  reports: RoadReport[];
  loading: boolean;
  upvotedIds: Set<string>;
  onUpvote: (id: string) => void;
  onSelectReport: (report: RoadReport) => void;
  onOpenReportForm: () => void;
}

function ReportStatusLabel({ status }: { status: ReportStatus }) {
  if (status === 'Selesai Diperbaiki') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        {status}
      </span>
    );
  }
  if (status === 'Dalam Penanganan') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700">
        <Wrench className="w-3.5 h-3.5 shrink-0" />
        {status}
      </span>
    );
  }
  if (status === 'Dijadwalkan Perbaikan' || status === 'Dalam Survei') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        {status}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
      {status}
    </span>
  );
}

export const ReportsFeedSection: React.FC<ReportsFeedSectionProps> = ({
  reports,
  loading,
  upvotedIds,
  onUpvote,
  onSelectReport,
  onOpenReportForm,
}) => {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'Semua' | SeverityLevel>('Semua');
  const [kecamatanFilter, setKecamatanFilter] = useState('Semua');
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (severityFilter !== 'Semua' && r.severity !== severityFilter) return false;
      if (kecamatanFilter !== 'Semua' && r.kecamatan !== kecamatanFilter) return false;
      if (!q) return true;
      return (
        r.roadSegment.toLowerCase().includes(q) ||
        r.addressDetail.toLowerCase().includes(q) ||
        r.kecamatan.toLowerCase().includes(q) ||
        r.reporterName.toLowerCase().includes(q) ||
        r.ticketNumber.toLowerCase().includes(q)
      );
    });
  }, [reports, search, severityFilter, kecamatanFilter]);

  return (
    <section id="laporan-warga" className="py-12 md:py-16 border-t border-slate-200 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-medium text-teal-700 mb-1.5">
              Partisipasi Publik & Bukti Geotagging Lapangan
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              Laporan Jalan Rusak dari Warga Karawang
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
              Setiap aduan dilengkapi foto kondisi lapangan, koordinat geotagging, alamat lengkap, dan identitas pelapor yang terverifikasi.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenReportForm}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            Kirim Aduan Jalan Rusak
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
            {(['Semua', 'Berat', 'Sedang', 'Ringan'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  severityFilter === sev
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sev === 'Semua' ? 'Semua Tingkat' : `Rusak ${sev}`}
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
                placeholder="Cari alamat, ruas jalan, pelapor..."
                className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>

            <select
              value={kecamatanFilter}
              onChange={(e) => setKecamatanFilter(e.target.value)}
              aria-label="Filter kecamatan laporan"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            >
              <option value="Semua">Semua 30 Kecamatan</option>
              {KARAWANG_KECAMATAN.map((k) => (
                <option key={k.name} value={k.name}>
                  Kec. {k.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Grid of Reports */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-4 space-y-2.5">
                  <div className="h-3 bg-slate-200 rounded w-1/2" />
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-3 bg-slate-100 rounded w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-sm font-semibold text-slate-900">
              Belum ada laporan yang sesuai dengan filter ini
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Anda dapat menghapus filter atau mengirimkan laporan kondisi jalan terbaru di sekitar Anda.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((report) => {
              const hasUpvoted = upvotedIds.has(report.id);
              const imgFailed = failedImages.has(report.id);

              return (
                <article
                  key={report.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
                >
                  {/* Geotagged Photo Container */}
                  <div
                    onClick={() => onSelectReport(report)}
                    className="relative aspect-[4/3] bg-slate-100 cursor-pointer overflow-hidden"
                  >
                    {!imgFailed ? (
                      <img
                        src={report.photoUrl}
                        alt={`Kondisi ${report.damageType} di ${report.roadSegment}, Kecamatan ${report.kecamatan}`}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => new Set(prev).add(report.id))}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-500 p-4 text-center">
                        <MapPin className="w-6 h-6 mb-1.5 text-slate-400" />
                        <span className="text-xs font-medium">{report.roadSegment}</span>
                      </div>
                    )}

                    {/* Measured contrast scrim for geotagging readout */}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-transparent px-3.5 pt-8 pb-2.5 text-white">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1 text-teal-300 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {formatCoords(report.lat, report.lng)}
                        </span>
                        <span className="text-slate-200 shrink-0">
                          {report.geoSource}
                          {report.geoAccuracyMeters ? ` (±${report.geoAccuracyMeters}m)` : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-4 sm:p-5 flex-1 flex flex-col">
                    {/* Unboxed Metadata Kicker */}
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums truncate">
                        {report.ticketNumber} · Kec. {report.kecamatan}
                      </span>
                      <span
                        className={`font-semibold shrink-0 ${
                          report.severity === 'Berat'
                            ? 'text-red-700'
                            : report.severity === 'Sedang'
                            ? 'text-orange-700'
                            : 'text-amber-700'
                        }`}
                      >
                        Rusak {report.severity}
                      </span>
                    </div>

                    <h3
                      onClick={() => onSelectReport(report)}
                      className="text-base font-bold text-slate-900 mt-1.5 leading-snug cursor-pointer hover:text-teal-700 transition-colors"
                    >
                      {report.roadSegment}
                    </h3>

                    <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-2">
                      {report.addressDetail}
                    </p>

                    <p className="text-sm text-slate-700 mt-2.5 leading-relaxed line-clamp-3 flex-1">
                      {report.description}
                    </p>

                    {/* Reporter & Timestamp */}
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate font-medium text-slate-800">
                          {report.reporterName}
                        </span>
                      </span>
                      <span className="text-slate-500 font-mono tabular-nums shrink-0">
                        {formatDateTimeId(report.createdAt).split(' ')[0]}{' '}
                        {formatDateTimeId(report.createdAt).split(' ')[1]}
                      </span>
                    </div>

                    {/* Footer Actions */}
                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <ReportStatusLabel status={report.status} />

                      <button
                        type="button"
                        disabled={hasUpvoted}
                        onClick={() => onUpvote(report.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          hasUpvoted
                            ? 'bg-teal-50 text-teal-800 border border-teal-200 cursor-default'
                            : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span className="font-mono tabular-nums">{report.upvotes}</span>
                        <span>Konfirmasi</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
