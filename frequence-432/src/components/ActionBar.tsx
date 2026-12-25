import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space } from '../constants/theme';

/** Barre fixe en bas d'écran : l'action principale reste sous le pouce. */
export function ActionBar({
  label,
  hint,
  disabled,
  progress,
  bottomInset,
  onPress,
  onCancel,
}: {
  label: string;
  hint?: string | null;
  disabled: boolean;
  /** 0 à 1 pendant une conversion, sinon null. */
  progress: number | null;
  bottomInset: number;
  onPress: () => void;
  onCancel: () => void;
}) {
  return (
    <View style={[styles.bar, { paddingBottom: bottomInset + space.md }]}>
      {hint ? (
        <Text accessibilityLiveRegion="polite" style={styles.hint}>
          {hint}
        </Text>
      ) : null}
      {progress === null ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={onPress}
          style={({ pressed }) => [
            styles.primary,
            disabled && styles.primaryDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.primaryText, disabled && styles.primaryTextDisabled]}>{label}</Text>
        </Pressable>
      ) : (
        <View style={styles.running}>
          <View
            accessibilityLabel={label}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
            style={styles.progress}
          >
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
            <Text style={styles.progressText}>
              {label} {Math.round(progress * 100)} %
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={onCancel}
            style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
          >
            <Text style={styles.cancelText}>Annuler</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  hint: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  primary: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.converted,
  },
  primaryDisabled: { backgroundColor: colors.raised },
  primaryText: { color: colors.onAccent, fontSize: 17, fontWeight: '700' },
  primaryTextDisabled: { color: colors.muted },
  pressed: { opacity: 0.75 },
  running: { flexDirection: 'row', gap: space.sm },
  progress: {
    flex: 1,
    minHeight: 56,
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  progressFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#5C4A28',
  },
  progressText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  cancel: {
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  cancelText: { color: colors.danger, fontSize: 15, fontWeight: '600' },
});
