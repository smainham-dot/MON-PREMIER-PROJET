/** Moteur audio : seul fichier qui dialogue avec le module natif FFmpeg. */
import { File } from 'expo-file-system';
import {
  FFmpegKit,
  FFmpegKitExtended,
  FFprobeKit,
  isCancelReturnCode,
  isSuccessReturnCode,
  type FFmpegSession,
} from 'ffmpeg-kit-extended';

import type { AudioMetadata, ConversionSettings } from '../types';
import {
  buildConversionArguments,
  buildPlaybackProxyArguments,
  buildWaveformArguments,
  envelopeToBars,
} from './ffmpegCommand';
import { durationFactor } from './pitchMath';

const PROBE_TIMEOUT_MS = 20_000;

export class ConversionCancelledError extends Error {
  constructor() {
    super('Conversion annulée');
    this.name = 'ConversionCancelledError';
  }
}

/** FFmpeg attend un chemin décodé, pas une URI. */
function toPath(uri: string): string {
  return decodeURIComponent(uri.replace(/^file:\/\//, ''));
}

function removeFile(uri: string): void {
  const file = new File(uri);
  if (file.exists) file.delete();
}

function describeFailure(session: FFmpegSession): string {
  const lines = session.getLogsAsString().split('\n').map((line) => line.trim());
  const reason = lines.filter((line) => /error|invalid|no space|unknown|denied/i.test(line)).at(-1);
  return reason ?? `FFmpeg a échoué (code ${session.getReturnCode()}).`;
}

interface RunOptions {
  signal?: AbortSignal;
  /** Position de sortie atteinte, en secondes. */
  onTime?: (seconds: number) => void;
}

/** Le traitement a lieu sur un thread natif : le thread JS ne reçoit que les statistiques. */
async function runFFmpeg(args: string[], { signal, onTime }: RunOptions = {}): Promise<void> {
  await FFmpegKitExtended.initialize();
  if (signal?.aborted) throw new ConversionCancelledError();

  const session = FFmpegKit.createSessionFromArguments(args);
  const cancel = () => {
    session.cancel().catch(() => {
      // La session s'est terminée entre-temps : rien à annuler.
    });
  };
  signal?.addEventListener('abort', cancel);

  try {
    await session.executeAsync({
      statisticsCallback: onTime && ((stats) => onTime(stats.time / 1000)),
    });
  } catch (error) {
    if (signal?.aborted) throw new ConversionCancelledError();
    throw error;
  } finally {
    signal?.removeEventListener('abort', cancel);
  }

  const code = session.getReturnCode();
  if (signal?.aborted || isCancelReturnCode(code)) throw new ConversionCancelledError();
  if (!isSuccessReturnCode(code)) throw new Error(describeFailure(session));
}

export async function probeAudio(uri: string): Promise<AudioMetadata> {
  await FFmpegKitExtended.initialize();
  const session = await FFprobeKit.getMediaInformation(toPath(uri), PROBE_TIMEOUT_MS);
  const info = session.getMediaInformation();
  const audio = info?.streams.find((stream) => stream.type === 'audio');
  const sampleRate = Number(audio?.sampleRate);
  if (!info || !audio || !(sampleRate > 0)) {
    throw new Error('Aucune piste audio lisible dans ce fichier.');
  }

  const bitrate = Number(audio.bitrate ?? info.bitrate);
  return {
    duration: Number(info.duration) || 0,
    sampleRate,
    channels: Number(audio.allProperties?.channels) || 2,
    codec: audio.codec ?? '',
    bitrateKbps: bitrate > 0 ? Math.round(bitrate / 1000) : undefined,
    // La première piste vidéo doit être une image : `0:v:0` est copiée telle quelle.
    hasCover: /^(mjpeg|png)$/.test(
      info.streams.find((stream) => stream.type === 'video')?.codec ?? '',
    ),
  };
}

export async function convertAudio(options: {
  inputUri: string;
  outputUri: string;
  metadata: AudioMetadata;
  settings: ConversionSettings;
  signal?: AbortSignal;
  onProgress?: (progress: number) => void;
}): Promise<void> {
  const { inputUri, outputUri, metadata, settings, signal, onProgress } = options;
  const expected = metadata.duration * durationFactor(settings.mode, settings);

  try {
    await runFFmpeg(
      buildConversionArguments({
        input: toPath(inputUri),
        output: toPath(outputUri),
        metadata,
        settings,
      }),
      {
        signal,
        onTime: (seconds) => {
          if (expected > 0) onProgress?.(Math.min(0.99, Math.max(0, seconds / expected)));
        },
      },
    );
  } catch (error) {
    removeFile(outputUri);
    throw error;
  }
}

export async function extractWaveform(
  inputUri: string,
  scratchUri: string,
  barCount: number,
  signal?: AbortSignal,
): Promise<number[]> {
  try {
    await runFFmpeg(buildWaveformArguments(toPath(inputUri), toPath(scratchUri)), { signal });
    return envelopeToBars(await new File(scratchUri).bytes(), barCount);
  } finally {
    removeFile(scratchUri);
  }
}

export async function createPlaybackProxy(
  inputUri: string,
  outputUri: string,
  signal?: AbortSignal,
): Promise<void> {
  await runFFmpeg(buildPlaybackProxyArguments(toPath(inputUri), toPath(outputUri)), { signal });
}
