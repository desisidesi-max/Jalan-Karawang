export type SeverityLevel = 'Ringan' | 'Sedang' | 'Berat';

export type ReportStatus =
  | 'Menunggu Verifikasi'
  | 'Dalam Survei'
  | 'Dijadwalkan Perbaikan'
  | 'Dalam Penanganan'
  | 'Selesai Diperbaiki';

export type DamageType =
  | 'Jalan Berlubang'
  | 'Aspal Mengelupas'
  | 'Beton Pecah / Ambles'
  | 'Genangan & Drainase Rusak'
  | 'Longsor Bahu Jalan';

export type GeoSource = 'GPS Perangkat' | 'EXIF Foto' | 'Pin Peta Manual';

export interface RoadReport {
  id: string;
  ticketNumber: string;
  reporterName: string;
  reporterPhoneMasked?: string;
  kecamatan: string;
  desaKelurahan: string;
  addressDetail: string;
  roadSegment: string;
  damageType: DamageType;
  severity: SeverityLevel;
  description: string;
  lat: number;
  lng: number;
  geoAccuracyMeters?: number;
  geoSource: GeoSource;
  photoUrl: string;
  photoCapturedAt: string;
  status: ReportStatus;
  createdAt: string;
  upvotes: number;
  assignedNote?: string;
}

export type ProjectStatus =
  | 'Sedang Berjalan'
  | 'Dianggarkan 2026'
  | 'Proses Lelang'
  | 'Selesai';

export type WorkCategory =
  | 'Betonisasi (Rigid Pavement)'
  | 'Pengaspalan Hotmix (Overlay)'
  | 'Pelebaran Ruas Jalan'
  | 'Rehabilitasi & Drainase'
  | 'Jembatan & Oprit Jalan';

export type BudgetSource =
  | 'APBD Kab. Karawang TA 2026'
  | 'Banprov Jawa Barat 2026'
  | 'DAK Fisik Bidang Jalan'
  | 'APBN Inpres Jalan Daerah';

export interface RoadProject2026 {
  id: string;
  contractNumber: string;
  projectName: string;
  roadSegment: string;
  kecamatan: string;
  workCategory: WorkCategory;
  budgetSource: BudgetSource;
  budgetAmount: number;
  disbursedAmount: number;
  vendorName: string;
  supervisorConsultant: string;
  lengthMeters: number;
  widthMeters: number;
  startDate: string;
  targetEndDate: string;
  durationDays: number;
  physicalProgress: number;
  status: ProjectStatus;
  lat: number;
  lng: number;
  photoUrl: string;
  notes: string;
}

export interface KecamatanCoord {
  name: string;
  lat: number;
  lng: number;
  zone: 'Utara / Pesisir' | 'Tengah / Perkotaan' | 'Timur / Pantura' | 'Selatan / Industri & Bukit';
}
