import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, TOUCH } from '../constants/theme';
import { isUpToDate } from '../hooks/useConversionQueue';
import { formatTime } from '../services/format';
import type { ConversionSettings, Track } from '../types';
import { Card } from './Card';

function describe(track: Track, settings: ConversionSettings): string {
  switch (track.status) {
    case 'analyzing':
      return 'Analyse…';
    case 'queued':
      return 'En attente';
    case 'converting':
      return `Conversion ${Math.round(track.progress * 100)} %`;
    case 'error':
      return track.error ?? 'Erreur';
    case 'done':
      return isUpToDate(track, settings)
        ? `Enregistré dans ${track.result?.savedTo}`
        : 'Réglages modifiés, à reconvertir';
    case 'ready':
      return `Prêt, ${formatTime(track.metadata?.duration ?? 0)}`;
  }
}

export function TrackList({
  tracks,
  settings,
  selectedId,
  busy,
  onImport,
  onSelect,
  onRemove,
  onShare,
}: {
  tracks: Track[];
  settings: ConversionSettings;
  selectedId: string | null;
  busy: boolean;
  onImport: () => void;
  onSelect: (id: string) => void;
  onRemove: (track: Track) => void;
  onShare: (track: Track) => void;
}) {
  if (tracks.length === 0) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onImport}
        style={({ pressed }) => [styles.empty, pressed && styles.pressed]}
      >
        <Text style={styles.emptyTitle}>Choisir des fichiers audio</Text>
        <Text style={styles.emptyText}>
          MP3, WAV, M4A, FLAC ou OGG. Tout est traité sur l’appareil, sans connexion.
        </Text>
      </Pressable>
    );
  }

  return (
    <Card title={`Fichiers (${tracks.length})`}>
      {tracks.map((track) => {
        const selected = track.id === selectedId;
        return (
          <View key={track.id} style={[styles.track, selected && styles.trackSelected]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onSelect(track.id)}
              style={styles.trackBody}
            >
              <Text numberOfLines={1} style={styles.trackName}>
                {track.name}
              </Text>
              <Text
                numberOfLines={3}
                style={[styles.trackStatus, track.status === 'error' && styles.error]}
              >
                {describe(track, settings)}
              </Text>
              {track.status === 'converting' ? (
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${track.progress * 100}%` }]} />
                </View>
              ) : null}
            </Pressable>
            {track.status === 'analyzing' ? <ActivityIndicator color={colors.muted} /> : null}
            {track.result && !busy ? (
              <Pressable
                accessibilityLabel={`Partager ${track.result.fileName}`}
                accessibilityRole="button"
                onPress={() => onShare(track)}
                style={styles.action}
              >
                <Text style={styles.shareText}>Partager</Text>
              </Pressable>
            ) : null}
            {busy ? null : (
              <Pressable
                accessibilityLabel={`Retirer ${track.name} de la liste`}
                accessibilityRole="button"
                onPress={() => onRemove(track)}
                style={styles.action}
              >
                <Text style={styles.removeText}>✕</Text>
              </Pressable>
            )}
          </View>
        );
      })}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={onImport}
        style={({ pressed }) => [styles.add, (pressed || busy) && styles.pressed]}
      >
        <Text style={styles.addText}>Ajouter des fichiers</Text>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  empty: {
    minHeight: 132,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    padding: space.xl,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.original,
  },
  emptyTitle: { color: colors.text, fontSize: 18, fontWeight: '600' },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  pressed: { opacity: 0.6 },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  trackSelected: { backgroundColor: colors.raised, borderColor: colors.line },
  trackBody: { flex: 1, minHeight: 56, justifyContent: 'center', gap: 2, paddingVertical: space.sm },
  trackName: { color: colors.text, fontSize: 15, fontWeight: '600' },
  trackStatus: { color: colors.muted, fontSize: 13, fontVariant: ['tabular-nums'] },
  error: { color: colors.danger },
  progressTrack: { height: 3, borderRadius: 2, backgroundColor: colors.line, marginTop: space.xs },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: colors.converted },
  action: {
    minWidth: TOUCH - 4,
    minHeight: TOUCH,
    paddingHorizontal: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareText: { color: colors.converted, fontSize: 14, fontWeight: '600' },
  removeText: { color: colors.muted, fontSize: 16 },
  add: { minHeight: TOUCH, alignItems: 'center', justifyContent: 'center' },
  addText: { color: colors.original, fontSize: 15, fontWeight: '600' },
});
