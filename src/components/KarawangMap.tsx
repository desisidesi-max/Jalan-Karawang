import React, { useMemo, useRef, useState } from 'react';
import { LocateFixed, Minus, Plus, RotateCcw } from 'lucide-react';
import { KARAWANG_KECAMATAN } from '../data/karawangData';
import type { RoadProject2026, RoadReport } from '../types';
import { formatCoords, formatRupiahCompact } from '../utils/formatters';

interface KarawangMapProps {
  reports: RoadReport[];
  projects: RoadProject2026[];
  selectedItem?: { type: 'report' | 'project'; id: string } | null;
  onSelectReport?: (report: RoadReport) => void;
  onSelectProject?: (project: RoadProject2026) => void;
  pickerMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number; nearestKecamatan: string }) => void;
  heightClass?: string;
}

const BOUNDS = {
  minLat: -6.58,
  maxLat: -5.99,
  minLng: 107.06,
  maxLng: 107.62,
};

const VIEW_W = 860;
const VIEW_H = 740;

export function latLngToSvg(lat: number, lng: number): { x: number; y: number } {
  const xRatio = (lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng);
  const yRatio = (BOUNDS.maxLat - lat) / (BOUNDS.maxLat - BOUNDS.minLat);
  return {
    x: Number((xRatio * VIEW_W).toFixed(2)),
    y: Number((yRatio * VIEW_H).toFixed(2)),
  };
}

export function svgToLatLng(x: number, y: number): { lat: number; lng: number } {
  const lng = BOUNDS.minLng + (x / VIEW_W) * (BOUNDS.maxLng - BOUNDS.minLng);
  const lat = BOUNDS.maxLat - (y / VIEW_H) * (BOUNDS.maxLat - BOUNDS.minLat);
  return {
    lat: Number(Math.max(BOUNDS.minLat, Math.min(BOUNDS.maxLat, lat)).toFixed(6)),
    lng: Number(Math.max(BOUNDS.minLng, Math.min(BOUNDS.maxLng, lng)).toFixed(6)),
  };
}

export function findNearestKecamatan(lat: number, lng: number): string {
  let best = KARAWANG_KECAMATAN[0].name;
  let bestDist = Infinity;
  for (const k of KARAWANG_KECAMATAN) {
    const d = (k.lat - lat) ** 2 + (k.lng - lng) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = k.name;
    }
  }
  return best;
}

// Simplified accurate geospatial boundary of Kabupaten Karawang converted from lat/lng
const KARAWANG_BOUNDARY_COORDS: [number, number][] = [
  [-6.04, 107.11], // Pakisjaya NW coast
  [-6.05, 107.19], // Batujaya coast
  [-6.06, 107.29], // Tirtajaya coast
  [-6.07, 107.37], // Cibuaya coast
  [-6.12, 107.42], // Pedes / Cilebar coast
  [-6.18, 107.47], // Tempuran coast
  [-6.21, 107.55], // Cilamaya Kulon coast
  [-6.23, 107.60], // Cilamaya Wetan NE tip
  [-6.31, 107.56], // Banyusari east border
  [-6.37, 107.55], // Jatisari east border
  [-6.42, 107.50], // Kotabaru / Cikampek east
  [-6.44, 107.44], // Cikampek south
  [-6.44, 107.35], // Ciampel south
  [-6.56, 107.26], // Tegalwaru SE tip
  [-6.55, 107.18], // Tegalwaru SW
  [-6.46, 107.19], // Pangkalan west
  [-6.37, 107.20], // Telukjambe Barat (Citarum)
  [-6.30, 107.25], // Karawang Barat (Citarum)
  [-6.20, 107.27], // Kutawaluya / Rengasdengklok west
  [-6.14, 107.22], // Batujaya south
  [-6.08, 107.10], // Pakisjaya west
];

