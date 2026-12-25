import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, TOUCH } from '../constants/theme';
import { useABPlayer, type Side } from '../hooks/useABPlayer';
import { WAVEFORM_BARS } from '../hooks/useConversionQueue';
import { formatHz, formatTime } from '../services/format';
import { durationFactor } from '../services/pitchMath';
import type { ConversionSettings, Track } from '../types';
import { Card } from './Card';
import { Waveform } from './Waveform';

function PlayIcon({ playing }: { playing: boolean }) {
  return playing ? (
    <View style={styles.pauseIcon}>
      <View style={styles.pauseBar} />
      <View style={styles.pauseBar} />
    </View>
  ) : (
    <View style={styles.playTriangle} />
  );
}

export function ABPlayer({ track, settings }: { track: Track; settings: ConversionSettings }) {
  const { result } = track;
  // Les libellés suivent le fichier réellement converti, pas les réglages en cours de modification.
  const shown = result?.settings ?? settings;
  const player = useABPlayer({
    originalUri: track.playbackUri,
    convertedUri: result?.uri ?? null,
    timeScale: durationFactor(shown.mode, shown),
  });
  const color = player.side === 'original' ? colors.original : colors.converted;
  const duration = player.duration || track.metadata?.duration || 0;

  const sides: { side: Side; label: string; hz: number; color: string; enabled: boolean }[] = [
    { side: 'original', label: 'Original', hz: shown.sourceHz, color: colors.original, enabled: true },
    { side: 'converted', label: 'Converti', hz: shown.targetHz, color: colors.converted, enabled: !!result },
  ];

  return (
    <Card>
      <Text numberOfLines={1} style={styles.name}>
        {track.name}
      </Text>
      <Waveform
        barCount={WAVEFORM_BARS}
        bars={track.waveform}
        color={color}
        duration={player.isLoaded ? duration : 0}
        onSeek={player.seek}
        position={player.position}
      />
      <View style={styles.controls}>
        <Text style={styles.time}>{formatTime(player.position)}</Text>
        <Pressable
          accessibilityLabel={player.isPlaying ? 'Mettre en pause' : 'Écouter'}
          accessibilityRole="button"
          accessibilityState={{ disabled: !player.isLoaded }}
          disabled={!player.isLoaded}
          onPress={player.togglePlayback}
          style={({ pressed }) => [
            styles.playButton,
            { backgroundColor: color },
            (pressed || !player.isLoaded) && styles.dimmed,
          ]}
        >
          <PlayIcon playing={player.isPlaying} />
        </Pressable>
        <Text style={[styles.time, styles.timeEnd]}>{formatTime(duration)}</Text>
      </View>
      <View accessibilityLabel="Version écoutée" accessibilityRole="radiogroup" style={styles.toggle}>
        {sides.map((item) => {
          const active = item.side === player.side;
          return (
            <Pressable
              key={item.side}
              accessibilityRole="radio"
              accessibilityState={{ checked: active, disabled: !item.enabled }}
              disabled={!item.enabled}
              onPress={() => void player.select(item.side)}
              style={[styles.side, active && { backgroundColor: item.color }]}
            >
              <Text
                style={[
                  styles.sideText,
                  active && styles.sideTextActive,
                  !item.enabled && styles.sideTextDisabled,
                ]}
              >
                {item.label} ({formatHz(item.hz)} Hz)
              </Text>
            </Pressable>
          );
        })}
      </View>
      {result ? null : (
        <Text style={styles.hint}>Convertissez le fichier pour comparer les deux versions.</Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  time: { color: colors.muted, fontSize: 14, fontVariant: ['tabular-nums'], minWidth: 64 },
  timeEnd: { textAlign: 'right' },
  playButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dimmed: { opacity: 0.6 },
  playTriangle: {
    marginLeft: 5,
    borderTopWidth: 12,
    borderBottomWidth: 12,
    borderLeftWidth: 19,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: colors.onAccent,
  },
  pauseIcon: { flexDirection: 'row', gap: 6 },
  pauseBar: { width: 6, height: 22, borderRadius: 2, backgroundColor: colors.onAccent },
  toggle: {
    flexDirection: 'row',
    padding: space.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.background,
  },
  side: {
    flex: 1,
    minHeight: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
  },
  sideText: { color: colors.text, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  sideTextActive: { color: colors.onAccent },
  sideTextDisabled: { color: colors.muted, fontWeight: '400' },
  hint: { color: colors.muted, fontSize: 13, textAlign: 'center' },
});
