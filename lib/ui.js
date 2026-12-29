import { Pressable, StyleSheet, Text } from 'react-native';

export const colors = { bg: '#0D043A', card: '#1B0B5B', purple: '#7C3AED', cyan: '#00D4FF', white: '#FFFFFF' };

export function Btn({ title, onPress, active = true, disabled }) {
  return (
    <Pressable onPress={onPress} disabled={disabled}
      style={[s.btn, { backgroundColor: active ? colors.purple : colors.card, opacity: disabled ? 0.5 : 1 }]}>
      <Text style={s.text}>{title}</Text>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 12, gap: 8 },
  input: { borderWidth: 1, borderColor: colors.purple, borderRadius: 10, padding: 12, color: colors.white },
  btn: { borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center' },
  text: { color: colors.white },
});
