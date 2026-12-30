import { useState } from "react";
import { FlatList, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { getLater, platform, removeLater, set } from "../lib/store";
import { Btn, s } from "../lib/ui";

export default function Later() {
  const [links, setLinks] = useState(getLater);
  const router = useRouter();

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: "Saved for later" }} />
      <FlatList
        data={links}
        keyExtractor={(x) => String(x.id)}
        contentContainerStyle={[s.content, { paddingBottom: 40 }]}
        ListEmptyComponent={<Text style={s.note}>No saved links yet.</Text>}
        renderItem={({ item }) => (
          <View style={s.card}>
            <Text style={s.heading}>{platform(item.link)}</Text>
            <Text style={s.note} numberOfLines={2}>
              {item.link}
            </Text>
            <View style={s.row}>
              <Btn
                grow
                title="Download"
                onPress={() => {
                  set("pending", item.link);
                  router.back();
                }}
              />
              <Btn
                grow
                title="Remove"
                active={false}
                onPress={() => {
                  removeLater(item.link);
                  setLinks(getLater());
                }}
              />
            </View>
          </View>
        )}
      />
    </View>
  );
}
