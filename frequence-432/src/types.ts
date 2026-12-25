export type ConversionMode = 'natural' | 'tempo';

export type OutputFormat = 'mp3' | 'wav16' | 'wav24' | 'm4a';

export interface ConversionSettings {
  sourceHz: number;
  targetHz: number;
  mode: ConversionMode;
  format: OutputFormat;
}

export interface AudioMetadata {
  /** Secondes. */
  duration: number;
  sampleRate: number;
  channels: number;
  codec: string;
  /** kbit/s, si connu. */
  bitrateKbps?: number;
  /** Pochette intégrée réutilisable telle quelle (JPEG ou PNG). */
  hasCover: boolean;
}

export interface ConversionResult {
  /** Copie de travail (cache) : écoute A/B et partage. */
  uri: string;
  fileName: string;
  /** Emplacement lisible par l'utilisateur, ex. « Musique › 432 Hz ». */
  savedTo: string;
  duration: number;
  settings: ConversionSettings;
}

export type TrackStatus =
  | 'analyzing'
  | 'ready'
  | 'queued'
  | 'converting'
  | 'done'
  | 'error';

export interface Track {
  id: string;
  name: string;
  /** Fichier importé, copié dans le cache. */
  uri: string;
  /** Version lisible par le lecteur (diffère de `uri` pour l'OGG sur iOS). */
  playbackUri: string | null;
  status: TrackStatus;
  metadata?: AudioMetadata;
  waveform?: number[];
  /** 0 à 1 pendant la conversion. */
  progress: number;
  result?: ConversionResult;
  error?: string;
}
