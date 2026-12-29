import { useEffect, useState } from "react";
import {
  PermissionsAndroid,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Network from "expo-network";
import { Image } from "expo-image";
import { Link } from "expo-router";
import Ytdlp from "../modules/ytdlp";
import { addFile, get, set } from "../lib/store";
import { Btn, colors, s } from "../lib/ui";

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
  const [quality, setQuality] = useState("720p");
  const [subs, setSubs] = useState(false);
  const [playlist, setPlaylist] = useState(false);
  const [wifiOnly, setWifiOnly] = useState(get("wifiOnly") === "true");
  const [nightly, setNightly] = useState(get("nightly") === "true");
  const [jobs, setJobs] = useState([]);
  const [message, setMessage] = useState("");
  const [version, setVersion] = useState("");
  const [busy, setBusy] = useState(true);

  const patch = (id, change) =>
    setJobs((all) => all.map((j) => (j.id === id ? { ...j, ...change } : j)));

  async function update(channel) {
    setBusy(true);
    setMessage("Checking for a yt-dlp update…");
    try {
      await Ytdlp.update(channel);
      set("lastUpdate", Date.now());
      setMessage("yt-dlp is up to date");
    } catch (e) {
      console.log(e);
      setMessage(`Update failed: ${e.message}`);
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
        setInfo(null);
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
    setMessage("Getting details…");
    try {
      setInfo(JSON.parse(await Ytdlp.getInfo(url.trim())));
      setMessage("");
    } catch (e) {
      setMessage(e.message);
    }
  }

  async function download() {
    if (
      wifiOnly &&
      (await Network.getNetworkStateAsync()).type !==
        Network.NetworkStateType.WIFI
    ) {
      return setMessage("Connect to Wi-Fi, or turn off Wi-Fi only");
    }
    const id = String(Date.now());
    const link = url.trim();
    const args = [
      ...QUALITY[quality],
      playlist ? "--yes-playlist" : "--no-playlist",
    ];
    if (subs && quality !== "MP3")
      args.push("--write-subs", "--sub-langs", "en.*", "--embed-subs");
    setJobs((all) => [
      {
        id,
        name: info?.title || link,
        stage: "Preparing",
        percent: 0,
        running: true,
      },
      ...all,
    ]);
    setUrl("");
    setInfo(null);
    try {
      (await Ytdlp.download(id, link, args)).forEach(addFile);
      patch(id, {
        stage: "Saved to Downloads/VidWharf",
        running: false,
        percent: 100,
      });
    } catch (e) {
      console.log(e);
      patch(id, { stage: `Failed or cancelled: ${e.message}`, running: false });
    }
  }

  const bytes = info?.filesize_approx || info?.filesize;
  const toggle = (label, value, onChange) => (
    <View style={s.row} key={label}>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.cyan }}
      />
      <Text style={s.text}>{label}</Text>
    </View>
  );

  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.content}
      keyboardShouldPersistTaps="handled"
    >
      <Image
        source={require("../assets/logo.png")}
        style={{ height: 120 }}
        contentFit="contain"
      />
      <Text style={[s.text, { textAlign: "center", fontStyle: "italic" }]}>
        Beyond the stream
      </Text>
      <TextInput
        style={s.input}
        value={url}
        onChangeText={(t) => {
          setUrl(t);
          setInfo(null);
        }}
        placeholder="Paste a video link"
        placeholderTextColor="#A5A0D0"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <View style={s.row}>
        <Btn
          title="Paste"
          active={false}
          onPress={async () =>
            setUrl(findLink(await Clipboard.getStringAsync()) || "")
          }
        />
        <Btn
          title="Preview"
          active={false}
          disabled={!url || busy}
          onPress={preview}
        />
        <Btn title="Download" disabled={!url || busy} onPress={download} />
      </View>
      {info && (
        <View style={s.card}>
          <Image
            source={info.thumbnail}
            style={{ height: 180, borderRadius: 8 }}
          />
          <Text style={s.text}>{info.title}</Text>
          {!!bytes && (
            <Text style={s.text}>
              About {(bytes / 1048576).toFixed(0)} MB at best quality
            </Text>
          )}
        </View>
      )}
      <View style={s.row}>
        {Object.keys(QUALITY).map((q) => (
          <Btn
            key={q}
            title={q}
            active={q === quality}
            onPress={() => setQuality(q)}
          />
        ))}
      </View>
      {toggle("English subtitles", subs, setSubs)}
      {toggle("Whole playlist", playlist, setPlaylist)}
      {toggle("Wi-Fi only", wifiOnly, (v) => {
        setWifiOnly(v);
        set("wifiOnly", v);
      })}
      {!!message && <Text style={s.text}>{message}</Text>}
      {jobs.map((j) => (
        <View style={s.card} key={j.id}>
          <Text style={s.text} numberOfLines={1}>
            {j.name}
          </Text>
          <Text style={{ color: colors.cyan }}>
            {j.stage}
            {j.running ? ` ${j.percent.toFixed(0)}%` : ""}
          </Text>
          {j.running && (
            <Btn title="Cancel" onPress={() => Ytdlp.cancel(j.id)} />
          )}
        </View>
      ))}
      <Link href="/history" style={{ color: colors.cyan }}>
        View saved downloads
      </Link>
      {toggle("Nightly yt-dlp builds", nightly, (v) => {
        setNightly(v);
        set("nightly", v);
      })}
      <Btn
        title="Update yt-dlp now"
        active={false}
        disabled={busy || jobs.some((j) => j.running)}
        onPress={() => update(nightly)}
      />
      <Text style={s.text}>yt-dlp {version}</Text>
    </ScrollView>
  );
}
