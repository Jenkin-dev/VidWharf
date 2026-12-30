import { useEffect, useState, useRef, useCallback } from "react";
import { friendlyError } from "../lib/errors";
import { useFocusEffect } from "expo-router";
import {
  PermissionsAndroid,
  ActivityIndicator,
  ScrollView,
  Switch,
  Text,
  TextInput,
  Pressable,
  View,
} from "react-native";
import { amount, estimate, mb } from "../lib/size";
import * as Clipboard from "expo-clipboard";
import * as Network from "expo-network";
import { Image } from "expo-image";
import { Link, Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ytdlp from "../modules/ytdlp";
import { addFile, get, set } from "../lib/store";
import { Bar, Btn, colors, s, Waves } from "../lib/ui";

const QUALITY = {
  "360p": ["-f", "bv*+ba/b", "-S", "res:360", "--merge-output-format", "mp4"],
  "720p": ["-f", "bv*+ba/b", "-S", "res:720", "--merge-output-format", "mp4"],
  "1080p": ["-f", "bv*+ba/b", "-S", "res:1080", "--merge-output-format", "mp4"],
  MP3: ["-x", "--audio-format", "mp3"],
};
const DAY = 24 * 60 * 60 * 1000;
const findLink = (text) => text?.match(/https:\/\/\S+/)?.[0];

export default function Home() {
  const [url, setUrl] = useState("");
  const [info, setInfo] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [playlist, setPlaylist] = useState(false);
  const [quality, setQuality] = useState(get("quality") || "720p");
  const [subs, setSubs] = useState(get("subs") === "true");
  const [wifiOnly, setWifiOnly] = useState(get("wifiOnly") === "true");

  useFocusEffect(
    useCallback(() => {
      setQuality(get("quality") || "720p");
      setSubs(get("subs") === "true");
      setWifiOnly(get("wifiOnly") === "true");
    }, []),
  );
  const [nightly, setNightly] = useState(get("nightly") === "true");
  const [jobs, setJobs] = useState([]);
  const [message, setMessage] = useState("");
  const [version, setVersion] = useState("");
  const [busy, setBusy] = useState(true);
  const cancelled = useRef(new Set());
  const running = useRef(new Set());
  const insets = useSafeAreaInsets();

  const patch = (id, change) =>
    setJobs((all) => all.map((j) => (j.id === id ? { ...j, ...change } : j)));

  async function update(channel) {
    setBusy(true);
    setMessage("Checking for server update…");
    try {
      await Ytdlp.update(channel);
      set("lastUpdate", Date.now());
      setMessage("VidWharf is up to date");
    } catch (e) {
      console.log(e);
      // update failed
      setMessage(friendlyError(e, "Update failed. Please try again."));

      // preview
      setMessage(friendlyError(e, "Couldn't get the video details."));
    }
    try {
      setVersion(await Ytdlp.version());
    } catch {}
    setBusy(false);
  }

  useEffect(() => {
    PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS");
    const receive = (text) => {
      const link = findLink(text);
      if (link) {
        setUrl(link);
      }
    };
    receive(Ytdlp.getSharedText());
    const share = Ytdlp.addListener("onShare", (e) => receive(e.text));
    const files = {};
    const progress = Ytdlp.addListener(
      "onProgress",
      ({ id, percent, line }) => {
        let stage;
        if (line.startsWith("[info]")) files[id] = 0;
        if (line.includes("[download] Destination:")) {
          files[id] = (files[id] || 0) + 1;
          const separate = /\.f[^.\\/]+\.\w+$/.test(line.trim());
          stage = !separate
            ? "Downloading"
            : files[id] === 1
              ? "Downloading video"
              : "Downloading audio";
        }
        if (line.startsWith("[Merger]")) stage = "Merging audio and video";
        if (line.startsWith("[ExtractAudio]")) stage = "Converting to MP3";

        const size = amount(line, percent);
        if (size) patch(id, { size });
        patch(id, {
          ...(stage && { stage }),
          ...(percent >= 0 && { percent }),
        });
      },
    );
    // Automatic update, at most once a day
    if (Date.now() - Number(get("lastUpdate") || 0) > DAY) update(nightly);
    else
      Ytdlp.version()
        .then(setVersion)
        .catch(() => {})
        .finally(() => setBusy(false));
    return () => {
      share.remove();
      progress.remove();
    };
  }, []);

  async function preview() {
    const link = url.trim();
    setPreviewing(true);
    setMessage("");
    try {
      setInfo({ ...JSON.parse(await Ytdlp.getInfo(link)), link });
    } catch (e) {
      console.log(e);
      setMessage(friendlyError(e, "Couldn't get the video details."));
    } finally {
      setPreviewing(false);
    }
  }

  async function start(job) {
    const { id, link, args } = job;
    if (
      wifiOnly &&
      (await Network.getNetworkStateAsync()).type !==
        Network.NetworkStateType.WIFI
    ) {
      return setMessage("Connect to Wi-Fi, or turn off Wi-Fi only");
    }

    const key = `${link} ${args.join(" ")}`;
    if (running.current.has(key))
      return setMessage("This video is already downloading.");
    running.current.add(key);
    cancelled.current.delete(id);
    setJobs((all) => [
      { ...job, stage: "Preparing", percent: 0, running: true, failed: false },
      ...all.filter((j) => j.id !== id),
    ]);
    try {
      (await Ytdlp.download(id, link, args)).forEach(addFile);
      patch(id, {
        stage: "Saved to Downloads/VidWharf",

        running: false,
        percent: 100,
      });
    } catch (e) {
      console.log(e);
      const stage = cancelled.current.has(id)
        ? "Cancelled"
        : friendlyError(e, "Couldn't download this video.");
      patch(id, { stage, running: false, failed: true });
    } finally {
      running.current.delete(key);
    }
  }

  function download(link = url.trim()) {
    const args = [
      ...QUALITY[quality],
      playlist ? "--yes-playlist" : "--no-playlist",
    ];
    if (subs && quality !== "MP3")
      args.push("--write-subs", "--sub-langs", "en.*", "--embed-subs");
    setMessage("");
    start({
      id: String(Date.now()),
      link,
      args,
      name: info?.link === link ? info.title : link,
    });
    setUrl("");
  }

  const bytes = info?.filesize_approx || info?.filesize;
  const toggle = (label, value, onChange) => (
    <View style={s.between} key={label}>
      <Text style={s.text}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        thumbColor={colors.white}
        trackColor={{ true: colors.purple, false: colors.line }}
      />
    </View>
  );

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <Waves />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          s.content,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 90 },
        ]}
      >
        <View style={{ alignItems: "center" }}>
          <Image
            source={require("../assets/logo.png")}
            style={{ width: 150, height: 110 }}
            contentFit="contain"
          />
          <Text style={s.title}>VidWharf</Text>
          <Text style={s.tagline}>Beyond the stream</Text>
        </View>

        <View style={s.card}>
          <TextInput
            style={s.input}
            value={url}
            onChangeText={(t) => {
              setUrl(t);
            }}
            placeholder="Paste a video link"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View style={s.row}>
            <Btn
              grow
              title="Paste"
              active={false}
              onPress={async () => {
                setUrl(findLink(await Clipboard.getStringAsync()) || "");
              }}
            />
            <Btn
              grow
              title={previewing ? "Loading…" : "Preview"}
              active={false}
              disabled={!url || busy || previewing}
              onPress={preview}
            />
          </View>
          <View style={s.row}>
            {Object.keys(QUALITY).map((q) => (
              <Btn
                grow
                key={q}
                title={q}
                active={q === quality}
                onPress={() => setQuality(q)}
              />
            ))}
          </View>
          <Btn
            big
            title="Download"
            disabled={!url || busy}
            onPress={() => download()}
          />
        </View>

        {!!message && <Text style={s.note}>{message}</Text>}
        {previewing && <ActivityIndicator size="large" color={colors.cyan} />}
        {info && (
          <View style={[s.card, { gap: 14, padding: 16 }]}>
            <Image
              source={info.thumbnail}
              style={{ height: 190, borderRadius: 12 }}
              contentFit="cover"
            />
            <Text style={s.heading} numberOfLines={2}>
              {info.title}
            </Text>

            <View>
              {Object.keys(QUALITY).map((q) => {
                const bytes = estimate(info, q);
                const selected = q === quality;
                return (
                  <Pressable
                    key={q}
                    onPress={() => setQuality(q)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      paddingVertical: 12,
                      borderTopWidth: 1,
                      borderTopColor: colors.line,
                    }}
                  >
                    <View
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 10,
                        borderWidth: 2,
                        borderColor: selected ? colors.cyan : colors.muted,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {selected && (
                        <View
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 5,
                            backgroundColor: colors.cyan,
                          }}
                        />
                      )}
                    </View>
                    <Text style={[s.text, { flex: 1, fontSize: 15 }]}>{q}</Text>
                    <Text style={s.note}>
                      {bytes ? `About ${mb(bytes)}` : "Size unknown"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Btn
              big
              title={`Download ${quality}`}
              disabled={busy}
              onPress={() => download(info.link)}
            />
          </View>
        )}
        {jobs.some((j) => !j.running) && (
          <Btn
            title="Clear recents"
            active={false}
            onPress={() => setJobs((all) => all.filter((j) => j.running))}
          />
        )}
        {jobs.map((j) => (
          <View style={s.card} key={j.id}>
            <Text style={s.heading} numberOfLines={1}>
              {j.name}
            </Text>
            <Text style={{ color: colors.cyan }}>
              {j.stage}
              {j.running && !!j.size && <Text style={s.note}>{j.size}</Text>}
              {j.running ? ` ${j.percent.toFixed(0)}%` : ""}
            </Text>
            {j.running && <Bar percent={j.percent} />}
            {j.running && (
              <Btn
                title="Cancel"
                active={false}
                onPress={() => {
                  cancelled.current.add(j.id);
                  Ytdlp.cancel(j.id);
                }}
              />
            )}
            {j.failed && <Btn title="Retry" onPress={() => start(j)} />}
          </View>
        ))}

        <Link href="/history" style={s.link}>
          View saved downloads
        </Link>
        <Link href="/settings" style={s.link}>
          Settings
        </Link>

        <View style={s.card}>
          {toggle("Whole playlist", playlist, setPlaylist)}
        </View>
      </ScrollView>
    </View>
  );
}
