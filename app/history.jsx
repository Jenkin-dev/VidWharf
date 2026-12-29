import { useState } from "react";
import { FlatList, Text, View, Modal } from "react-native";
import Ytdlp from "../modules/ytdlp";
import { getFiles, removeFile } from "../lib/store";
import { Btn, s } from "../lib/ui";
import { useCallback } from "react";
import { AppState } from "react-native";
import { File } from "expo-file-system";
import { useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import { friendlyError } from "../lib/errors";

const existingFiles = () =>
  getFiles().filter((f) => {
    try {
      return new File(f.uri).exists;
    } catch {
      return false;
    }
  });

export default function History() {
  const [files, setFiles] = useState(existingFiles());
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(null);

  useFocusEffect(
    useCallback(() => {
      setFiles(existingFiles());
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") setFiles(existingFiles());
      });
      return () => sub.remove();
    }, []),
  );
  const act = (task) => task.catch((e) => setMessage(friendlyError(e)));

  async function remove(f) {
    try {
      await Ytdlp.remove(f.uri);
    } catch (e) {
      return setMessage(friendlyError(e));
    }
    removeFile(f.id);
    setFiles(existingFiles());
  }

  return (
    <>
      <FlatList
        style={s.screen}
        contentContainerStyle={s.content}
        data={files}
        keyExtractor={(f) => String(f.id)}
        ListHeaderComponent={
          message ? <Text style={s.text}>{message}</Text> : null
        }
        ListEmptyComponent={<Text style={s.text}>Nothing saved yet.</Text>}
        renderItem={({ item }) => (
          <View style={s.card}>
            {item.mime.startsWith("video/") && (
              <Image
                source={{ uri: item.uri }}
                style={{ height: 160, borderRadius: 12 }}
                contentFit="cover"
              />
            )}
            <Text style={s.text}>{item.name}</Text>
            <View style={s.row}>
              <Btn
                title="Open"
                onPress={() => act(Ytdlp.open(item.uri, item.mime))}
              />
              <Btn
                title="Share"
                active={false}
                onPress={() => act(Ytdlp.share(item.uri, item.mime))}
              />
              <Btn
                title="Delete"
                active={false}
                onPress={() => setPending(item)}
              />
            </View>
          </View>
        )}
      />
      <Modal
        visible={!!pending}
        transparent
        animationType="fade"
        onRequestClose={() => setPending(null)}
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
            <Text style={s.heading}>Delete this download?</Text>
            <Text style={s.text} numberOfLines={2}>
              {pending?.name}
            </Text>
            <Text style={s.note}>
              The file will be removed from your phone.
            </Text>
            <View style={s.row}>
              <Btn
                grow
                title="Cancel"
                active={false}
                onPress={() => setPending(null)}
              />
              <Btn
                grow
                title="Delete"
                onPress={() => {
                  remove(pending);
                  setPending(null);
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
