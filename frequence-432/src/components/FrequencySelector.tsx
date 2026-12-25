import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { MAX_HZ, MIN_HZ, SOURCE_PRESETS, TARGET_PRESETS } from '../constants/audio';
import { colors, radius, space, TOUCH } from '../constants/theme';
import { formatDecimal, formatHz, formatSigned } from '../services/format';
import { parseHz, ratioToCents } from '../services/pitchMath';
import { Card } from './Card';

function FrequencyField({
  label,
  value,
  color,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  color: string;
  disabled: boolean;
  onChange: (hz: number) => void;
}) {
  // Texte en cours de saisie ; null = on affiche la valeur validée.
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && parseHz(draft, MIN_HZ, MAX_HZ) === null;

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={`${label}, en hertz`}
        editable={!disabled}
        keyboardType="decimal-pad"
        maxLength={6}
        onBlur={() => setDraft(null)}
        onChangeText={(text) => {
          setDraft(text);
          const hz = parseHz(text, MIN_HZ, MAX_HZ);
          if (hz !== null) onChange(hz);
        }}
        returnKeyType="done"
        selectTextOnFocus
        style={[styles.input, { color }, invalid && styles.inputInvalid]}
        value={draft ?? formatHz(value)}
      />
      <Text style={[styles.unit, invalid && styles.unitInvalid]}>
        {invalid ? `${MIN_HZ} à ${MAX_HZ} Hz` : 'Hz'}
      </Text>
    </View>
  );
}

function Presets({
  label,
  values,
  current,
  color,
  disabled,
  onSelect,
}: {
  label: string;
  values: readonly number[];
  current: number;
  color: string;
  disabled: boolean;
  onSelect: (hz: number) => void;
}) {
  return (
    <View style={styles.presetRow}>
      <Text style={styles.presetLabel}>{label}</Text>
      {values.map((hz) => (
        <Pressable
          key={hz}
          accessibilityLabel={`${label} ${hz} hertz`}
          accessibilityRole="button"
          accessibilityState={{ selected: hz === current, disabled }}
          disabled={disabled}
          hitSlop={4}
          onPress={() => onSelect(hz)}
          style={({ pressed }) => [
            styles.preset,
            hz === current && { borderColor: color },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.presetText, hz === current && { color }]}>{hz}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function FrequencySelector({
  sourceHz,
  targetHz,
  disabled,
  onChange,
}: {
  sourceHz: number;
  targetHz: number;
  disabled: boolean;
  onChange: (changes: { sourceHz?: number; targetHz?: number }) => void;
}) {
  const ratio = targetHz / sourceHz;

  return (
    <Card>
      <View style={styles.fields}>
        <FrequencyField
          color={colors.original}
          disabled={disabled}
          label="Source"
          onChange={(hz) => onChange({ sourceHz: hz })}
          value={sourceHz}
        />
        <Text accessibilityElementsHidden importantForAccessibility="no" style={styles.arrow}>
          →
        </Text>
        <FrequencyField
          color={colors.converted}
          disabled={disabled}
          label="Cible"
          onChange={(hz) => onChange({ targetHz: hz })}
          value={targetHz}
        />
      </View>
      <Text style={styles.shift}>
        {formatSigned(ratioToCents(ratio), 2)} cents, rapport {formatDecimal(ratio, 8)}
      </Text>
      <Presets
        color={colors.original}
        current={sourceHz}
        disabled={disabled}
        label="Source"
        onSelect={(hz) => onChange({ sourceHz: hz })}
        values={SOURCE_PRESETS}
      />
      <Presets
        color={colors.converted}
        current={targetHz}
        disabled={disabled}
        label="Cible"
        onSelect={(hz) => onChange({ targetHz: hz })}
        values={TARGET_PRESETS}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  fields: { flexDirection: 'row', alignItems: 'center' },
  field: { flex: 1, alignItems: 'center' },
  fieldLabel: { color: colors.muted, fontSize: 13 },
  input: {
    width: '84%',
    minHeight: 60,
    padding: 0,
    fontSize: 46,
    fontWeight: '300',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  inputInvalid: { borderBottomColor: colors.danger },
  unit: { color: colors.muted, fontSize: 13, marginTop: space.xs },
  unitInvalid: { color: colors.danger },
  arrow: { color: colors.muted, fontSize: 26 },
  shift: {
    color: colors.muted,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  presetRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  presetLabel: { color: colors.muted, fontSize: 13, width: 52 },
  preset: {
    flex: 1,
    minHeight: TOUCH - 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
  },
  presetText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  pressed: { opacity: 0.7 },
});
