import { FORMATS } from '../constants/audio.ts';
import type { AudioMetadata, ConversionSettings } from '../types';
import { outputSampleRate } from './ffmpegCommand.ts';
import { durationFactor } from './pitchMath.ts';

export function baseName(fileName: string): string {
  return fileName.replace(/\.[a-z0-9]{1,5}$/i, '');
}

/** « Mon titre (432 Hz).mp3 », sans caractère refusé par Android, iOS ou les clés USB. */
export function buildOutputName(sourceName: string, settings: ConversionSettings): string {
  const cleaned = baseName(sourceName)
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f"*/:<>?\\|%#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  // La limite des systèmes de fichiers est de 255 octets, suffixe compris ; un caractère en occupe jusqu’à 4.
  const stem = Array.from(cleaned || 'Audio').slice(0, 58).join('').trim();
  return `${stem} (${settings.targetHz} Hz).${FORMATS[settings.format].extension}`;
}

/** Taille approximative du fichier produit, en octets. */
export function estimateOutputBytes(metadata: AudioMetadata, settings: ConversionSettings): number {
  const seconds = metadata.duration * durationFactor(settings.mode, settings);
  switch (settings.format) {
    case 'mp3':
      return (seconds * 320_000) / 8;
    case 'm4a':
      return (seconds * 256_000) / 8;
    case 'wav16':
    case 'wav24': {
      const bytesPerSample = settings.format === 'wav16' ? 2 : 3;
      return (
        seconds * outputSampleRate(settings.format, metadata.sampleRate) * metadata.channels * bytesPerSample
      );
    }
  }
}
