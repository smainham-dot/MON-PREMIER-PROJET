import { StyleSheet, Text, View } from 'react-native';

import { FORMATS } from '../constants/audio';
import { colors, space } from '../constants/theme';
import { outputSampleRate } from '../services/ffmpegCommand';
import { formatPreciseTime, formatSigned } from '../services/format';
import { durationFactor, planPitch } from '../services/pitchMath';
import type { AudioMetadata, ConversionSettings } from '../types';
import { Card } from './Card';

function kilohertz(rate: number): string {
  return `${String(rate / 1000).replace('.', ',')} kHz`;
}

export function TrackDetails({
  name,
  metadata,
  settings,
}: {
  name: string;
  metadata: AudioMetadata;
  settings: ConversionSettings;
}) {
  const factor = durationFactor(settings.mode, settings);
  const { cents } = planPitch(settings.sourceHz, settings.targetHz, metadata.sampleRate);
  const tempo = (1 / factor - 1) * 100;
  const channels =
    metadata.channels === 1 ? 'mono' : metadata.channels === 2 ? 'stéréo' : `${metadata.channels} canaux`;
  const bitrate = metadata.bitrateKbps ? `, ${metadata.bitrateKbps} kbps` : '';
  const { label, detail } = FORMATS[settings.format];

  const rows: [string, string][] = [
    ['Fichier', name],
    ['Format source', `${metadata.codec.toUpperCase()} ${channels}${bitrate}`],
    ['Échantillonnage', kilohertz(metadata.sampleRate)],
    ['Durée d’origine', formatPreciseTime(metadata.duration)],
    ['Nouvelle durée', formatPreciseTime(metadata.duration * factor)],
    ['Tempo', Math.abs(tempo) < 0.005 ? 'inchangé' : `${formatSigned(tempo, 2)} %`],
    ['Écart de hauteur', `${formatSigned(cents, 2)} cents`],
    ['Sortie', `${label} ${detail}, ${kilohertz(outputSampleRate(settings.format, metadata.sampleRate))}`],
  ];

  return (
    <Card title="Détails">
      {rows.map(([term, value]) => (
        <View key={term} accessible style={styles.row}>
          <Text style={styles.term}>{term}</Text>
          <Text numberOfLines={2} style={styles.value}>
            {value}
          </Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg },
  term: { color: colors.muted, fontSize: 14 },
  value: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
});
