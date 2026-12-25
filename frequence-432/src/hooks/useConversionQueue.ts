import * as DocumentPicker from 'expo-document-picker';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { SUPPORTED_EXTENSIONS } from '../constants/audio';
import {
  ConversionCancelledError,
  convertAudio,
  createPlaybackProxy,
  extractWaveform,
  probeAudio,
} from '../services/audioConverter';
import { estimateOutputBytes } from '../services/fileNames';
import {
  assertFreeSpace,
  createOutput,
  deleteOutput,
  deleteTrackFiles,
  purgeTemporaryFiles,
  saveToDevice,
  scratchUri,
} from '../services/fileStorage';
import { durationFactor } from '../services/pitchMath';
import type { ConversionSettings, Track } from '../types';

export const WAVEFORM_BARS = 64;
const KEEP_AWAKE_TAG = 'conversion';

// iOS ne classe pas l'OGG parmi les fichiers audio : on ouvre le filtre, puis on vérifie l'extension.
const PICKER_TYPES = Platform.OS === 'ios' ? '*/*' : ['audio/*', 'application/ogg'];

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isSupported(asset: DocumentPicker.DocumentPickerAsset): boolean {
  const extension = asset.name.split('.').pop()?.toLowerCase() ?? '';
  return (
    (SUPPORTED_EXTENSIONS as readonly string[]).includes(extension) ||
    (asset.mimeType?.startsWith('audio/') ?? false)
  );
}

/** Vrai si le fichier déjà converti correspond encore aux réglages affichés. */
export function isUpToDate(track: Track, settings: ConversionSettings): boolean {
  const done = track.result?.settings;
  return (
    done !== undefined &&
    done.sourceHz === settings.sourceHz &&
    done.targetHz === settings.targetHz &&
    done.mode === settings.mode &&
    done.format === settings.format
  );
}

