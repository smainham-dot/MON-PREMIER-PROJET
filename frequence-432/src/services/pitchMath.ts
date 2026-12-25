/** Calculs de hauteur : fonctions pures, sans dépendance native. */
import type { ConversionMode, ConversionSettings } from '../types';

export interface PitchPlan {
  /** Rapport demandé : cible / source (432/440 = 0,981818…). */
  ratio: number;
  /** Fréquence d'échantillonnage passée à `asetrate` (FFmpeg exige un entier). */
  shiftedRate: number;
  /** Correction `atempo` qui annule exactement `asetrate`. */
  tempoCorrection: number;
  /** Écart théorique en cents. */
  cents: number;
  /** Erreur due à l'arrondi de `asetrate`, en cents (< 0,02 à 44,1 kHz). */
  roundingErrorCents: number;
}

export function ratioToCents(ratio: number): number {
  return 1200 * Math.log2(ratio);
}

export function planPitch(sourceHz: number, targetHz: number, sampleRate: number): PitchPlan {
  const ratio = targetHz / sourceHz;
  const shiftedRate = Math.round(sampleRate * ratio);
  const cents = ratioToCents(ratio);
  return {
    ratio,
    shiftedRate,
    tempoCorrection: sampleRate / shiftedRate,
    cents,
    roundingErrorCents: ratioToCents(shiftedRate / sampleRate) - cents,
  };
}

/** durée convertie = durée d'origine × ce facteur. */
export function durationFactor(
  mode: ConversionMode,
  settings: Pick<ConversionSettings, 'sourceHz' | 'targetHz'>,
): number {
  return mode === 'natural' ? settings.sourceHz / settings.targetHz : 1;
}

/** Accepte la virgule décimale ; renvoie null si la valeur est invalide ou hors bornes. */
export function parseHz(text: string, min: number, max: number): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return value >= min && value <= max ? value : null;
}
