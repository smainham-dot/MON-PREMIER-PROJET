import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  type AudioPlayer,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

export type Side = 'original' | 'converted';

const PLAYER_OPTIONS = { updateInterval: 100, keepAudioSessionActive: true };
const SWITCH_TIMEOUT_MS = 600;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Attend que le lecteur produise réellement du son : `seekTo` peut rendre la main avant. */
async function waitUntilAdvancing(player: AudioPlayer, from: number): Promise<boolean> {
  const deadline = Date.now() + SWITCH_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (player.playing && player.currentTime > from + 0.01) return true;
    await pause(10);
  }
  return false;
}

/**
 * Lecture A/B avec un lecteur par version. À la bascule, la version cible démarre
 * en sourdine au même instant musical ; les volumes ne s'échangent qu'une fois
 * qu'elle joue, si bien que le son ne s'interrompt pas.
 */
export function useABPlayer(options: {
  originalUri: string | null;
  convertedUri: string | null;
  /** Durée convertie / durée d'origine (1,0185 en mode naturel, 1 en tempo préservé). */
  timeScale: number;
}) {
  const { originalUri, convertedUri, timeScale } = options;
  const original = useAudioPlayer(originalUri, PLAYER_OPTIONS);
  const converted = useAudioPlayer(convertedUri, PLAYER_OPTIONS);
  const originalStatus = useAudioPlayerStatus(original);
  const convertedStatus = useAudioPlayerStatus(converted);

  const [selected, setSelected] = useState<Side>('original');
  const switching = useRef(false);
  /** Retard mesuré au démarrage du lecteur cible, compensé à la bascule suivante. */
  const lead = useRef(0.05);

  // Sans version convertie (autre piste, reconversion), on revient à l'original.
  const side: Side = convertedUri ? selected : 'original';
  const active = side === 'original' ? original : converted;
  const status = side === 'original' ? originalStatus : convertedStatus;

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' }).catch((error) =>
      console.warn('Mode audio non appliqué', error),
    );
  }, []);

  useEffect(() => {
    setSelected('original');
  }, [originalUri]);

  useEffect(() => {
    original.volume = side === 'original' ? 1 : 0;
    converted.volume = side === 'converted' ? 1 : 0;
    // Une nouvelle instance de lecteur démarre à plein volume : on réapplique le choix.
  }, [original, converted, side]);

  const play = useCallback(async () => {
    if (active.duration > 0 && active.currentTime >= active.duration - 0.05) {
      await active.seekTo(0);
    }
    active.play();
  }, [active]);

  const togglePlayback = useCallback(() => {
    if (active.playing) active.pause();
    else void play();
  }, [active, play]);

  /** `fraction` entre 0 et 1. */
  const seek = useCallback(
    (fraction: number) => {
      const target = Math.min(1, Math.max(0, fraction)) * active.duration;
      if (Number.isFinite(target)) void active.seekTo(target);
    },
    [active],
  );

  const select = useCallback(
    async (next: Side) => {
      if (next === side || switching.current || (next === 'converted' && !convertedUri)) return;
      switching.current = true;
      const from = side === 'original' ? original : converted;
      const to = next === 'original' ? original : converted;
      const scale = next === 'converted' ? timeScale : 1 / timeScale;

      try {
        const wasPlaying = from.playing;
        const aligned = from.currentTime * scale;
        const target = Math.min(
          aligned + (wasPlaying ? lead.current : 0),
          Math.max(0, to.duration - 0.05),
        );
        to.volume = 0;
        await to.seekTo(target, 0, 0);

        if (wasPlaying) {
          to.play();
          if (await waitUntilAdvancing(to, target)) {
            const lag = from.currentTime * scale - to.currentTime;
            lead.current = Math.min(0.4, Math.max(0, lead.current + lag));
          }
        }
        to.volume = 1;
        from.volume = 0;
        from.pause();
        setSelected(next);
      } catch (error) {
        // Le lecteur a été remplacé pendant la bascule (piste supprimée, par exemple).
        console.warn('Bascule A/B interrompue', error);
      } finally {
        switching.current = false;
      }
    },
    [converted, convertedUri, original, side, timeScale],
  );

  const pauseAll = useCallback(() => {
    original.pause();
    converted.pause();
  }, [original, converted]);

  return {
    side,
    select,
    togglePlayback,
    seek,
    pauseAll,
    isPlaying: status.playing,
    isLoaded: status.isLoaded,
    position: status.currentTime,
    duration: status.duration,
  };
}
