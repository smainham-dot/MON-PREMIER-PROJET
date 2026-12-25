import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ABPlayer } from '../components/ABPlayer';
import { ActionBar } from '../components/ActionBar';
import { Card } from '../components/Card';
import { FrequencySelector } from '../components/FrequencySelector';
import { OptionGroup } from '../components/OptionGroup';
import { TrackDetails } from '../components/TrackDetails';
import { TrackList } from '../components/TrackList';
import { DEFAULT_SETTINGS, FORMATS, MODES } from '../constants/audio';
import { colors, space } from '../constants/theme';
import { isUpToDate, useConversionQueue } from '../hooks/useConversionQueue';
import { shareAudio } from '../services/fileStorage';
import type { ConversionMode, ConversionSettings, OutputFormat, Track } from '../types';

const MODE_OPTIONS = (Object.keys(MODES) as ConversionMode[]).map((value) => ({
  value,
  label: MODES[value].label,
}));

const FORMAT_OPTIONS = (Object.keys(FORMATS) as OutputFormat[]).map((value) => ({
  value,
  label: FORMATS[value].label,
  detail: FORMATS[value].detail,
}));

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<ConversionSettings>(DEFAULT_SETTINGS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const queue = useConversionQueue();
  const { tracks, isConverting } = queue;

  const update = (changes: Partial<ConversionSettings>) =>
    setSettings((current) => ({ ...current, ...changes }));

  const selected = tracks.find(({ id }) => id === selectedId) ?? tracks[0] ?? null;
  const convertible = tracks.filter((track) => track.metadata && !isUpToDate(track, settings));
  const sameFrequency = settings.sourceHz === settings.targetHz;

  // Progression du lot : fichiers terminés + part du fichier en cours.
  const [batchSize, setBatchSize] = useState(0);
  const waiting = tracks.filter(({ status }) => status === 'queued').length;
  const running = tracks.find(({ status }) => status === 'converting');
  const finished = Math.max(0, batchSize - waiting - (running ? 1 : 0));
  const progress = isConverting
    ? Math.min(1, (finished + (running?.progress ?? 0)) / Math.max(1, batchSize))
    : null;

  const share = async (track: Track) => {
    if (!track.result) return;
    try {
      await shareAudio(track.result.uri, track.result.settings.format);
    } catch (error) {
      queue.setNotice(error instanceof Error ? error.message : String(error));
    }
  };

  let hint = queue.notice;
  if (!hint && sameFrequency) hint = 'La source et la cible sont identiques.';

  let label = 'Convertir & Sauvegarder';
  if (isConverting) {
    label = batchSize > 1 ? `Fichier ${Math.min(finished + 1, batchSize)} sur ${batchSize},` : 'Conversion';
  } else if (convertible.length > 1) {
    label = `Convertir & Sauvegarder (${convertible.length})`;
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }]}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
      >
        <Text accessibilityRole="header" style={styles.title}>
          Fréquence 432
        </Text>

        <FrequencySelector
          disabled={isConverting}
          onChange={update}
          sourceHz={settings.sourceHz}
          targetHz={settings.targetHz}
        />

        <TrackList
          busy={isConverting}
          onImport={async () => {
            const id = await queue.importFiles();
            if (id) setSelectedId(id);
          }}
          onRemove={queue.removeTrack}
          onSelect={setSelectedId}
          onShare={share}
          selectedId={selected?.id ?? null}
          settings={settings}
          tracks={tracks}
        />

        {selected?.metadata ? (
          <ABPlayer key={selected.id} settings={settings} track={selected} />
        ) : null}

        <Card title="Mode de conversion">
          <OptionGroup
            disabled={isConverting}
            label="Mode de conversion"
            onChange={(mode) => update({ mode })}
            options={MODE_OPTIONS}
            value={settings.mode}
          />
          <Text style={styles.summary}>{MODES[settings.mode].summary}</Text>
        </Card>

        <Card title="Format de sortie">
          <OptionGroup
            disabled={isConverting}
            label="Format de sortie"
            onChange={(format) => update({ format })}
            options={FORMAT_OPTIONS}
            value={settings.format}
          />
        </Card>

        {selected?.metadata ? (
          <TrackDetails metadata={selected.metadata} name={selected.name} settings={settings} />
        ) : null}
      </ScrollView>

      <ActionBar
        bottomInset={insets.bottom}
        disabled={convertible.length === 0 || sameFrequency}
        hint={hint}
        label={label}
        onCancel={queue.cancel}
        onPress={() => {
          setBatchSize(convertible.length);
          void queue.convertAll(settings);
        }}
        progress={progress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.xl },
  title: { color: colors.text, fontSize: 22, fontWeight: '600' },
  summary: { color: colors.muted, fontSize: 14, lineHeight: 20 },
});
