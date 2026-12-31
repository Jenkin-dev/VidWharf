import { Text, View } from "react-native";
import { Btn, s } from "./ui";

export const VIDEO = ["144p", "360p", "480p", "720p", "1080p"];
export const label = (q) => (q === "Best" ? "★ Best (highest)" : q);

// Video sizes on one line, then Best and audio underneath
export function QualityPicker({ value, onChange, m4a, allowed = () => true }) {
  const button = (q, flex = 1) => (
    <View key={q} style={{ flex }}>
      <Btn
        title={q === "Best" ? "★ Best" : q}
        active={q === value}
        disabled={!allowed(q)}
        onPress={() => onChange(q)}
      />
    </View>
  );
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", gap: 5 }}>
        {VIDEO.filter((q) => q !== "1080p").map((q) => button(q))}
      </View>
      <View style={{ flexDirection: "row", gap: 5 }}>
        {button("1080p")}
        {button("Best", 1.2)}
        {button("MP3")}
        {m4a && button("M4A")}
      </View>
    </View>
  );
}
