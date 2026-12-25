import { memo, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { colors } from '../constants/theme';
import { formatTime } from '../services/format';

const HEIGHT = 72;

const Bars = memo(function Bars({ bars, color }: { bars: number[]; color: string }) {
  return (
    <View style={styles.bars}>
      {bars.map((value, index) => (
        <View
          key={index}
          style={[styles.bar, { backgroundColor: color, height: Math.max(3, value * HEIGHT) }]}
        />
      ))}
    </View>
  );
});

/** Forme d'onde qui sert de barre de progression : toucher ou glisser pour se déplacer. */
export function Waveform({
  bars,
  barCount,
  position,
  duration,
  color,
  onSeek,
}: {
  bars?: number[];
  barCount: number;
  position: number;
  duration: number;
  color: string;
  onSeek: (fraction: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const placeholder = useRef(new Array<number>(barCount).fill(0)).current;
  const values = bars ?? placeholder;
  const fraction = drag ?? (duration > 0 ? Math.min(1, position / duration) : 0);

  const fractionAt = (event: GestureResponderEvent) =>
    width > 0 ? Math.min(1, Math.max(0, event.nativeEvent.locationX / width)) : 0;

  return (
    <View
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      accessibilityLabel="Position de lecture"
      accessibilityRole="adjustable"
      accessibilityValue={{ text: `${formatTime(fraction * duration)} sur ${formatTime(duration)}` }}
      accessible
      onAccessibilityAction={({ nativeEvent }) =>
        onSeek(fraction + (nativeEvent.actionName === 'increment' ? 0.05 : -0.05))
      }
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      onMoveShouldSetResponder={() => duration > 0}
      onResponderGrant={(event) => setDrag(fractionAt(event))}
      onResponderMove={(event) => setDrag(fractionAt(event))}
      onResponderRelease={(event) => {
        onSeek(fractionAt(event));
        setDrag(null);
      }}
      onResponderTerminate={() => setDrag(null)}
      onResponderTerminationRequest={() => false}
      onStartShouldSetResponder={() => duration > 0}
      style={styles.container}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Bars bars={values} color={colors.line} />
        <View style={[styles.played, { width: `${fraction * 100}%` }]}>
          <View style={{ width, height: HEIGHT }}>
            <Bars bars={values} color={color} />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: HEIGHT },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2 },
  bar: { flex: 1, borderRadius: 2 },
  played: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
});
