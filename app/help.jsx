import { ScrollView, Text, View } from "react-native";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, s } from "../lib/ui";

const TOPICS = [
  [
    "download-outline",
    "How to download",
    "Copy a video link, paste it, pick a quality and tap Download. You can also share a link to VidWharf from another app.",
  ],
  [
    "globe-outline",
    "Supported sites",
    "YouTube, TikTok, Instagram and many others. Some links may fail, and private, sign-in only or DRM protected videos are not supported.",
  ],
  [
    "folder-outline",
    "Where files are saved",
    "In your phone's Downloads/VidWharf folder.",
  ],
  [
    "cut-outline",
    "Clips",
    "Turn on Download a clip only and enter start and end times, like 1:00 and 2:30. Cuts may be a few seconds off.",
  ],
  [
    "list-outline",
    "Playlists",
    "Files are saved after the whole playlist finishes. If it is cancelled or fails, none are saved, so keep playlists short.",
  ],
  [
    "refresh-outline",
    "If downloads stop working",
    "Open Settings and tap Update VidWharf now, then try again.",
  ],
  [
    "alert-circle-outline",
    "Keep in mind",
    "For now, minimise the app instead of closing it while downloading.",
  ],
  [
    "shield-checkmark-outline",
    "Responsible use",
    "Only download content you own or have permission to save, and follow each site's terms.",
  ],
];

export default function Help() {
  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={[s.content, { paddingBottom: 40 }]}
    >
      <Stack.Screen options={{ title: "Help" }} />
      {TOPICS.map(([icon, title, body]) => (
        <View style={s.card} key={title}>
          <View style={s.row}>
            <Ionicons name={icon} size={22} color={colors.cyan} />
            <Text style={s.heading}>{title}</Text>
          </View>
          <Text style={[s.note, { lineHeight: 21 }]}>{body}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
