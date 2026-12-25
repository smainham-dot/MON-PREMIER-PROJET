/** Construction des arguments FFmpeg : fonctions pures, testées avec un vrai FFmpeg. */
import type { AudioMetadata, ConversionSettings, OutputFormat } from '../types';
import { planPitch } from './pitchMath.ts';

const SOXR = 'resampler=soxr:precision=28';

/** MP3 à 320 kbps n'existe qu'entre 32 et 48 kHz ; l'AAC est aussi limité à 48 kHz ici. */
export function outputSampleRate(format: OutputFormat, sampleRate: number): number {
  if (format === 'wav16' || format === 'wav24') return sampleRate;
  if (sampleRate > 48000) return sampleRate % 44100 === 0 ? 44100 : 48000;
  if (sampleRate === 32000 || sampleRate === 44100 || sampleRate === 48000) return sampleRate;
  return 44100;
}

export function buildFilterChain(settings: ConversionSettings, sampleRate: number): string {
  const { shiftedRate, tempoCorrection } = planPitch(
    settings.sourceHz,
    settings.targetHz,
    sampleRate,
  );

  // Garantit le débit supposé par `asetrate` : certains AAC (SBR) annoncent un taux
  // différent de celui réellement décodé. Sans effet quand les deux coïncident.
  const filters = [`aresample=${sampleRate}`];

  const resample = `aresample=${outputSampleRate(settings.format, sampleRate)}:${SOXR}`;

  if (settings.mode === 'natural') {
    filters.push(`asetrate=${shiftedRate}`, resample);
  } else {
    // `atempo` doit rester après soxr : dans l'ordre inverse, FFmpeg 6 se bloque en fin de flux.
    filters.push(`asetrate=${shiftedRate}`, resample, `atempo=${tempoCorrection.toFixed(10)}`);
  }

  // Le passage en 16 bits est tramé pour éviter la distorsion de quantification.
  if (settings.format === 'wav16') filters.push('aresample=osf=s16:dither_method=triangular');
  return filters.join(',');
}

function codecArguments(format: OutputFormat): string[] {
  switch (format) {
    case 'mp3':
      return ['-c:a', 'libmp3lame', '-b:a', '320k', '-id3v2_version', '3'];
    case 'm4a':
      return ['-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart'];
    case 'wav16':
      return ['-c:a', 'pcm_s16le'];
    case 'wav24':
      return ['-c:a', 'pcm_s24le'];
  }
}

export function buildConversionArguments(options: {
  input: string;
  output: string;
  metadata: AudioMetadata;
  settings: ConversionSettings;
}): string[] {
  const { input, output, metadata, settings } = options;
  const compressed = settings.format === 'mp3' || settings.format === 'm4a';
  const keepCover = compressed && metadata.hasCover;

  return [
    '-hide_banner',
    '-y',
    '-stats_period', '0.2',
    '-i', input,
    '-map', '0:a:0',
    ...(keepCover ? ['-map', '0:v:0', '-c:v', 'copy', '-disposition:v:0', 'attached_pic'] : []),
    '-map_metadata', '0',
    '-af', buildFilterChain(settings, metadata.sampleRate),
    ...codecArguments(settings.format),
    ...(compressed && metadata.channels > 2 ? ['-ac', '2'] : []),
    output,
  ];
}

export const WAVEFORM_RATE = 200;

/** Enveloppe du signal : redressement puis réduction à 200 mesures/s, en PCM 16 bits. */
export function buildWaveformArguments(input: string, output: string): string[] {
  return [
    '-hide_banner', '-y',
    '-i', input,
    '-map', '0:a:0',
    '-af', `aformat=sample_fmts=fltp:channel_layouts=mono,aeval=abs(val(0)):c=same,aresample=${WAVEFORM_RATE}`,
    '-c:a', 'pcm_s16le', '-f', 's16le',
    output,
  ];
}

/** Copie AAC pour l'écoute, quand le système ne sait pas lire le format importé. */
export function buildPlaybackProxyArguments(input: string, output: string): string[] {
  return ['-hide_banner', '-y', '-i', input, '-map', '0:a:0', '-c:a', 'aac', '-b:a', '256k', '-ac', '2', output];
}

/** Réduit l'enveloppe PCM à `barCount` barres normalisées entre 0 et 1. */
export function envelopeToBars(bytes: Uint8Array, barCount: number): number[] {
  const samples = Math.floor(bytes.byteLength / 2);
  if (samples === 0) return new Array<number>(barCount).fill(0);

  const view = new DataView(bytes.buffer, bytes.byteOffset, samples * 2);
  const bars: number[] = [];
  for (let bar = 0; bar < barCount; bar += 1) {
    const start = Math.min(samples - 1, Math.floor((bar * samples) / barCount));
    const end = Math.max(start + 1, Math.floor(((bar + 1) * samples) / barCount));
    let sum = 0;
    for (let i = start; i < end; i += 1) sum += Math.max(0, view.getInt16(i * 2, true));
    bars.push(sum / (end - start));
  }
  const peak = bars.reduce((max, value) => Math.max(max, value), 0);
  return peak === 0 ? bars : bars.map((value) => value / peak);
}