const ARTERIAL_ROADS: { name: string; points: [number, number][]; kind: 'tol' | 'arteri' }[] = [
  {
    name: 'Tol Jakarta–Cikampek',
    kind: 'tol',
    points: [
      [-6.355, 107.21],
      [-6.365, 107.28],
      [-6.378, 107.35],
      [-6.405, 107.42],
      [-6.418, 107.48],
    ],
  },
  {
    name: 'Jl. Raya Pantura (Kosambi–Cikampek–Jatisari)',
    kind: 'arteri',
    points: [
      [-6.298, 107.26],
      [-6.308, 107.31],
      [-6.342, 107.37],
      [-6.378, 107.41],
      [-6.412, 107.46],
      [-6.395, 107.49],
      [-6.362, 107.53],
    ],
  },
  {
    name: 'Koridor Utara (Karawang–Rengasdengklok–Batujaya–Pakisjaya)',
    kind: 'arteri',
    points: [
      [-6.306, 107.297],
      [-6.245, 107.302],
      [-6.159, 107.295],
      [-6.115, 107.23],
      [-6.086, 107.181],
      [-6.06, 107.119],
    ],
  },
  {
    name: 'Koridor Pesisir (Rengasdengklok–Pedes–Cilamaya)',
    kind: 'arteri',
    points: [
      [-6.159, 107.295],
      [-6.144, 107.369],
      [-6.208, 107.458],
      [-6.245, 107.511],
      [-6.246, 107.572],
    ],
  },
  {
    name: 'Koridor Selatan (Telukjambe–Pangkalan–Tegalwaru)',
    kind: 'arteri',
    points: [
      [-6.329, 107.292],
      [-6.37, 107.25],
      [-6.469, 107.229],
      [-6.53, 107.212],
    ],
  },
];

