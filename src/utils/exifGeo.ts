export interface ExtractedPhotoMeta {
  lat?: number;
  lng?: number;
  capturedAt?: string;
}

function readString(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    const code = view.getUint8(offset + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number {
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  return den === 0 ? 0 : num / den;
}

function dmsToDecimal(deg: number, min: number, sec: number, ref: string): number {
  const sign = ref === 'S' || ref === 'W' ? -1 : 1;
  return sign * (deg + min / 60 + sec / 3600);
}

export async function extractExifGpsAndTime(file: File): Promise<ExtractedPhotoMeta> {
  try {
    const slice = file.slice(0, 128 * 1024);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);

    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return {};
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;
      if (marker === 0xffe1) {
        const header = readString(view, offset + 2, 4);
        if (header === 'Exif') {
          const tiffOffset = offset + 8;
          const endianMarker = view.getUint16(tiffOffset, false);
          const littleEndian = endianMarker === 0x4949;
          const firstIfdOffset = view.getUint32(tiffOffset + 4, littleEndian);
          const ifd0Start = tiffOffset + firstIfdOffset;

          if (ifd0Start + 2 > view.byteLength) return {};
          const entryCount = view.getUint16(ifd0Start, littleEndian);

          let gpsIfdOffset = 0;
          let exifIfdOffset = 0;

          for (let i = 0; i < entryCount; i++) {
            const entry = ifd0Start + 2 + i * 12;
            if (entry + 12 > view.byteLength) break;
            const tag = view.getUint16(entry, littleEndian);
            if (tag === 0x8825) {
              gpsIfdOffset = tiffOffset + view.getUint32(entry + 8, littleEndian);
            } else if (tag === 0x8769) {
              exifIfdOffset = tiffOffset + view.getUint32(entry + 8, littleEndian);
            }
          }

          let capturedAt: string | undefined;
          if (exifIfdOffset > 0 && exifIfdOffset + 2 < view.byteLength) {
            const exifCount = view.getUint16(exifIfdOffset, littleEndian);
            for (let i = 0; i < exifCount; i++) {
              const entry = exifIfdOffset + 2 + i * 12;
              if (entry + 12 > view.byteLength) break;
              const tag = view.getUint16(entry, littleEndian);
              if (tag === 0x9003) {
                const strOffset = tiffOffset + view.getUint32(entry + 8, littleEndian);
                if (strOffset + 19 <= view.byteLength) {
                  const raw = readString(view, strOffset, 19);
                  const isoCandidate = raw.replace(/^(\d{4}):(\d{2}):(\d{2}) /, '$1-$2-$3T');
                  if (!Number.isNaN(new Date(isoCandidate).getTime())) {
                    capturedAt = isoCandidate;
                  }
                }
              }
            }
          }

          let latRef = 'S';
          let lngRef = 'E';
          let latVals: number[] | null = null;
          let lngVals: number[] | null = null;

          if (gpsIfdOffset > 0 && gpsIfdOffset + 2 < view.byteLength) {
            const gpsCount = view.getUint16(gpsIfdOffset, littleEndian);
            for (let i = 0; i < gpsCount; i++) {
              const entry = gpsIfdOffset + 2 + i * 12;
              if (entry + 12 > view.byteLength) break;
              const tag = view.getUint16(entry, littleEndian);
              const valOffset = tiffOffset + view.getUint32(entry + 8, littleEndian);

              if (tag === 1) {
                latRef = String.fromCharCode(view.getUint8(entry + 8));
              } else if (tag === 3) {
                lngRef = String.fromCharCode(view.getUint8(entry + 8));
              } else if (tag === 2 && valOffset + 24 <= view.byteLength) {
                latVals = [
                  readRational(view, valOffset, littleEndian),
                  readRational(view, valOffset + 8, littleEndian),
                  readRational(view, valOffset + 16, littleEndian),
                ];
              } else if (tag === 4 && valOffset + 24 <= view.byteLength) {
                lngVals = [
                  readRational(view, valOffset, littleEndian),
                  readRational(view, valOffset + 8, littleEndian),
                  readRational(view, valOffset + 16, littleEndian),
                ];
              }
            }
          }

          if (latVals && lngVals) {
            const lat = dmsToDecimal(latVals[0], latVals[1], latVals[2], latRef);
            const lng = dmsToDecimal(lngVals[0], lngVals[1], lngVals[2], lngRef);
            if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) > 0.01) {
              return { lat, lng, capturedAt };
            }
          }
          return { capturedAt };
        }
      }
      if ((marker & 0xff00) !== 0xff00) break;
      const segSize = view.getUint16(offset, false);
      offset += segSize;
    }
  } catch {
    return {};
  }
  return {};
}

export interface GeoStampOptions {
  lat: number;
  lng: number;
  kecamatan: string;
  address: string;
  capturedAt: string;
  stampWatermark: boolean;
}

export async function processAndCompressPhoto(
  file: File,
  options: GeoStampOptions
): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file foto.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Format gambar tidak dapat dimuat.'));
    el.src = dataUrl;
  });

  const maxW = 1200;
  const scale = img.width > maxW ? maxW / img.width : 1;
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pemrosesan gambar.');
  }

  ctx.drawImage(img, 0, 0, width, height);

  if (options.stampWatermark) {
    const barHeight = Math.max(66, Math.round(height * 0.12));
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fillRect(0, height - barHeight, width, barHeight);

    const padX = Math.max(16, Math.round(width * 0.025));
    const fontSizeMain = Math.max(13, Math.round(width * 0.018));
    const fontSizeSub = Math.max(11, Math.round(width * 0.014));

    ctx.fillStyle = '#5EEAD4';
    ctx.font = `600 ${fontSizeSub}px "JetBrains Mono", monospace`;
    ctx.fillText(
      `GEOTAG VERIFIED · ${options.lat.toFixed(6)}, ${options.lng.toFixed(6)}`,
      padX,
      height - barHeight + Math.round(barHeight * 0.34)
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${fontSizeMain}px "Plus Jakarta Sans", sans-serif`;
    const locLine = `${options.kecamatan ? `Kec. ${options.kecamatan} — ` : ''}${
      options.address || 'Kabupaten Karawang'
    }`.slice(0, 74);
    ctx.fillText(locLine, padX, height - barHeight + Math.round(barHeight * 0.64));

    ctx.fillStyle = '#CBD5E1';
    ctx.font = `400 ${fontSizeSub}px "DM Sans", sans-serif`;
    const dateText = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(options.capturedAt));
    ctx.fillText(
      `SiJalan Karawang · ${dateText} WIB`,
      padX,
      height - barHeight + Math.round(barHeight * 0.88)
    );
  }

  return canvas.toDataURL('image/jpeg', 0.82);
}
