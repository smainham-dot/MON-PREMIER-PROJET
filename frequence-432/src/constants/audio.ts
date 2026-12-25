import type { ConversionMode, ConversionSettings, OutputFormat } from '../types';

export const DEFAULT_SETTINGS: ConversionSettings = {
  sourceHz: 440,
  targetHz: 432,
  mode: 'natural',
  format: 'mp3',
};

/** Ces bornes gardent le rapport cible/source entre 0,5 et 2 (limite d'un seul `atempo`). */
export const MIN_HZ = 300;
export const MAX_HZ = 600;

export const TARGET_PRESETS = [432, 528, 444, 396] as const;
export const SOURCE_PRESETS = [440, 442, 432] as const;

export const FORMATS: Record<
  OutputFormat,
  { label: string; detail: string; extension: string; mimeType: string; uti: string }
> = {
  mp3: {
    label: 'MP3',
    detail: '320 kbps',
    extension: 'mp3',
    mimeType: 'audio/mpeg',
    uti: 'public.mp3',
  },
  m4a: {
    label: 'M4A',
    detail: 'AAC 256',
    extension: 'm4a',
    mimeType: 'audio/mp4',
    uti: 'public.mpeg-4-audio',
  },
  wav16: {
    label: 'WAV',
    detail: '16 bits',
    extension: 'wav',
    mimeType: 'audio/wav',
    uti: 'com.microsoft.waveform-audio',
  },
  wav24: {
    label: 'WAV',
    detail: '24 bits',
    extension: 'wav',
    mimeType: 'audio/wav',
    uti: 'com.microsoft.waveform-audio',
  },
};

export const MODES: Record<ConversionMode, { label: string; summary: string }> = {
  natural: {
    label: 'Naturel',
    summary: 'Rééchantillonnage pur, sans artefact. Le tempo suit la hauteur.',
  },
  tempo: {
    label: 'Tempo préservé',
    summary: 'Durée et tempo d’origine. Traitement plus lourd, légère coloration possible.',
  },
};

export const SUPPORTED_EXTENSIONS = ['mp3', 'wav', 'm4a', 'flac', 'ogg'] as const;
