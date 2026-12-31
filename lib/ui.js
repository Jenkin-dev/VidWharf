import { Pressable, StyleSheet, Text, View } from "react-native";

export const colors = {
  bg: "#0A0330",
  card: "#1B0B5B",
  line: "#35248A",
  purple: "#7C3AED",
  cyan: "#00D4FF",
  white: "#FFFFFF",
  muted: "#A5A0D0",
};

export function Btn({ title, onPress, active = true, disabled, grow, big }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.btn,
        active ? s.on : s.off,
        grow && { flex: 1, paddingHorizontal: 4 },
        big && { paddingVertical: 16 },
        { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
      ]}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        maxFontSizeMultiplier={1.2}
        style={[s.text, { fontWeight: "600" }]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

// Short, fully rounded button for filters
export const Chip = ({ title, active, onPress }) => (
  <Pressable
    onPress={onPress}
    hitSlop={6}
    accessibilityRole="button"
    accessibilityState={{ selected: active }}
    style={[s.chip, active ? s.on : s.off]}
  >
    <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={s.text}>
      {title}
    </Text>
  </Pressable>
);

export const Bar = ({ percent }) => (
  <View style={s.track}>
    <View
      style={[s.fill, { width: `${Math.min(100, Math.max(0, percent))}%` }]}
    />
  </View>
);

// Soft waves along the bottom, built from large circles
export const Waves = () => (
  <View pointerEvents="none" style={s.waves}>
    <View
      style={[s.wave, { left: -260, bottom: -500, backgroundColor: "#1D1AA8" }]}
    />
    <View
      style={[s.wave, { left: -40, bottom: -530, backgroundColor: "#3B1C9E" }]}
    />
    <View
      style={[s.wave, { left: -200, bottom: -560, backgroundColor: "#12066B" }]}
    />
  </View>
);

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  between: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 10,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 14,
    color: colors.white,
  },
  btn: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: "center",
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 5,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  on: { backgroundColor: colors.purple, borderColor: colors.purple },
  off: { backgroundColor: "transparent", borderColor: colors.line },
  text: { color: colors.white },
  title: { color: colors.white, fontSize: 34, fontWeight: "800" },
  tagline: { color: colors.white, fontStyle: "italic" },
  heading: { color: colors.white, fontSize: 16, fontWeight: "700" },
  note: { color: colors.muted },
  link: {
    color: colors.cyan,
    textAlign: "center",
    fontWeight: "600",
    padding: 8,
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.bg,
    overflow: "hidden",
  },
  fill: { height: 8, backgroundColor: colors.cyan },
  waves: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 140,
    overflow: "hidden",
  },
  wave: { position: "absolute", width: 620, height: 620, borderRadius: 310 },
});
