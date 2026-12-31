import { Text, View } from "react-native";
import { Image } from "expo-image";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { set } from "../lib/store";
import { Btn, colors, s, Waves } from "../lib/ui";

const POINTS = [
  ["link-outline", "Paste or share a video link"],
  ["download-outline", "Pick a quality and download"],
  ["time-outline", "Use Quick Status for temporary reposts"],
  ["shield-checkmark-outline", "Only save what you have permission to"],
];

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const done = () => {
    set("welcomed", true);
    router.back();
  };

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <Waves />
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          gap: 20,
          padding: 24,
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <View style={{ alignItems: "center" }}>
          <Image
            source={require("../assets/logo.png")}
            style={{ width: 180, height: 130 }}
            contentFit="contain"
          />
          <Text style={s.title}>VidWharf</Text>
          <Text style={s.tagline}>Less streaming, more keeping.</Text>
        </View>
        <View style={[s.card, { gap: 16 }]}>
          {POINTS.map(([icon, text]) => (
            <View
              key={icon}
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <Ionicons name={icon} size={24} color={colors.cyan} />
              <Text style={[s.text, { flex: 1 }]}>{text}</Text>
            </View>
          ))}
        </View>
        <Btn big title="Get started" onPress={done} />
      </View>
    </View>
  );
}
