import express from 'express';
import fs from 'fs';
import path from 'path';
import { INITIAL_PROJECTS_2026, INITIAL_REPORTS, KARAWANG_KECAMATAN } from '../data/karawangData';
import type { DamageType, GeoSource, RoadProject2026, RoadReport, SeverityLevel } from '../types';

interface DatabaseState {
  projects: RoadProject2026[];
  reports: RoadReport[];
}

function getStoragePaths() {
  const isVercel = Boolean(process.env.VERCEL);
  const dataDir = isVercel ? '/tmp/sijalan-karawang' : path.resolve(process.cwd(), 'data');
  const dbPath = path.resolve(dataDir, 'karawang-roads.json');
  return { dataDir, dbPath };
}

function ensureDatabase(): DatabaseState {
  const { dataDir, dbPath } = getStoragePaths();
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    if (!fs.existsSync(dbPath)) {
      const initial: DatabaseState = {
        projects: INITIAL_PROJECTS_2026,
        reports: INITIAL_REPORTS,
      };
      fs.writeFileSync(dbPath, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(dbPath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    return {
      projects:
        Array.isArray(parsed.projects) && parsed.projects.length > 0
          ? parsed.projects
          : INITIAL_PROJECTS_2026,
      reports: Array.isArray(parsed.reports) ? parsed.reports : INITIAL_REPORTS,
    };
  } catch {
    return {
      projects: INITIAL_PROJECTS_2026,
      reports: INITIAL_REPORTS,
    };
  }
}

function saveDatabase(state: DatabaseState): void {
  const { dataDir, dbPath } = getStoragePaths();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const tempPath = `${dbPath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tempPath, dbPath);
}

const VALID_KECAMATAN = new Set(KARAWANG_KECAMATAN.map((k) => k.name));
const VALID_SEVERITIES = new Set<SeverityLevel>(['Ringan', 'Sedang', 'Berat']);
const VALID_DAMAGE_TYPES = new Set<DamageType>([
  'Jalan Berlubang',
  'Aspal Mengelupas',
  'Beton Pecah / Ambles',
  'Genangan & Drainase Rusak',
  'Longsor Bahu Jalan',
]);
const VALID_GEO_SOURCES = new Set<GeoSource>(['GPS Perangkat', 'EXIF Foto', 'Pin Peta Manual']);

function maskPhone(rawPhone: string): string | undefined {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 8) return undefined;
  const prefix = digits.slice(0, 4);
  const suffix = digits.slice(-4);
  return `${prefix}-••••-${suffix}`;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

export function createApiRouter() {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/projects', (_req, res) => {
    const db = ensureDatabase();
    res.json({ projects: db.projects });
  });

  router.get('/reports', (_req, res) => {
    const db = ensureDatabase();
    const sorted = [...db.reports].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json({ reports: sorted });
  });

  router.post('/reports', (req, res) => {
    const body = req.body ?? {};

    const reporterName = sanitizeText(body.reporterName, 80);
    const kecamatan = sanitizeText(body.kecamatan, 60);
    const desaKelurahan = sanitizeText(body.desaKelurahan, 80);
    const addressDetail = sanitizeText(body.addressDetail, 240);
    const roadSegment = sanitizeText(body.roadSegment, 120);
    const description = sanitizeText(body.description, 600);
    const reporterPhone = sanitizeText(body.reporterPhone, 24);
    const damageType = body.damageType as DamageType;
    const severity = body.severity as SeverityLevel;
    const geoSource = body.geoSource as GeoSource;
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const geoAccuracyMeters =
      body.geoAccuracyMeters !== undefined && Number.isFinite(Number(body.geoAccuracyMeters))
        ? Math.max(1, Math.min(5000, Math.round(Number(body.geoAccuracyMeters))))
        : undefined;
    const photoUrl = typeof body.photoUrl === 'string' ? body.photoUrl.trim() : '';
    const photoCapturedAt = sanitizeText(body.photoCapturedAt, 40) || new Date().toISOString();

    if (reporterName.length < 3) {
      return res.status(400).json({ error: 'Nama pelapor minimal 3 karakter dan harus jelas.' });
    }
    if (!VALID_KECAMATAN.has(kecamatan)) {
      return res.status(400).json({ error: 'Kecamatan Kabupaten Karawang tidak valid.' });
    }
    if (addressDetail.length < 8) {
      return res.status(400).json({ error: 'Alamat lokasi jalan wajib diisi secara jelas.' });
    }
    if (!VALID_DAMAGE_TYPES.has(damageType)) {
      return res.status(400).json({ error: 'Jenis kerusakan tidak valid.' });
    }
    if (!VALID_SEVERITIES.has(severity)) {
      return res.status(400).json({ error: 'Tingkat kerusakan tidak valid.' });
    }
    if (!VALID_GEO_SOURCES.has(geoSource)) {
      return res.status(400).json({ error: 'Sumber koordinat geotagging tidak valid.' });
    }
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -6.75 ||
      lat > -5.9 ||
      lng < 107.0 ||
      lng > 107.75
    ) {
      return res.status(400).json({
        error: 'Koordinat geotagging harus berada di dalam wilayah Kabupaten Karawang.',
      });
    }
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photoUrl)) {
      return res.status(400).json({
        error: 'Foto bukti jalan rusak (JPEG/PNG/WebP) wajib dilampirkan.',
      });
    }
    if (photoUrl.length > 2_400_000) {
      return res.status(400).json({
        error: 'Ukuran foto terlalu besar setelah kompresi. Maksimal 1.5 MB.',
      });
    }

    const db = ensureDatabase();
    const nextNum = 101 + db.reports.length;
    const newReport: RoadReport = {
      id: `RPT-2026-${Date.now().toString().slice(-6)}`,
      ticketNumber: `ADU-KRW-260${nextNum}`,
      reporterName,
      reporterPhoneMasked: reporterPhone ? maskPhone(reporterPhone) : undefined,
      kecamatan,
      desaKelurahan: desaKelurahan || kecamatan,
      addressDetail,
      roadSegment: roadSegment || addressDetail.slice(0, 60),
      damageType,
      severity,
      description: description || `${damageType} tingkat ${severity.toLowerCase()} dilaporkan warga.`,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      geoAccuracyMeters,
      geoSource,
      photoUrl,
      photoCapturedAt,
      status: 'Menunggu Verifikasi',
      createdAt: new Date().toISOString(),
      upvotes: 1,
    };

    db.reports.unshift(newReport);
    saveDatabase(db);

    return res.status(201).json({ report: newReport });
  });

  router.post('/reports/:id/upvote', (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const db = ensureDatabase();
    const target = db.reports.find((r) => r.id === id);
    if (!target) {
      return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
    }
    target.upvotes += 1;
    saveDatabase(db);
    return res.json({ report: target });
  });

  return router;
}
