import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Compass,
  LocateFixed,
  MapPin,
  Send,
  Upload,
} from 'lucide-react';
import { KARAWANG_KECAMATAN } from '../data/karawangData';
import type { DamageType, GeoSource, RoadReport, SeverityLevel } from '../types';
import { extractExifGpsAndTime, processAndCompressPhoto } from '../utils/exifGeo';
import { formatCoords, toDmsString } from '../utils/formatters';
import { findNearestKecamatan, KarawangMap } from './KarawangMap';

interface ReportFormSectionProps {
  onReportCreated: (report: RoadReport) => void;
}

const DAMAGE_TYPES: DamageType[] = [
  'Jalan Berlubang',
  'Aspal Mengelupas',
  'Beton Pecah / Ambles',
  'Genangan & Drainase Rusak',
  'Longsor Bahu Jalan',
];

const SEVERITIES: SeverityLevel[] = ['Ringan', 'Sedang', 'Berat'];

export const ReportFormSection: React.FC<ReportFormSectionProps> = ({ onReportCreated }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [reporterName, setReporterName] = useState('');
  const [reporterPhone, setReporterPhone] = useState('');
  const [kecamatan, setKecamatan] = useState('Karawang Barat');
  const [desaKelurahan, setDesaKelurahan] = useState('');
  const [roadSegment, setRoadSegment] = useState('');
  const [addressDetail, setAddressDetail] = useState('');
  const [damageType, setDamageType] = useState<DamageType>('Jalan Berlubang');
  const [severity, setSeverity] = useState<SeverityLevel>('Berat');
  const [description, setDescription] = useState('');

  // Geotagging state
  const [lat, setLat] = useState<number>(-6.3064);
  const [lng, setLng] = useState<number>(107.2974);
  const [geoAccuracyMeters, setGeoAccuracyMeters] = useState<number | undefined>(undefined);
  const [geoSource, setGeoSource] = useState<GeoSource>('Pin Peta Manual');
  const [geoStatusMsg, setGeoStatusMsg] = useState<string>(
    'Gunakan tombol GPS perangkat, unggah foto ber-EXIF GPS, atau klik peta Karawang.'
  );
  const [locating, setLocating] = useState(false);

  // Photo state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [photoCapturedAt, setPhotoCapturedAt] = useState<string>(new Date().toISOString());
  const [stampWatermark, setStampWatermark] = useState(true);
  const [processingPhoto, setProcessingPhoto] = useState(false);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<RoadReport | null>(null);

  const regeneratePreview = async (
    file: File,
    coords: { lat: number; lng: number },
    kec: string,
    addr: string,
    captured: string,
    watermark: boolean
  ) => {
    setProcessingPhoto(true);
    try {
      const processed = await processAndCompressPhoto(file, {
        lat: coords.lat,
        lng: coords.lng,
        kecamatan: kec,
        address: addr,
        capturedAt: captured,
        stampWatermark: watermark,
      });
      setPhotoPreview(processed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setSelectedFile(file);

    const exif = await extractExifGpsAndTime(file);
    let nextLat = lat;
    let nextLng = lng;
    let nextKec = kecamatan;
    const captured = exif.capturedAt || new Date().toISOString();
    setPhotoCapturedAt(captured);

    if (
      exif.lat !== undefined &&
      exif.lng !== undefined &&
      exif.lat >= -6.75 &&
      exif.lat <= -5.9 &&
      exif.lng >= 107.0 &&
      exif.lng <= 107.75
    ) {
      nextLat = Number(exif.lat.toFixed(6));
      nextLng = Number(exif.lng.toFixed(6));
      nextKec = findNearestKecamatan(nextLat, nextLng);
      setLat(nextLat);
      setLng(nextLng);
      setKecamatan(nextKec);
      setGeoSource('EXIF Foto');
      setGeoAccuracyMeters(10);
      setGeoStatusMsg(
        `Koordinat GPS otomatis terbaca dari EXIF foto (${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}).`
      );
    } else {
      setGeoStatusMsg(
        'Foto dimuat. Jika foto belum memiliki EXIF GPS, gunakan tombol GPS Perangkat atau klik titik di peta.'
      );
    }

    await regeneratePreview(
      file,
      { lat: nextLat, lng: nextLng },
      nextKec,
      addressDetail || roadSegment,
      captured,
      stampWatermark
    );
  };

  const handleGetDeviceGps = () => {
    if (!('geolocation' in navigator)) {
      setErrorMsg('Perangkat atau browser Anda tidak mendukung fitur GPS Geolocation.');
      return;
    }
    setLocating(true);
    setErrorMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        const acc = Math.round(pos.coords.accuracy);

        const insideKarawang =
          nextLat >= -6.75 && nextLat <= -5.9 && nextLng >= 107.0 && nextLng <= 107.75;

        if (!insideKarawang) {
          setLocating(false);
          setGeoStatusMsg(
            `Lokasi GPS perangkat terdeteksi di luar batas Kabupaten Karawang (${nextLat.toFixed(4)}, ${nextLng.toFixed(4)}). Silakan klik titik lokasi jalan di peta Karawang.`
          );
          return;
        }

        const nearestKec = findNearestKecamatan(nextLat, nextLng);
        setLat(nextLat);
        setLng(nextLng);
        setKecamatan(nearestKec);
        setGeoAccuracyMeters(acc);
        setGeoSource('GPS Perangkat');
        setGeoStatusMsg(
          `GPS perangkat terkunci di Kec. ${nearestKec} (${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}, akurasi ±${acc} m).`
        );
        setLocating(false);

        if (selectedFile) {
          await regeneratePreview(
            selectedFile,
            { lat: nextLat, lng: nextLng },
            nearestKec,
            addressDetail || roadSegment,
            photoCapturedAt,
            stampWatermark
          );
        }
      },
      (err) => {
        setLocating(false);
        setErrorMsg(
          err.code === 1
            ? 'Izin lokasi GPS ditolak oleh browser. Anda dapat mengaktifkan izin lokasi atau mengklik titik di peta Karawang.'
            : 'Gagal mengambil sinyal GPS. Silakan klik titik lokasi jalan pada peta Karawang.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleKecamatanSelect = async (newKec: string) => {
    setKecamatan(newKec);
    const match = KARAWANG_KECAMATAN.find((k) => k.name === newKec);
    if (match && geoSource === 'Pin Peta Manual') {
      setLat(match.lat);
      setLng(match.lng);
      if (selectedFile) {
        await regeneratePreview(
          selectedFile,
          { lat: match.lat, lng: match.lng },
          newKec,
          addressDetail || roadSegment,
          photoCapturedAt,
          stampWatermark
        );
      }
    }
  };

  const handleMapPick = async (coords: { lat: number; lng: number; nearestKecamatan: string }) => {
    setLat(coords.lat);
    setLng(coords.lng);
    setKecamatan(coords.nearestKecamatan);
    setGeoSource('Pin Peta Manual');
    setGeoAccuracyMeters(15);
    setGeoStatusMsg(
      `Titik peta dipilih: Kec. ${coords.nearestKecamatan} (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}).`
    );

    if (selectedFile) {
      await regeneratePreview(
        selectedFile,
        { lat: coords.lat, lng: coords.lng },
        coords.nearestKecamatan,
        addressDetail || roadSegment,
        photoCapturedAt,
        stampWatermark
      );
    }
  };

  const handleWatermarkToggle = async (checked: boolean) => {
    setStampWatermark(checked);
    if (selectedFile) {
      await regeneratePreview(
        selectedFile,
        { lat, lng },
        kecamatan,
        addressDetail || roadSegment,
        photoCapturedAt,
        checked
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (reporterName.trim().length < 3) {
      setErrorMsg('Mohon isi nama lengkap pelapor dengan jelas (minimal 3 karakter).');
      return;
    }
    if (addressDetail.trim().length < 8) {
      setErrorMsg('Mohon lengkapi alamat dan patokan jalan yang rusak secara jelas.');
      return;
    }
    if (!selectedFile || !photoPreview) {
      setErrorMsg('Foto kondisi jalan rusak dengan geotagging wajib dilampirkan.');
      return;
    }

    setSubmitting(true);
    try {
      // Ensure final stamped photo reflects latest address text
      const finalPhotoUrl = await processAndCompressPhoto(selectedFile, {
        lat,
        lng,
        kecamatan,
        address: addressDetail.trim(),
        capturedAt: photoCapturedAt,
        stampWatermark,
      });

      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reporterName: reporterName.trim(),
          reporterPhone: reporterPhone.trim(),
          kecamatan,
          desaKelurahan: desaKelurahan.trim() || kecamatan,
          addressDetail: addressDetail.trim(),
          roadSegment: roadSegment.trim() || addressDetail.trim().slice(0, 60),
          damageType,
          severity,
          description: description.trim(),
          lat,
          lng,
          geoAccuracyMeters,
          geoSource,
          photoUrl: finalPhotoUrl,
          photoCapturedAt,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengirim laporan.');
      }

      setSubmittedTicket(data.report);
      onReportCreated(data.report);

      // Reset form inputs while preserving confirmation banner
      setReporterName('');
      setReporterPhone('');
      setDesaKelurahan('');
      setRoadSegment('');
      setAddressDetail('');
      setDescription('');
      setSelectedFile(null);
      setPhotoPreview('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim aduan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="form-aduan" className="py-12 md:py-16 border-t border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-8">
          <p className="text-xs font-medium text-teal-700 mb-1.5">
            Kanal Pengaduan Resmi Masyarakat Karawang
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
            Laporkan Jalan Rusak dengan Foto Geotagging
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2">
            Sertakan foto lapangan, titik koordinat geotagging yang akurat, alamat lengkap, serta identitas pelapor agar tim Bina Marga dapat memverifikasi lokasi dengan cepat.
          </p>
        </div>

        {submittedTicket && (
          <div className="mb-8 p-5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-emerald-950">
                  Aduan Berhasil Diterima · Nomor Tiket {submittedTicket.ticketNumber}
                </p>
                <p className="text-xs text-emerald-800 mt-1">
                  Laporan dari <strong>{submittedTicket.reporterName}</strong> di Kec.{' '}
                  {submittedTicket.kecamatan} ({formatCoords(submittedTicket.lat, submittedTicket.lng)}) telah masuk ke peta dan daftar monitoring publik.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSubmittedTicket(null)}
              className="px-3.5 py-2 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-100 transition-colors shrink-0 self-start sm:self-auto"
            >
              Tutup Notifikasi
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Identity, Address & Damage Info */}
          <div className="lg:col-span-6 space-y-6 bg-slate-50/70 border border-slate-200 rounded-xl p-5 sm:p-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">1. Identitas Pelapor & Alamat Jelas</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Nama pelapor dan alamat ditampilkan untuk transparansi; nomor HP disensor otomatis di publik.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reporterName" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Nama Lengkap Pelapor <span className="text-red-600">*</span>
                </label>
                <input
                  id="reporterName"
                  type="text"
                  required
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="Contoh: Ahmad Hidayat"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>
              <div>
                <label htmlFor="reporterPhone" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  No. WhatsApp / HP (Opsional)
                </label>
                <input
                  id="reporterPhone"
                  type="tel"
                  value={reporterPhone}
                  onChange={(e) => setReporterPhone(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="kecamatanSelect" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Kecamatan <span className="text-red-600">*</span>
                </label>
                <select
                  id="kecamatanSelect"
                  value={kecamatan}
                  onChange={(e) => handleKecamatanSelect(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                >
                  {KARAWANG_KECAMATAN.map((k) => (
                    <option key={k.name} value={k.name}>
                      Kec. {k.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="desaInput" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Desa / Kelurahan <span className="text-red-600">*</span>
                </label>
                <input
                  id="desaInput"
                  type="text"
                  required
                  value={desaKelurahan}
                  onChange={(e) => setDesaKelurahan(e.target.value)}
                  placeholder="Contoh: Adiarsa Timur"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="roadSegment" className="block text-xs font-semibold text-slate-800 mb-1.5">
                Nama Ruas Jalan <span className="text-red-600">*</span>
              </label>
              <input
                id="roadSegment"
                type="text"
                required
                value={roadSegment}
                onChange={(e) => setRoadSegment(e.target.value)}
                placeholder="Contoh: Jl. Raya Telagasari – Lemahabang"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>

            <div>
              <label htmlFor="addressDetail" className="block text-xs font-semibold text-slate-800 mb-1.5">
                Alamat Lengkap & Patokan Lokasi <span className="text-red-600">*</span>
              </label>
              <textarea
                id="addressDetail"
                required
                rows={2}
                value={addressDetail}
                onChange={(e) => setAddressDetail(e.target.value)}
                placeholder="Tuliskan RT/RW, dusun, atau patokan jelas (misal: depan SDN 2 Pasirtalaga / 100m sebelum jembatan irigasi)"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>

            <div className="pt-2 border-t border-slate-200 space-y-4">
              <h3 className="text-base font-bold text-slate-900">2. Detail Kondisi Kerusakan</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="damageType" className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Jenis Kerusakan
                  </label>
                  <select
                    id="damageType"
                    value={damageType}
                    onChange={(e) => setDamageType(e.target.value as DamageType)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  >
                    {DAMAGE_TYPES.map((dt) => (
                      <option key={dt} value={dt}>
                        {dt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Tingkat Keparahan
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/80 rounded-lg">
                    {SEVERITIES.map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setSeverity(sev)}
                        className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                          severity === sev
                            ? sev === 'Berat'
                              ? 'bg-red-700 text-white shadow-sm'
                              : sev === 'Sedang'
                              ? 'bg-orange-600 text-white shadow-sm'
                              : 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {sev}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="description" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Keterangan Tambahan
                </label>
                <textarea
                  id="description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan perkiraan kedalaman lubang, panjang kerusakan, atau dampaknya bagi pengguna jalan..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Geotagging Photo & Interactive Coordinate Picker */}
          <div className="lg:col-span-6 space-y-5">
            <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    3. Foto Lapangan & Koordinat Geotagging <span className="text-red-600">*</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Foto akan membaca koordinat EXIF secara otomatis atau memakai GPS/titik peta di bawah.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGetDeviceGps}
                  disabled={locating}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  {locating ? 'Mengambil GPS...' : 'Ambil GPS Perangkat'}
                </button>
              </div>

              {/* Photo Upload Zone */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handleFileChange}
                className="sr-only"
                id="roadPhotoUpload"
              />

              {!photoPreview ? (
                <label
                  htmlFor="roadPhotoUpload"
                  className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-8 bg-white hover:border-teal-600 hover:bg-teal-50/20 transition-colors cursor-pointer text-center"
                >
                  <div className="w-11 h-11 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mb-3">
                    <Camera className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    Ambil Foto Kamera atau Pilih Gambar dari Galeri
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Format JPEG, PNG, atau WebP. Sistem membaca tag GPS EXIF jika tersedia.
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold">
                    <Upload className="w-3.5 h-3.5" />
                    Pilih File Foto
                  </span>
                </label>
              ) : (
                <div className="space-y-3">
                  <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-900">
                    <img
                      src={photoPreview}
                      alt="Pratinjau foto jalan rusak dengan geotagging"
                      className="w-full max-h-72 object-cover"
                    />
                    {processingPhoto && (
                      <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center text-white text-xs font-medium">
                        Memperbarui stempel geotagging...
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={stampWatermark}
                        onChange={(e) => handleWatermarkToggle(e.target.checked)}
                        className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      Sematkan stempel koordinat geotagging & alamat pada foto
                    </label>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                    >
                      Ganti Foto
                    </button>
                  </div>
                </div>
              )}

              {/* Live Coordinate Readout Strip */}
              <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Compass className="w-4 h-4 text-teal-700" />
                    Koordinat Geotagging Aktif ({geoSource})
                  </span>
                  <span className="text-xs font-mono tabular-nums font-semibold text-teal-700">
                    {formatCoords(lat, lng)}
                  </span>
                </div>
                <p className="text-xs font-mono text-slate-500">{toDmsString(lat, lng)}</p>
                <p className="text-xs text-slate-600">{geoStatusMsg}</p>
              </div>

              {/* Interactive Mini Map Coordinate Picker */}
              <KarawangMap
                reports={[]}
                projects={[]}
                pickerMode
                pickedCoords={{ lat, lng }}
                onPickCoords={handleMapPick}
                heightClass="h-[260px]"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800 flex items-start gap-2"
              >
                <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || processingPhoto}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60 transition-colors"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Mengirim Laporan Warga...' : 'Kirim Laporan Jalan Rusak'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
