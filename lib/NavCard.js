import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, s } from "./ui";

export function NavCard({ href, icon, title, subtitle }) {
  return (
    <Link href={href} asChild>
      <Pressable
        style={StyleSheet.flatten([
          s.card,
          { flexDirection: "row", alignItems: "center", gap: 14 },
        ])}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            backgroundColor: colors.purple,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={icon} size={22} color={colors.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.heading}>{title}</Text>
          <Text style={s.note}>{subtitle}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.cyan} />
      </Pressable>
    </Link>
  );
}
