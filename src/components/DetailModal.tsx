import React from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  FileText,
  HardHat,
  MapPin,
  Ruler,
  ThumbsUp,
  UserCheck,
  X,
} from 'lucide-react';
import type { RoadProject2026, RoadReport } from '../types';
import {
  formatCoords,
  formatDateId,
  formatDateTimeId,
  formatRupiahFull,
  toDmsString,
} from '../utils/formatters';

interface DetailModalProps {
  selected:
    | { type: 'report'; data: RoadReport }
    | { type: 'project'; data: RoadProject2026 }
    | null;
  onClose: () => void;
  upvotedIds: Set<string>;
  onUpvote: (id: string) => void;
}

export const DetailModal: React.FC<DetailModalProps> = ({
  selected,
  onClose,
  upvotedIds,
  onUpvote,
}) => {
  if (!selected) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {selected.type === 'report' ? (
          <ReportDetailContent
            report={selected.data}
            onClose={onClose}
            hasUpvoted={upvotedIds.has(selected.data.id)}
            onUpvote={() => onUpvote(selected.data.id)}
          />
        ) : (
          <ProjectDetailContent project={selected.data} onClose={onClose} />
        )}
      </div>
    </div>
  );
};

const ReportDetailContent: React.FC<{
  report: RoadReport;
  onClose: () => void;
  hasUpvoted: boolean;
  onUpvote: () => void;
}> = ({ report, onClose, hasUpvoted, onUpvote }) => (
  <div>
    <div className="relative aspect-[16/9] bg-slate-900">
      <img
        src={report.photoUrl}
        alt={`Foto kondisi ${report.roadSegment}`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup detail"
        className="absolute top-3 right-3 p-2 rounded-lg bg-slate-950/75 text-white hover:bg-slate-950 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent px-5 pt-10 pb-3 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-teal-300">
            <Compass className="w-3.5 h-3.5" />
            {formatCoords(report.lat, report.lng)} ({toDmsString(report.lat, report.lng)})
          </span>
          <span className="text-slate-200">
            {report.geoSource}
            {report.geoAccuracyMeters ? ` · ±${report.geoAccuracyMeters} m` : ''}
          </span>
        </div>
      </div>
    </div>

    <div className="p-5 sm:p-6 space-y-4 max-h-[60vh] overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span className="font-mono tabular-nums">
          {report.ticketNumber} · Kec. {report.kecamatan} · Desa {report.desaKelurahan}
        </span>
        <span className="font-semibold text-slate-800">{report.status}</span>
      </div>

      <div>
        <h3 className="text-xl font-bold text-slate-900">{report.roadSegment}</h3>
        <p className="text-sm text-slate-600 mt-1 flex items-start gap-1.5">
          <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <span>{report.addressDetail}</span>
        </p>
      </div>

      <p className="text-sm text-slate-700 leading-relaxed">{report.description}</p>

      {report.assignedNote && (
        <div className="p-3.5 rounded-lg bg-teal-50/70 border border-teal-200 text-xs text-teal-900">
          <p className="font-semibold mb-0.5">Catatan Tindak Lanjut Lapangan</p>
          <p>{report.assignedNote}</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200 text-xs">
        <div className="flex items-center gap-2 text-slate-700">
          <UserCheck className="w-4 h-4 text-slate-400 shrink-0" />
          <div>
            <p className="text-slate-500">Pelapor</p>
            <p className="font-semibold text-slate-900">
              {report.reporterName}
              {report.reporterPhoneMasked ? ` (${report.reporterPhoneMasked})` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-slate-700">
          <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
          <div>
            <p className="text-slate-500">Waktu Laporan & Pengambilan Foto</p>
            <p className="font-mono tabular-nums text-slate-900">
              {formatDateTimeId(report.photoCapturedAt)}
            </p>
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
        <span className="text-xs text-slate-600">
          Kategori: <strong className="text-slate-900">{report.damageType}</strong> · Tingkat{' '}
          <strong className="text-slate-900">{report.severity}</strong>
        </span>
        <button
          type="button"
          disabled={hasUpvoted}
          onClick={onUpvote}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            hasUpvoted
              ? 'bg-teal-50 text-teal-800 border border-teal-200 cursor-default'
              : 'bg-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          <ThumbsUp className="w-3.5 h-3.5" />
          Konfirmasi Warga ({report.upvotes})
        </button>
      </div>
    </div>
  </div>
);

const ProjectDetailContent: React.FC<{
  project: RoadProject2026;
  onClose: () => void;
}> = ({ project, onClose }) => (
  <div>
    <div className="relative aspect-[16/9] bg-slate-900">
      <img
        src={project.photoUrl}
        alt={project.projectName}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup detail proyek"
        className="absolute top-3 right-3 p-2 rounded-lg bg-slate-950/75 text-white hover:bg-slate-950 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent px-5 pt-10 pb-3 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
          <span>{project.contractNumber}</span>
          <span className="text-teal-300">{formatCoords(project.lat, project.lng)}</span>
        </div>
      </div>
    </div>

    <div className="p-5 sm:p-6 space-y-4 max-h-[60vh] overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Kec. {project.kecamatan} · {project.workCategory}
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
          {project.status === 'Selesai' ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <HardHat className="w-3.5 h-3.5" />
          )}
          {project.status} ({project.physicalProgress}%)
        </span>
      </div>

      <div>
        <h3 className="text-xl font-bold text-slate-900 leading-snug">{project.projectName}</h3>
        <p className="text-sm text-slate-600 mt-1">{project.roadSegment}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
        <div>
          <p className="text-slate-500">Pagu Anggaran ({project.budgetSource})</p>
          <p className="text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5">
            {formatRupiahFull(project.budgetAmount)}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Realisasi Serapan Anggaran</p>
          <p className="text-base font-bold text-teal-700 font-mono tabular-nums mt-0.5">
            {formatRupiahFull(project.disbursedAmount)}
          </p>
        </div>
        <div className="flex items-start gap-2">
          <Building2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-slate-500">Vendor / Kontraktor Pelaksana</p>
            <p className="font-semibold text-slate-900 mt-0.5">{project.vendorName}</p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-slate-500">Konsultan Pengawas</p>
            <p className="font-semibold text-slate-900 mt-0.5">{project.supervisorConsultant}</p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Calendar className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-slate-500">Jadwal Pelaksanaan</p>
            <p className="font-mono tabular-nums text-slate-900 mt-0.5">
              {formatDateId(project.startDate)} – {formatDateId(project.targetEndDate)} (
              {project.durationDays} hr)
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Ruler className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-slate-500">Dimensi Penanganan</p>
            <p className="font-mono tabular-nums text-slate-900 mt-0.5">
              Panjang {(project.lengthMeters / 1000).toFixed(2)} km × Lebar {project.widthMeters} m
            </p>
          </div>
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-slate-800 mb-1">Lingkup & Catatan Teknis</p>
        <p className="text-sm text-slate-700 leading-relaxed">{project.notes}</p>
      </div>
    </div>
  </div>
);
