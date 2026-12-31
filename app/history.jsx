import { useCallback, useState } from "react";
import {
  AppState,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { File } from "expo-file-system";
import { Image } from "expo-image";
import { Stack, useFocusEffect } from "expo-router";
import Ytdlp from "../modules/ytdlp";
import * as Clipboard from "expo-clipboard";
import { getFiles, platform, removeFile, set } from "../lib/store";
import { friendlyError } from "../lib/errors";
import { mb } from "../lib/size";
import { Btn, Chip, colors, s } from "../lib/ui";

const FILTERS = ["All", "Video", "Audio"];
const SORTS = ["Newest", "Oldest", "Name", "Size"];

// Subtitle files are kept on the phone but not listed as downloads
const isSubtitle = (name) => /\.(srt|vtt|ass)( \(\d+\))?$/i.test(name);
const subtitlesFor = (video, all) => {
  const base = video.name.replace(/\.\w+$/, "") + ".";
  return all.filter((f) => isSubtitle(f.name) && f.name.startsWith(base));
};

// Saved files that are still on the phone, newest first
const existingFiles = () => {
  const all = getFiles();
  return all
    .filter((f) => !isSubtitle(f.name))
    .flatMap((f) => {
      try {
        const file = new File(f.uri);
        return file.exists
          ? [
              {
                ...f,
                size: file.size || 0,
                subs: subtitlesFor(f, all).length > 0,
              },
            ]
          : [];
      } catch {
        return [];
      }
    });
};

const order = {
  Newest: (a, b) => b.id - a.id,
  Oldest: (a, b) => a.id - b.id,
  Name: (a, b) => a.name.localeCompare(b.name),
  Size: (a, b) => b.size - a.size,
};

// "My video [abc123].mp4" is shown as "My video"
const title = (name) => name.replace(/(\s\[[^\]]*\])?\.\w+$/, "");

// Scrolls sideways, so more sites never add more lines
const ChipRow = ({ options, value, onChange }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    contentContainerStyle={{ gap: 8 }}
    keyboardShouldPersistTaps="handled"
  >
    {options.map((o) => (
      <Chip
        key={o}
        title={o}
        active={o === value}
        onPress={() => onChange(o)}
      />
    ))}
  </ScrollView>
);

export default function History() {
  const [files, setFiles] = useState(existingFiles);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [sort, setSort] = useState("Newest");
  const [site, setSite] = useState("All sites");
  const [open, setOpen] = useState(false);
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

  const act = (task) => {
    setMessage("");
    task.catch((e) => setMessage(friendlyError(e)));
  };

  async function remove(f) {
    setPending(null);
    try {
      await Ytdlp.remove(f.uri);
    } catch (e) {
      return setMessage(friendlyError(e));
    }
    removeFile(f.id);
    // Its subtitle files are no longer needed
    for (const sub of subtitlesFor(f, getFiles())) {
      try {
        await Ytdlp.remove(sub.uri);
      } catch (e) {
        console.log(e);
      }
      removeFile(sub.id);
    }
    setFiles(existingFiles());
  }

  const sites = [
    "All sites",
    ...new Set(files.map((f) => platform(f.link)).filter(Boolean)),
  ];
  const activeSite = sites.includes(site) ? site : "All sites";
  const changed = sort !== "Newest" || activeSite !== "All sites";
  const shown = files
    .filter(
      (f) =>
        (activeSite === "All sites" || platform(f.link) === activeSite) &&
        (filter === "All" || f.mime.startsWith(`${filter.toLowerCase()}/`)) &&
        f.name.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort(order[sort]);
  const total = shown.reduce((sum, f) => sum + f.size, 0);

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: "Downloads" }} />
      <View style={{ padding: 16, paddingBottom: 0, gap: 10 }}>
        <TextInput
          style={s.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Search downloads"
          placeholderTextColor={colors.muted}
        />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {FILTERS.map((f) => (
            <Chip
              key={f}
              title={f}
              active={f === filter}
              onPress={() => setFilter(f)}
            />
          ))}
          <View style={{ flex: 1 }} />
          <Chip
            title={changed ? "Filter •" : "Filter"}
            active={open}
            onPress={() => setOpen(!open)}
          />
        </View>
        {open && (
          <View style={{ gap: 8 }}>
            <Text style={s.note}>Sort by</Text>
            <ChipRow options={SORTS} value={sort} onChange={setSort} />
            {sites.length > 1 && (
              <>
                <Text style={s.note}>Site</Text>
                <ChipRow
                  options={sites}
                  value={activeSite}
                  onChange={setSite}
                />
              </>
            )}
          </View>
        )}
        <Text style={s.note}>
          {shown.length} {shown.length === 1 ? "file" : "files"}
          {total ? ` · ${mb(total)}` : ""}
        </Text>
        {!!message && <Text style={s.note}>{message}</Text>}
      </View>

      <FlatList
        data={shown}
        keyExtractor={(f) => String(f.id)}
        contentContainerStyle={[s.content, { paddingBottom: 40 }]}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={{ alignItems: "center", paddingTop: 60, gap: 8 }}>
            <Text style={s.heading}>
              {files.length ? "No matches" : "Nothing saved yet"}
            </Text>
            <Text style={s.note}>
              {files.length
                ? "Try another search or filter."
                : "Your downloads will appear here."}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const video = item.mime.startsWith("video/");
          return (
            <View style={[s.card, { padding: 0, overflow: "hidden", gap: 0 }]}>
              <Pressable onPress={() => act(Ytdlp.open(item.uri, item.mime))}>
                {video ? (
                  <Image
                    source={{ uri: item.uri }}
                    style={styles.thumb}
                    contentFit="cover"
                  />
                ) : (
                  <View style={[styles.thumb, styles.audio]}>
                    <Text style={{ color: colors.cyan, fontSize: 40 }}>♪</Text>
                  </View>
                )}
              </Pressable>
              <View style={{ padding: 14, gap: 12 }}>
                <Text style={s.heading} numberOfLines={2}>
                  {title(item.name)}
                </Text>
                {!!item.size && <Text style={s.note}>{mb(item.size)}</Text>}
                {item.subs && (
                  <Text style={{ color: colors.cyan }}>
                    CC · Subtitles available
                  </Text>
                )}
                <View style={s.row}>
                  <Btn
                    grow
                    title="Open"
                    onPress={() => act(Ytdlp.open(item.uri, item.mime))}
                  />
                  <Btn
                    grow
                    title="Share"
                    active={false}
                    onPress={() => act(Ytdlp.share(item.uri, item.mime))}
                  />
                  <Btn
                    grow
                    title="Delete"
                    active={false}
                    onPress={() => setPending(item)}
                  />
                </View>
                {!!item.link && (
                  <Btn
                    title="Copy original link"
                    active={false}
                    onPress={async () => {
                      await Clipboard.setStringAsync(item.link);
                      set("lastClip", item.link);
                      setMessage("Link copied.");
                    }}
                  />
                )}
              </View>
            </View>
          );
        }}
      />

      <Modal
        visible={!!pending}
        transparent
        animationType="fade"
        onRequestClose={() => setPending(null)}
      >
        <View style={styles.shade}>
          <View style={s.card}>
            <Text style={s.heading}>Delete this download?</Text>
            <Text style={s.text} numberOfLines={2}>
              {pending && title(pending.name)}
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
              <Btn grow title="Delete" onPress={() => remove(pending)} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: { height: 180, width: "100%" },
  audio: {
    height: 90,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
  shade: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(0,0,0,0.7)",
  },
});
