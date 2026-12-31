import { useCallback, useState } from "react";
import { FlatList, Modal, Text, View } from "react-native";
import { Image } from "expo-image";
import { Stack, useFocusEffect } from "expo-router";
import Ytdlp from "../modules/ytdlp";
import { friendlyError } from "../lib/errors";
import { deleteExpired, deleteStatus } from "../lib/status";
import { getStatus } from "../lib/store";
import { Btn, s } from "../lib/ui";

export default function Status() {
  const [items, setItems] = useState(getStatus);
  const [asked, setAsked] = useState(null);
  const [message, setMessage] = useState("");

  useFocusEffect(
    useCallback(() => {
      deleteExpired().then(() => setItems(getStatus()));
    }, []),
  );

  async function share(item) {
    setMessage("");
    try {
      await Ytdlp.share(item.uri, item.mime);
      setAsked(item); // waits on screen until you come back
    } catch (e) {
      setMessage(friendlyError(e));
    }
  }

  async function remove(item) {
    setAsked(null);
    try {
      await deleteStatus(item);
    } catch (e) {
      setMessage(friendlyError(e));
    }
    setItems(getStatus());
  }

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: "Quick Status" }} />
      <FlatList
        data={items}
        keyExtractor={(x) => String(x.id)}
        contentContainerStyle={[s.content, { paddingBottom: 40 }]}
        ListHeaderComponent={
          <Text style={s.note}>
            {message ||
              "Videos here are deleted after 24 hours, the next time you open VidWharf. Only repost what you have permission to, and credit the creator."}
          </Text>
        }
        ListEmptyComponent={
          <Text style={s.text}>Nothing waiting to be shared.</Text>
        }
        renderItem={({ item }) => (
          <View style={s.card}>
            <Image
              source={{ uri: item.uri }}
              style={{ height: 180, borderRadius: 12 }}
              contentFit="cover"
            />
            <Text style={s.text} numberOfLines={2}>
              {item.name}
            </Text>
            <View style={s.row}>
              <Btn grow title="Share" onPress={() => share(item)} />
              <Btn
                grow
                title="Delete"
                active={false}
                onPress={() => remove(item)}
              />
            </View>
          </View>
        )}
      />
      <Modal
        visible={!!asked}
        transparent
        animationType="fade"
        onRequestClose={() => setAsked(null)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            padding: 24,
            backgroundColor: "rgba(0,0,0,0.7)",
          }}
        >
          <View style={s.card}>
            <Text style={s.heading}>Finished posting?</Text>
            <Text style={s.note}>
              Delete only after your status has been sent.
            </Text>
            <View style={s.row}>
              <Btn
                grow
                title="Keep for now"
                active={false}
                onPress={() => setAsked(null)}
              />
              <Btn grow title="Delete now" onPress={() => remove(asked)} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
