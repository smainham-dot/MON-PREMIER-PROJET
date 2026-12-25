import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, space } from '../constants/theme';

/** Affiché dans Expo Go, qui n'embarque pas le module natif FFmpeg. */
export function DevBuildRequiredScreen() {
  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        Development Build requis
      </Text>
      <Text style={styles.text}>
        Cette application utilise un module natif FFmpeg qui n’existe pas dans Expo Go. Installez un
        build de développement sur votre appareil :
      </Text>
      <Text selectable style={styles.code}>
        {'npx expo run:android --device\nnpx expo run:ios --device'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    gap: space.lg,
    padding: space.xl,
    backgroundColor: colors.background,
  },
  title: { color: colors.text, fontSize: 24, fontWeight: '600' },
  text: { color: colors.muted, fontSize: 16, lineHeight: 24 },
  code: {
    color: colors.converted,
    fontFamily: 'monospace',
    fontSize: 14,
    lineHeight: 22,
    padding: space.lg,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
});
