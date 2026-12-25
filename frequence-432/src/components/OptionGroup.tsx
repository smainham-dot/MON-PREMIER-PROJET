import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, TOUCH } from '../constants/theme';

export interface Option<T extends string> {
  value: T;
  label: string;
  detail?: string;
}

/** Choix exclusif, avec de grandes zones tactiles côte à côte. */
export function OptionGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <View accessibilityLabel={label} accessibilityRole="radiogroup" style={styles.row}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityLabel={[option.label, option.detail].filter(Boolean).join(', ')}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.option,
              selected && styles.selected,
              pressed && styles.pressed,
              disabled && !selected && styles.disabled,
            ]}
          >
            <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
            {option.detail ? <Text style={styles.detail}>{option.detail}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  option: {
    flex: 1,
    minHeight: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs,
    paddingVertical: space.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
  },
  selected: { borderColor: colors.converted, backgroundColor: colors.raised },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },
  label: { color: colors.muted, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  labelSelected: { color: colors.text },
  detail: { color: colors.muted, fontSize: 12, textAlign: 'center' },
});
