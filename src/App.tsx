import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Compass,
  HardHat,
  MapPin,
  Menu,
  X,
} from 'lucide-react';
import { DetailModal } from './components/DetailModal';
import { KarawangMap } from './components/KarawangMap';
import { ProjectsTableSection } from './components/ProjectsTableSection';
import { ReportFormSection } from './components/ReportFormSection';
import { ReportsFeedSection } from './components/ReportsFeedSection';
import type { RoadProject2026, RoadReport } from './types';
import { formatCoords, formatRupiahCompact } from './utils/formatters';

export default function App() {
  const [projects, setProjects] = useState<RoadProject2026[]>([]);
  const [reports, setReports] = useState<RoadReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set());
  const [selectedDetail, setSelectedDetail] = useState<
    | { type: 'report'; data: RoadReport }
    | { type: 'project'; data: RoadProject2026 }
    | null
  >(null);

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        const [projRes, repRes] = await Promise.all([
          fetch('/api/projects'),
          fetch('/api/reports'),
        ]);
        if (!projRes.ok || !repRes.ok) {
          throw new Error('Gagal memuat data monitoring jalan Kabupaten Karawang.');
        }
        const projJson = await projRes.json();
        const repJson = await repRes.json();
        if (active) {
          setProjects(projJson.projects ?? []);
          setReports(repJson.reports ?? []);
          setFetchError(null);
        }
      } catch (err) {
        if (active) {
          setFetchError(
            err instanceof Error ? err.message : 'Terjadi kendala koneksi ke server.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, []);

  const kpi = useMemo(() => {
    const activeReports = reports.filter((r) => r.status !== 'Selesai Diperbaiki').length;
    const severeReports = reports.filter(
      (r) => r.severity === 'Berat' && r.status !== 'Selesai Diperbaiki'
    ).length;
    const totalBudget2026 = projects.reduce((sum, p) => sum + p.budgetAmount, 0);
    const activeProjects = projects.filter((p) => p.status === 'Sedang Berjalan').length;
    const plannedProjects = projects.filter(
      (p) => p.status === 'Dianggarkan 2026' || p.status === 'Proses Lelang'
    ).length;
    const kecamatanCount = new Set([
      ...reports.map((r) => r.kecamatan),
      ...projects.map((p) => p.kecamatan),
    ]).size;

    return {
      activeReports,
      severeReports,
      totalBudget2026,
      activeProjects,
      plannedProjects,
      kecamatanCount,
    };
  }, [reports, projects]);

  const handleUpvote = async (id: string) => {
    if (upvotedIds.has(id)) return;
    setUpvotedIds((prev) => new Set(prev).add(id));
    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(id)}/upvote`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setReports((prev) => prev.map((r) => (r.id === id ? data.report : r)));
        if (selectedDetail?.type === 'report' && selectedDetail.data.id === id) {
          setSelectedDetail({ type: 'report', data: data.report });
        }
      }
    } catch {
      // Revert silently if offline
    }
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#ringkasan"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            SiJalan Karawang
          </a>

          {/* Zone 2: 4 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#ringkasan"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Ringkasan
            </a>
            <a
              href="#peta-sebaran"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Peta Sebaran
            </a>
            <a
              href="#proyek-2026"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Proyek 2026
            </a>
            <a
              href="#laporan-warga"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Laporan Warga
            </a>
          </nav>

          {/* Zone 3: 1 primary action + mobile drawer toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection('form-aduan')}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              Laporkan Jalan
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menu navigasi"
              className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-col gap-2 text-sm font-medium text-slate-700">
            <a
              href="#ringkasan"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 px-2 rounded-lg hover:bg-slate-50"
            >
              Ringkasan
            </a>
            <a
              href="#peta-sebaran"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 px-2 rounded-lg hover:bg-slate-50"
            >
              Peta Sebaran
            </a>
            <a
              href="#proyek-2026"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 px-2 rounded-lg hover:bg-slate-50"
            >
              Proyek 2026
            </a>
            <a
              href="#laporan-warga"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 px-2 rounded-lg hover:bg-slate-50"
            >
              Laporan Warga
            </a>
          </div>
        )}
      </header>

      <main className="flex-1">
        {fetchError && (
          <div className="bg-red-50 border-b border-red-200 px-4 py-3 text-xs text-red-800 text-center">
            {fetchError}
          </div>
        )}

        {/* Hero Section */}
        <section id="ringkasan" className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-xs font-medium text-teal-700 mb-3">
                  Portal Publik Infrastruktur Jalan · Kabupaten Karawang TA 2026
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-slate-900 tracking-tight leading-[1.15] text-balance">
                  Pantau Jalan Rusak & Progres Proyek Jalan Karawang 2026
                </h1>
                <p className="text-base text-slate-600 mt-4 leading-relaxed max-w-2xl">
                  Layanan transparansi terbuka bagi warga Kabupaten Karawang untuk memantau titik kerusakan jalan berbasis aduan geotagging, lengkap dengan rincian anggaran, vendor pelaksana, target waktu, dan progres pembangunan jalan tahun 2026.
                </p>

                <div className="flex flex-wrap items-center gap-3 mt-7">
                  <button
                    type="button"
                    onClick={() => scrollToSection('form-aduan')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors whitespace-nowrap"
                  >
                    Kirim Aduan Geotagging
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('proyek-2026')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    Lihat Data Proyek 2026
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative h-64 sm:h-80 lg:h-full min-h-[260px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src="/src/assets/images/hero_karawang_road_1796368551201.jpg"
                    alt="Infrastruktur ruas jalan raya Kabupaten Karawang"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent p-4 text-white">
                    <p className="text-xs font-mono text-teal-300">
                      Cakupan 30 Kecamatan · Pantura hingga Karawang Selatan
                    </p>
                    <p className="text-sm font-semibold mt-0.5">
                      Monitoring Berbasis Bukti Foto & Koordinat Lapangan
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 4-Column KPI Strip Below Hero Split */}
            <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-slate-50/70 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 mt-10">
              <div className="p-4 sm:p-5">
                <p className="text-xs text-slate-500">Laporan Warga Aktif</p>
                <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                  {kpi.activeReports}
                </p>
                <p className="text-xs text-red-700 mt-1 font-medium">
                  {kpi.severeReports} titik prioritas rusak berat
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <p className="text-xs text-slate-500">Total Proyek Jalan 2026</p>
                <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                  {projects.length} Paket
                </p>
                <p className="text-xs text-teal-700 mt-1 font-medium">
                  {kpi.activeProjects} berjalan · {kpi.plannedProjects} lelang/pagu
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <p className="text-xs text-slate-500">Total Anggaran Jalan 2026</p>
                <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                  {formatRupiahCompact(kpi.totalBudget2026)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  APBD, Banprov Jabar, DAK & APBN
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <p className="text-xs text-slate-500">Wilayah Terpantau</p>
                <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                  {kpi.kecamatanCount} / 30
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Kecamatan se-Kabupaten Karawang
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Geospatial Map Section */}
        <section id="peta-sebaran" className="py-12 md:py-16 bg-slate-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-medium text-teal-700 mb-1">
                  Peta Geospasial Kabupaten Karawang
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  Sebaran Jalan Rusak & Proyek Pembangunan 2026
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                Klik penanda lingkaran (laporan warga) atau persegi (proyek 2026) untuk memeriksa detail lokasi.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8">
                <KarawangMap
                  reports={reports}
                  projects={projects}
                  selectedItem={
                    selectedDetail
                      ? { type: selectedDetail.type, id: selectedDetail.data.id }
                      : null
                  }
                  onSelectReport={(report) =>
                    setSelectedDetail({ type: 'report', data: report })
                  }
                  onSelectProject={(project) =>
                    setSelectedDetail({ type: 'project', data: project })
                  }
                />
              </div>

              {/* Adjacent Prioritized Highlights */}
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                <div className="p-4 bg-slate-50/70">
                  <h3 className="text-sm font-bold text-slate-900">
                    Sorotan Prioritas Lapangan
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Aduan rusak berat terbaru dan proyek aktif berjalan.
                  </p>
                </div>

                {reports.slice(0, 3).map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => setSelectedDetail({ type: 'report', data: rep })}
                    className="w-full text-left p-4 hover:bg-slate-50 transition-colors flex items-start gap-3"
                  >
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        rep.severity === 'Berat' ? 'text-red-600' : 'text-orange-600'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-500 font-mono">
                        Kec. {rep.kecamatan} · {rep.upvotes} konfirmasi
                      </p>
                      <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                        {rep.roadSegment}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 inline-flex items-center gap-1 font-mono">
                        <Compass className="w-3 h-3 text-teal-700" />
                        {formatCoords(rep.lat, rep.lng)}
                      </p>
                    </div>
                  </button>
                ))}

                {projects
                  .filter((p) => p.status === 'Sedang Berjalan')
                  .slice(0, 2)
                  .map((proj) => (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => setSelectedDetail({ type: 'project', data: proj })}
                      className="w-full text-left p-4 hover:bg-slate-50 transition-colors flex items-start gap-3"
                    >
                      <HardHat className="w-4 h-4 shrink-0 mt-0.5 text-teal-700" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-teal-700 font-medium">
                          Proyek Berjalan · Progres {proj.physicalProgress}%
                        </p>
                        <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                          {proj.projectName}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {proj.vendorName} · {formatRupiahCompact(proj.budgetAmount)}
                        </p>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </section>

        {/* 2026 Road Projects Ledger Section */}
        <ProjectsTableSection
          projects={projects}
          loading={loading}
          onSelectProject={(project) =>
            setSelectedDetail({ type: 'project', data: project })
          }
        />

        {/* Citizen Reports Feed Section */}
        <ReportsFeedSection
          reports={reports}
          loading={loading}
          upvotedIds={upvotedIds}
          onUpvote={handleUpvote}
          onSelectReport={(report) =>
            setSelectedDetail({ type: 'report', data: report })
          }
          onOpenReportForm={() => scrollToSection('form-aduan')}
        />

        {/* Citizen Report Submission Form with Geotagging */}
        <ReportFormSection
          onReportCreated={(created) => {
            setReports((prev) => [created, ...prev]);
          }}
        />
      </main>

      {/* Quiet Civic Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <p className="font-semibold text-slate-800">
              SiJalan Karawang — Portal Transparansi Jalan Kabupaten Karawang 2026
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              Mencakup 30 Kecamatan · Data Proyek & Pengaduan Warga Terbuka untuk Publik
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#peta-sebaran" className="hover:text-slate-900 transition-colors">
              Peta Sebaran
            </a>
            <a href="#proyek-2026" className="hover:text-slate-900 transition-colors">
              Proyek 2026
            </a>
            <a href="#laporan-warga" className="hover:text-slate-900 transition-colors">
              Laporan Warga
            </a>
            <a href="#form-aduan" className="hover:text-slate-900 transition-colors">
              Kirim Aduan
            </a>
          </div>
        </div>
      </footer>

      {/* Detail Inspection Modal */}
      <DetailModal
        selected={selectedDetail}
        onClose={() => setSelectedDetail(null)}
        upvotedIds={upvotedIds}
        onUpvote={handleUpvote}
      />
    </div>
  );
}