export function useConversionQueue() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [isConverting, setIsConverting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const conversion = useRef<AbortController | null>(null);
  const analyses = useRef(new Map<string, AbortController>());
  const analysisQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(purgeTemporaryFiles, []);

  const patch = useCallback((id: string, changes: Partial<Track>) => {
    setTracks((current) =>
      current.map((track) => (track.id === id ? { ...track, ...changes } : track)),
    );
  }, []);

  const analyze = useCallback(
    async (track: Track, signal: AbortSignal) => {
      if (signal.aborted) return;
      try {
        const metadata = await probeAudio(track.uri);
        let playbackUri = track.uri;
        if (Platform.OS === 'ios' && /^(vorbis|opus)$/.test(metadata.codec)) {
          playbackUri = scratchUri(track.id, 'ecoute.m4a');
          await createPlaybackProxy(track.uri, playbackUri, signal);
        }
        if (signal.aborted) return;
        patch(track.id, { status: 'ready', metadata, playbackUri });
      } catch (error) {
        if (!signal.aborted) patch(track.id, { status: 'error', error: errorMessage(error) });
        return;
      }

      try {
        const scratch = scratchUri(track.id, 'onde.pcm');
        patch(track.id, {
          waveform: await extractWaveform(track.uri, scratch, WAVEFORM_BARS, signal),
        });
      } catch (error) {
        // La forme d'onde est décorative : la conversion reste possible sans elle.
        if (!signal.aborted) console.warn('Forme d’onde indisponible', error);
      }
    },
    [patch],
  );

  /** Ouvre le sélecteur ; renvoie l'identifiant du premier fichier ajouté. */
  const importFiles = useCallback(async (): Promise<string | null> => {
    setNotice(null);
    let picked: DocumentPicker.DocumentPickerResult;
    try {
      picked = await DocumentPicker.getDocumentAsync({
        type: PICKER_TYPES,
        multiple: true,
        copyToCacheDirectory: true,
      });
    } catch (error) {
      setNotice(`Importation impossible : ${errorMessage(error)}`);
      return null;
    }
    if (picked.canceled) return null;

    const accepted = picked.assets.filter(isSupported);
    const rejected = picked.assets.length - accepted.length;
    if (rejected > 0) {
      setNotice(
        `${rejected} fichier${rejected > 1 ? 's' : ''} ignoré${rejected > 1 ? 's' : ''} : choisissez du MP3, WAV, M4A, FLAC ou OGG.`,
      );
    }

    const added = accepted.map(
      (asset, index): Track => ({
        id: `${Date.now().toString(36)}-${index}`,
        name: asset.name,
        uri: asset.uri,
        playbackUri: null,
        status: 'analyzing',
        progress: 0,
      }),
    );
    setTracks((current) => [...current, ...added]);

    for (const track of added) {
      const controller = new AbortController();
      analyses.current.set(track.id, controller);
      // Une analyse à la fois, pour ménager le processeur du téléphone.
      analysisQueue.current = analysisQueue.current
        .then(() => analyze(track, controller.signal))
        .finally(() => analyses.current.delete(track.id));
    }
    return added[0]?.id ?? null;
  }, [analyze]);

  const removeTrack = useCallback((track: Track) => {
    analyses.current.get(track.id)?.abort();
    setTracks((current) => current.filter(({ id }) => id !== track.id));
    try {
      deleteTrackFiles(track.id, track.uri);
    } catch (error) {
      console.warn('Nettoyage incomplet', error);
    }
  }, []);

  const convertOne = useCallback(
    async (track: Track, settings: ConversionSettings, signal: AbortSignal) => {
      const metadata = track.metadata;
      if (!metadata) return;
      patch(track.id, { status: 'converting', progress: 0, error: undefined });

      let outputUri: string | null = null;
      try {
        assertFreeSpace(estimateOutputBytes(metadata, settings));
        const output = createOutput(track.id, track.name, settings);
        outputUri = output.uri;
        await convertAudio({
          inputUri: track.uri,
          outputUri,
          metadata,
          settings,
          signal,
          onProgress: (progress) => patch(track.id, { progress }),
        });
        const savedTo = await saveToDevice(output.uri, output.fileName, settings.targetHz);
        patch(track.id, {
          status: 'done',
          progress: 1,
          result: {
            ...output,
            savedTo,
            duration: metadata.duration * durationFactor(settings.mode, settings),
            settings,
          },
        });
        if (track.result) deleteOutput(track.result.uri);
      } catch (error) {
        if (outputUri) deleteOutput(outputUri);
        const cancelled = error instanceof ConversionCancelledError;
        patch(track.id, {
          status: cancelled ? (track.result ? 'done' : 'ready') : 'error',
          progress: 0,
          error: cancelled ? undefined : errorMessage(error),
        });
      }
    },
    [patch],
  );

  const convertAll = useCallback(
    async (settings: ConversionSettings) => {
      if (conversion.current) return;
      const pending = tracks.filter((track) => track.metadata && !isUpToDate(track, settings));
      if (pending.length === 0) return;

      const controller = new AbortController();
      conversion.current = controller;
      setNotice(null);
      setIsConverting(true);
      for (const { id } of pending) patch(id, { status: 'queued', progress: 0 });

      try {
        // Écran allumé : iOS suspend le traitement quand le téléphone se verrouille.
        await activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
        for (const track of pending) {
          if (controller.signal.aborted) {
            patch(track.id, { status: track.result ? 'done' : 'ready' });
          } else {
            await convertOne(track, settings, controller.signal);
          }
        }
      } finally {
        conversion.current = null;
        setIsConverting(false);
        await deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
      }
    },
    [convertOne, patch, tracks],
  );

  const cancel = useCallback(() => conversion.current?.abort(), []);
  const dismissNotice = useCallback(() => setNotice(null), []);

  return {
    tracks,
    isConverting,
    notice,
    setNotice,
    dismissNotice,
    importFiles,
    removeTrack,
    convertAll,
    cancel,
  };
}