export const KarawangMap: React.FC<KarawangMapProps> = ({
  reports,
  projects,
  selectedItem,
  onSelectReport,
  onSelectProject,
  pickerMode = false,
  pickedCoords = null,
  onPickCoords,
  heightClass = 'h-[480px] lg:h-[560px]',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [layer, setLayer] = useState<'all' | 'reports' | 'projects'>('all');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    title: string;
    subtitle: string;
    meta: string;
  } | null>(null);

  const boundaryPath = useMemo(() => {
    return (
      KARAWANG_BOUNDARY_COORDS.map(([lat, lng], idx) => {
        const pt = latLngToSvg(lat, lng);
        return `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`;
      }).join(' ') + ' Z'
    );
  }, []);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!pickerMode || !onPickCoords || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const viewBoxW = VIEW_W / zoom;
    const viewBoxH = VIEW_H / zoom;
    const viewBoxX = (VIEW_W - viewBoxW) / 2 - pan.x;
    const viewBoxY = (VIEW_H - viewBoxH) / 2 - pan.y;

    const svgX = viewBoxX + ((e.clientX - rect.left) / rect.width) * viewBoxW;
    const svgY = viewBoxY + ((e.clientY - rect.top) / rect.height) * viewBoxH;
    const { lat, lng } = svgToLatLng(svgX, svgY);
    const nearestKecamatan = findNearestKecamatan(lat, lng);
    onPickCoords({ lat, lng, nearestKecamatan });
  };

  const viewBoxW = VIEW_W / zoom;
  const viewBoxH = VIEW_H / zoom;
  const viewBoxX = (VIEW_W - viewBoxW) / 2 - pan.x;
  const viewBoxY = (VIEW_H - viewBoxH) / 2 - pan.y;

  const pickedPt = pickedCoords ? latLngToSvg(pickedCoords.lat, pickedCoords.lng) : null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
      {/* Map Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
        {!pickerMode ? (
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setLayer('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                layer === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua ({reports.length + projects.length})
            </button>
            <button
              type="button"
              onClick={() => setLayer('reports')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                layer === 'reports' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Laporan Warga ({reports.length})
            </button>
            <button
              type="button"
              onClick={() => setLayer('projects')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                layer === 'projects' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Proyek 2026 ({projects.length})
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-slate-700 font-medium">
            <LocateFixed className="w-4 h-4 text-teal-700 shrink-0" />
            <span>Klik langsung di peta untuk menentukan koordinat titik jalan rusak</span>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.8, Number((z + 0.3).toFixed(2))))}
            aria-label="Perbesar peta"
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.3).toFixed(2))))}
            aria-label="Perkecil peta"
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            aria-label="Reset tampilan peta"
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive SVG Geospatial Canvas */}
      <div className={`relative w-full ${heightClass} bg-[#EBF3F5] select-none overflow-hidden`}>
        <svg
          ref={svgRef}
          viewBox={`${viewBoxX} ${viewBoxY} ${viewBoxW} ${viewBoxH}`}
          onClick={handleSvgClick}
          onMouseDown={(e) => {
            if (pickerMode) return;
            setDragging({ startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y });
          }}
          onMouseMove={(e) => {
            if (!dragging) return;
            const dx = ((e.clientX - dragging.startX) / zoom) * 0.85;
            const dy = ((e.clientY - dragging.startY) / zoom) * 0.85;
            setPan({
              x: Math.max(-240, Math.min(240, dragging.origX + dx)),
              y: Math.max(-220, Math.min(220, dragging.origY + dy)),
            });
          }}
          onMouseUp={() => setDragging(null)}
          onMouseLeave={() => {
            setDragging(null);
            setHoverInfo(null);
          }}
          className={`w-full h-full ${pickerMode ? 'cursor-crosshair' : dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        >
          <defs>
            <pattern id="grid-karawang" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#CBD5E1" strokeWidth="0.5" strokeOpacity="0.45" />
            </pattern>
          </defs>

          {/* Sea / Background Grid */}
          <rect x="-300" y="-300" width="1500" height="1400" fill="#E2EEF2" />
          <rect x="-300" y="-300" width="1500" height="1400" fill="url(#grid-karawang)" />

          {/* Laut Jawa Label */}
          <text
            x="510"
            y="62"
            textAnchor="middle"
            className="fill-sky-700/50 text-[13px] font-semibold tracking-widest uppercase pointer-events-none"
          >
            LAUT JAWA
          </text>

          {/* Surrounding Regions Hint */}
          <text x="145" y="450" className="fill-slate-400 text-[11px] pointer-events-none">
            Kab. Bekasi
          </text>
          <text x="755" y="460" className="fill-slate-400 text-[11px] pointer-events-none">
            Kab. Subang
          </text>
          <text x="530" y="685" className="fill-slate-400 text-[11px] pointer-events-none">
            Kab. Purwakarta
          </text>

          {/* Kabupaten Karawang Landmass */}
          <path
            d={boundaryPath}
            fill="#F8FAFC"
            stroke="#94A3B8"
            strokeWidth={1.6 / zoom}
            strokeLinejoin="round"
          />

          {/* Sungai Citarum / Tarum Irrigation Lines */}
          <path
            d={`M ${latLngToSvg(-6.54, 107.20).x} ${latLngToSvg(-6.54, 107.20).y}
                Q ${latLngToSvg(-6.34, 107.24).x} ${latLngToSvg(-6.34, 107.24).y},
                  ${latLngToSvg(-6.18, 107.26).x} ${latLngToSvg(-6.18, 107.26).y}
                T ${latLngToSvg(-6.05, 107.11).x} ${latLngToSvg(-6.05, 107.11).y}`}
            fill="none"
            stroke="#7DD3FC"
            strokeWidth={2.5 / zoom}
            strokeOpacity="0.65"
          />

          {/* Major Road Corridors */}
          {ARTERIAL_ROADS.map((road) => {
            const d = road.points
              .map(([lat, lng], idx) => {
                const pt = latLngToSvg(lat, lng);
                return `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`;
              })
              .join(' ');
            return (
              <path
                key={road.name}
                d={d}
                fill="none"
                stroke={road.kind === 'tol' ? '#F59E0B' : '#CBD5E1'}
                strokeWidth={(road.kind === 'tol' ? 2.8 : 1.9) / zoom}
                strokeDasharray={road.kind === 'tol' ? '6 4' : undefined}
                strokeLinecap="round"
              />
            );
          })}

          {/* 30 Kecamatan Anchor Labels */}
          {KARAWANG_KECAMATAN.map((kec) => {
            const pt = latLngToSvg(kec.lat, kec.lng);
            return (
              <g key={kec.name} className="pointer-events-none">
                <circle cx={pt.x} cy={pt.y} r={2 / zoom} fill="#94A3B8" opacity="0.6" />
                <text
                  x={pt.x}
                  y={pt.y - 5 / zoom}
                  textAnchor="middle"
                  style={{ fontSize: `${Math.max(8, 9.5 / Math.sqrt(zoom))}px` }}
                  className="fill-slate-500 font-medium"
                >
                  {kec.name}
                </text>
              </g>
            );
          })}

          {/* Road Projects 2026 Markers (Squares/Diamonds) */}
          {!pickerMode &&
            (layer === 'all' || layer === 'projects') &&
            projects.map((project) => {
              const pt = latLngToSvg(project.lat, project.lng);
              const isSelected = selectedItem?.type === 'project' && selectedItem.id === project.id;
              const fill =
                project.status === 'Selesai'
                  ? '#16A34A'
                  : project.status === 'Sedang Berjalan'
                  ? '#0F766E'
                  : '#D97706';
              const size = (isSelected ? 12 : 9) / zoom;

              return (
                <g
                  key={project.id}
                  transform={`translate(${pt.x}, ${pt.y})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectProject?.(project);
                  }}
                  onMouseEnter={() =>
                    setHoverInfo({
                      x: pt.x,
                      y: pt.y,
                      title: project.projectName,
                      subtitle: `Kec. ${project.kecamatan} · ${project.status} (${project.physicalProgress}%)`,
                      meta: `${formatRupiahCompact(project.budgetAmount)} · ${project.vendorName}`,
                    })
                  }
                  onMouseLeave={() => setHoverInfo(null)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <circle r={15 / zoom} fill={fill} fillOpacity="0.18" stroke={fill} strokeWidth={1.5 / zoom} />
                  )}
                  <rect
                    x={-size / 2}
                    y={-size / 2}
                    width={size}
                    height={size}
                    rx={2 / zoom}
                    fill={fill}
                    stroke="#FFFFFF"
                    strokeWidth={1.5 / zoom}
                  />
                </g>
              );
            })}

          {/* Citizen Damage Report Markers (Circles) */}
          {!pickerMode &&
            (layer === 'all' || layer === 'reports') &&
            reports.map((report) => {
              const pt = latLngToSvg(report.lat, report.lng);
              const isSelected = selectedItem?.type === 'report' && selectedItem.id === report.id;
              const fill =
                report.status === 'Selesai Diperbaiki'
                  ? '#16A34A'
                  : report.severity === 'Berat'
                  ? '#DC2626'
                  : report.severity === 'Sedang'
                  ? '#EA580C'
                  : '#D97706';
              const r = (isSelected ? 8 : 6) / zoom;

              return (
                <g
                  key={report.id}
                  transform={`translate(${pt.x}, ${pt.y})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectReport?.(report);
                  }}
                  onMouseEnter={() =>
                    setHoverInfo({
                      x: pt.x,
                      y: pt.y,
                      title: `${report.damageType} (${report.severity})`,
                      subtitle: `Kec. ${report.kecamatan} · ${report.status}`,
                      meta: `${report.roadSegment} · ${formatCoords(report.lat, report.lng)}`,
                    })
                  }
                  onMouseLeave={() => setHoverInfo(null)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <circle r={14 / zoom} fill={fill} fillOpacity="0.2" stroke={fill} strokeWidth={1.5 / zoom} />
                  )}
                  <circle r={r} fill={fill} stroke="#FFFFFF" strokeWidth={1.6 / zoom} />
                </g>
              );
            })}

          {/* Picker Pin */}
          {pickerMode && pickedPt && (
            <g transform={`translate(${pickedPt.x}, ${pickedPt.y})`} className="pointer-events-none">
              <circle r={16 / zoom} fill="#0F766E" fillOpacity="0.18" />
              <circle r={7 / zoom} fill="#0F766E" stroke="#FFFFFF" strokeWidth={2 / zoom} />
            </g>
          )}
        </svg>

        {/* Hover Tooltip */}
        {hoverInfo && !pickerMode && (
          <div className="pointer-events-none absolute top-3 left-3 max-w-xs bg-slate-900/95 text-white px-3.5 py-2.5 rounded-lg shadow-lg text-xs border border-slate-700/80">
            <p className="font-semibold text-white leading-snug">{hoverInfo.title}</p>
            <p className="text-teal-300 mt-0.5">{hoverInfo.subtitle}</p>
            <p className="text-slate-300 mt-1 font-mono text-[11px]">{hoverInfo.meta}</p>
          </div>
        )}

        {/* Map Legend */}
        {!pickerMode && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
              Rusak Berat (Warga)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-600 inline-block" />
              Rusak Sedang/Ringan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
              Proyek Berjalan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" />
              Lelang / Dianggarkan 2026
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-green-600 inline-block" />
              Selesai
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
