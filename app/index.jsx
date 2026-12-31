import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  PermissionsAndroid,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Network from "expo-network";
import { Image } from "expo-image";
import { NavCard } from "../lib/NavCard";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ytdlp from "../modules/ytdlp";
import { friendlyError } from "../lib/errors";
import { isMobileData } from "../lib/network";
import { amount, estimate, mb } from "../lib/size";
import { gb, LOW, storage } from "../lib/storage";
import { deleteExpired } from "../lib/status";
import {
  addFile,
  addStatus,
  get,
  removeLater,
  saveLater,
  set,
} from "../lib/store";
import { Bar, Btn, colors, s, Waves } from "../lib/ui";
import { label, QualityPicker } from "../lib/QualityPicker";

const QUALITY = {
  "144p": ["-f", "bv*+ba/b", "-S", "res:144", "--merge-output-format", "mp4"],
  "360p": ["-f", "bv*+ba/b", "-S", "res:360", "--merge-output-format", "mp4"],
  "480p": ["-f", "bv*+ba/b", "-S", "res:480", "--merge-output-format", "mp4"],
  "720p": ["-f", "bv*+ba/b", "-S", "res:720", "--merge-output-format", "mp4"],
  "1080p": ["-f", "bv*+ba/b", "-S", "res:1080", "--merge-output-format", "mp4"],
  Best: ["-f", "bv*+ba/b", "--merge-output-format", "mp4"],
  MP3: ["-x", "--audio-format", "mp3", "--embed-metadata"],
  M4A: [
    "-f",
    "ba[ext=m4a]/ba/b",
    "-x",
    "--audio-format",
    "m4a",
    "--embed-metadata",
  ],
};
const DAY = 24 * 60 * 60 * 1000;
const LARGE = 200 * 1048576;
const isAudio = (q) => q === "MP3" || q === "M4A";
// 3725 -> "1:02:05"
const time = (total) => {
  const t = Math.floor(total);
  const two = (n) => String(n).padStart(2, "0");
  const h = Math.floor(t / 3600);
  const m = Math.floor(t / 60) % 60;
  return h ? `${h}:${two(m)}:${two(t % 60)}` : `${m}:${two(t % 60)}`;
};
const findLink = (text) => text?.match(/https:\/\/\S+/)?.[0];
// Accepts 90, 1:30 or 1:02:03 and returns seconds
const seconds = (text) =>
  /^(\d+:){0,2}\d+$/.test(text.trim())
    ? text
        .trim()
        .split(":")
        .reduce((total, part) => total * 60 + Number(part), 0)
    : NaN;

export default function Home() {
  const [url, setUrl] = useState("");
  const [info, setInfo] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [playlist, setPlaylist] = useState(false);
  const [clip, setClip] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [quality, setQuality] = useState(get("quality") || "720p");
  const [subs, setSubs] = useState(get("subs") === "true");
  const [wifiOnly, setWifiOnly] = useState(get("wifiOnly") === "true");
  const [jobs, setJobs] = useState([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(true);
  const [dataSaver, setDataSaver] = useState(get("dataSaver") === "true");
  const network = Network.useNetworkState();
  const [m4a, setM4a] = useState(get("m4a") === "true");
  const [space, setSpace] = useState(storage);
  const options = Object.keys(QUALITY).filter((q) => q !== "M4A" || m4a);
  const limited = dataSaver && isMobileData(network.type);
  const allowed = (q) => !limited || isAudio(q) || parseInt(q, 10) <= 360;
  const shown = allowed(quality) ? quality : "360p";
  const [skipped, setSkipped] = useState([]); // playlist positions left out
  const videos = (info?.entries || []).map((v, i) => ({
    ...v,
    position: v?.playlist_index || i + 1,
  }));
  const picked = videos.filter((v) => !skipped.includes(v.position));
  const toggleVideo = (n) =>
    setSkipped((all) =>
      all.includes(n) ? all.filter((x) => x !== n) : [...all, n],
    );
  const fromChapter = useRef(false);
  // Tapping a chapter fills in clip mode; tapping it again turns it off
  function pickChapter(c, selected) {
    fromChapter.current = !selected;
    setClip(!selected);
    setFrom(selected ? "" : time(c.start_time));
    setTo(selected ? "" : time(c.end_time));
  }
  const cancelled = useRef(new Set());
  const running = useRef(new Set());
  const scroll = useRef(null);
  const showPreview = useRef(false);
  const insets = useSafeAreaInsets();

  useFocusEffect(
    useCallback(() => {
      setQuality(get("quality") || "720p");
      setSubs(get("subs") === "true");
      setWifiOnly(get("wifiOnly") === "true");
      setDataSaver(get("dataSaver") === "true");
      setM4a(get("m4a") === "true");
      setSpace(storage());
      const pending = get("pending");
      if (pending) {
        setUrl(pending);
        setInfo(null);
        set("pending", "");
      }
    }, []),
  );

  const patch = (id, change) =>
    setJobs((all) => all.map((j) => (j.id === id ? { ...j, ...change } : j)));

  async function update() {
    setBusy(true);
    setMessage("Checking for server update…");
    try {
      await Ytdlp.update(get("nightly") === "true");
      set("lastUpdate", Date.now());
      setMessage("VidWharf is up to date");
    } catch (e) {
      console.log(e);
      setMessage(friendlyError(e, "Update failed. Please try again."));
    }
    setBusy(false);
  }

  useEffect(() => {
    PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS");
    const receive = (text) => {
      const link = findLink(text);
      if (link) setUrl(link);
    };
    receive(Ytdlp.getSharedText());
    const share = Ytdlp.addListener("onShare", (e) => receive(e.text));
    const files = {};
    const progress = Ytdlp.addListener(
      "onProgress",
      ({ id, percent, line }) => {
        let stage;
        if (line.startsWith("[info]")) files[id] = 0;
        if (
          /\[download\] Destination:.*\.(vtt|srt|ass|ttml|srv\d|json3)\s*$/.test(
            line,
          )
        ) {
          stage = "Getting subtitles";
        } else if (line.includes("[download] Destination:")) {
          files[id] = (files[id] || 0) + 1;
          const separate = /\.f[^.\\/]+\.\w+$/.test(line.trim());
          stage = !separate
            ? "Downloading"
            : files[id] === 1
              ? "Downloading video"
              : "Downloading audio";
        }
        if (line.startsWith("[Merger]")) stage = "Merging audio and video";
        if (line.startsWith("[ExtractAudio]")) stage = "Preparing audio";
        const size = amount(line, percent);
        patch(id, {
          ...(size && { size }),
          ...(stage && { stage }),
          ...(percent >= 0 && { percent }),
        });
      },
    );
    // Automatic update, at most once a day
    if (Date.now() - Number(get("lastUpdate") || 0) > DAY) update();
    else setBusy(false);
    return () => {
      share.remove();
      progress.remove();
    };
  }, []);

  // Fill in a newly copied link when the app opens or comes back
  useEffect(() => {
    async function fill() {
      const link = findLink(await Clipboard.getStringAsync());
      if (!link || link === get("lastClip")) return;
      set("lastClip", link);
      setUrl((current) => current || link);
    }
    fill();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") setTimeout(fill, 500);
    });
    return () => sub.remove();
  }, []);

  const router = useRouter();
  useEffect(() => {
    if (get("welcomed") !== "true")
      setTimeout(() => router.push("/welcome"), 100);
  }, []);

  useEffect(() => {
    deleteExpired();
  }, []);

  // A temporary download for reposting, kept apart from My downloads
  async function quickStatus() {
    const link = findLink(url);
    if (!link) return setMessage("Enter a valid link starting with https://");
    if (/\/playlist\?/.test(link))
      return setMessage("Quick Status works with one video at a time.");
    const saver =
      get("dataSaver") === "true" &&
      isMobileData((await Network.getNetworkStateAsync()).type);
    // H.264 video and AAC audio where available, since WhatsApp accepts them
    const args = [
      "-f",
      "bv*+ba/b",
      "-S",
      `vcodec:h264,res:${saver ? 360 : 720},acodec:aac`,
      "--merge-output-format",
      "mp4",
      "--no-playlist",
    ];
    if (clip) {
      const begin = seconds(from);
      const end = seconds(to);
      if (!(end > begin))
        return setMessage(
          "Enter a start and a later end time, like 1:00 and 1:30.",
        );
      args.push("--download-sections", `*${begin}-${end}`);
    }
    setMessage("");
    setUrl("");
    start({
      id: String(Date.now()),
      link,
      args,
      status: true,
      name: info?.link === link ? info.title : link,
      clip: clip ? `${from.trim()} to ${to.trim()}` : "",
    });
  }

  async function preview() {
    const link = url.trim();
    setPreviewing(true);
    setMessage("");
    showPreview.current = true;
    setInfo(null);
    setSkipped([]);
    if (fromChapter.current) {
      fromChapter.current = false;
      setClip(false);
      setFrom("");
      setTo("");
    }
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
    const key = `${job.status ? "status " : ""}${link} ${args.join(" ")}`;
    if (running.current.has(key))
      return setMessage("This video is already downloading.");
    running.current.add(key);
    cancelled.current.delete(id);
    setJobs((all) => [
      {
        ...job,
        stage: "Preparing",
        percent: 0,
        size: "",
        running: true,
        failed: false,
      },
      ...all.filter((j) => j.id !== id),
    ]);
    scroll.current?.scrollTo({ y: 0, animated: true });
    let noCaptions = false;
    try {
      let files;
      try {
        files = await Ytdlp.download(id, link, args);
      } catch (e) {
        if (cancelled.current.has(id) || !args.includes("--write-subs"))
          throw e;
        console.log(e);
        patch(id, {
          stage: "Captions failed. Trying without them",
          percent: 0,
          size: "",
        });
        files = await Ytdlp.download(id, link, withoutCaptions(args));
        noCaptions = true;
      }
      files.forEach((f) => (job.status ? addStatus(f) : addFile(f, link)));
      removeLater(link);
      setMessage("");
      patch(id, {
        stage: job.status
          ? "Ready. Open Quick Status to share it."
          : noCaptions
            ? "Saved without captions"
            : "Saved to Downloads/VidWharf",
        running: false,
        percent: 100,
      });
    } catch (e) {
      console.log(e);
      const stage = cancelled.current.has(id)
        ? "Cancelled"
        : friendlyError(e, "Couldn't download this video.");
      const captionProblem =
        args.includes("--embed-subs") &&
        !cancelled.current.has(id) &&
        /subtitle|caption|HTTP Error 429|too many requests/i.test(
          String(e?.message),
        );
      patch(id, { stage, running: false, failed: true, captionProblem });
    } finally {
      running.current.delete(key);
    }
  }

  const withoutCaptions = (args) => {
    const drop = ["--embed-subs", "--write-auto-subs", "--write-subs"];
    const paired = ["--sub-langs", "--convert-subs"];
    return args.filter(
      (a, i) =>
        !drop.includes(a) &&
        !paired.includes(a) &&
        !paired.includes(args[i - 1]),
    );
  };

  async function download(link = url.trim()) {
    const network = await Network.getNetworkStateAsync();
    const mobile = isMobileData(network.type);
    const saving =
      get("dataSaver") === "true" &&
      mobile &&
      !isAudio(quality) &&
      !(parseInt(quality, 10) <= 360);
    const chosen = saving ? "360p" : quality;
    const whole = !clip && (playlist || /\/playlist\?/.test(link));
    const args = [
      ...QUALITY[chosen],
      whole ? "--yes-playlist" : "--no-playlist",
    ];
    const auto = get("autoCaptions") === "true";
    if ((subs || auto) && !isAudio(quality)) {
      // Inside the video, plus an .srt file for players that ignore embedded tracks
      args.push(
        "--sub-langs",
        auto ? "en,en-orig" : "en.*",
        "--embed-subs",
        "--write-subs",
        "--convert-subs",
        "srt",
      );
      if (auto) args.push("--write-auto-subs");
    }
    const previewed = info?.link === link;
    if (clip) {
      const begin = seconds(from);
      const end = seconds(to);
      if (!(end > begin))
        return setMessage(
          "Enter a start and a later end time, like 1:00 and 2:30.",
        );
      if (previewed && info.duration && end > info.duration)
        return setMessage("The end time is longer than the video.");
      args.push("--download-sections", `*${begin}-${end}`);
    }
    if (previewed && info.entries && !clip && skipped.length) {
      if (!picked.length) return setMessage("Select at least one video.");
      args.push("--playlist-items", picked.map((v) => v.position).join(","));
    }
    const job = {
      id: String(Date.now()),
      link,
      args,
      name: previewed ? info.title : link,
      clip: clip ? `${from.trim()} to ${to.trim()}` : "",
    };
    const go = () => {
      setMessage(saving ? "Data saver is on: downloading in 360p." : "");
      start(job);
      setUrl("");
    };

    let size = previewed ? estimate(info, chosen) : 0;
    if (clip && previewed && info.duration)
      size *= (seconds(to) - seconds(from)) / info.duration;
    const free = storage()?.free;
    // Merging needs about twice the file size for a moment
    const tight = free !== undefined && (free < LOW / 2 || size * 2 > free);
    const warning = tight
      ? `Your phone is low on storage (${gb(free)} free). The download may fail.`
      : whole && !(previewed && info.entries)
        ? "This may download every video in the playlist."
        : mobile && size > LARGE
          ? `This is about ${mb(size)} on mobile data.`
          : "";
    if (!warning) return go();
    Alert.alert("Start download?", warning, [
      { text: "Cancel", style: "cancel" },
      { text: "Download", onPress: go },
    ]);
  }

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <Waves />
      <ScrollView
        ref={scroll}
        style={{ marginTop: insets.top }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          s.content,
          { paddingTop: 16, paddingBottom: insets.bottom + 90 },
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
            onChangeText={setUrl}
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
              onPress={async () =>
                setUrl(findLink(await Clipboard.getStringAsync()) || "")
              }
            />
            <Btn
              grow
              title={previewing ? "Loading…" : "Preview"}
              active={false}
              disabled={!url || busy || previewing}
              onPress={preview}
            />
          </View>
          <QualityPicker
            value={shown}
            onChange={setQuality}
            m4a={m4a}
            allowed={allowed}
          />
          {limited && (
            <Text style={s.note}>
              Data saver is on: 360p or lower on mobile data.
            </Text>
          )}
          <View style={s.between}>
            <Text style={s.text}>Whole playlist</Text>
            <Switch
              value={playlist}
              onValueChange={setPlaylist}
              thumbColor={colors.white}
              trackColor={{ true: colors.purple, false: colors.line }}
            />
          </View>
          <View style={s.between}>
            <Text style={s.text}>Download a clip only</Text>
            <Switch
              value={clip}
              onValueChange={setClip}
              thumbColor={colors.white}
              trackColor={{ true: colors.purple, false: colors.line }}
            />
          </View>
          {clip && (
            <View style={s.row}>
              <TextInput
                style={[s.input, { flex: 1 }]}
                value={from}
                onChangeText={setFrom}
                placeholder="Start 1:00"
                placeholderTextColor={colors.muted}
                keyboardType="numbers-and-punctuation"
              />
              <TextInput
                style={[s.input, { flex: 1 }]}
                value={to}
                onChangeText={setTo}
                placeholder="End 2:30"
                placeholderTextColor={colors.muted}
                keyboardType="numbers-and-punctuation"
              />
            </View>
          )}
          <Btn
            big
            title="Download"
            disabled={!url || busy}
            onPress={() => download()}
          />
          {(subs || get("autoCaptions") === "true") && !isAudio(shown) && (
            <Text style={s.note}>
              Captions are on. If they fail, VidWharf will try again without
              them.
            </Text>
          )}
        </View>

        <Btn
          title="Quick Status (temporary)"
          active={false}
          disabled={!url || busy}
          onPress={quickStatus}
        />
        <Btn
          title="Save for later"
          active={false}
          disabled={!url}
          onPress={() => {
            const link = findLink(url);
            if (!link)
              return setMessage("Enter a valid link starting with https://");
            saveLater(link);
            setUrl("");
            setMessage("Saved for later.");
          }}
        />
        {space && space.free < LOW && (
          <Text style={[s.note, { color: colors.cyan }]}>
            Low storage: only {gb(space.free)} free.
          </Text>
        )}
        {!!message && <Text style={s.note}>{message}</Text>}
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
              {j.running && j.clip ? "Downloading clip" : j.stage}
              {j.running && j.percent > 0 ? ` ${j.percent.toFixed(0)}%` : ""}
            </Text>
            {j.running && !!j.size && <Text style={s.note}>{j.size}</Text>}
            {!!j.clip && <Text style={s.note}>Clip: {j.clip}</Text>}
            {j.running && j.clip && !j.percent ? (
              <ActivityIndicator color={colors.cyan} />
            ) : (
              j.running && <Bar percent={j.percent} />
            )}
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
            {j.failed && j.captionProblem && (
              <Btn
                title="Retry without captions"
                active={false}
                onPress={() =>
                  start({
                    ...j,
                    args: withoutCaptions(j.args),
                    captionProblem: false,
                  })
                }
              />
            )}
          </View>
        ))}

        {previewing && <ActivityIndicator size="large" color={colors.cyan} />}
        {info && (
          <View
            style={[s.card, { gap: 14, padding: 16 }]}
            onLayout={(e) => {
              if (!showPreview.current) return;
              showPreview.current = false;
              scroll.current?.scrollTo({
                y: e.nativeEvent.layout.y,
                animated: true,
              });
            }}
          >
            {!!info.thumbnail && (
              <Image
                source={info.thumbnail}
                style={{ height: 190, borderRadius: 12 }}
                contentFit="cover"
              />
            )}
            <Text style={s.heading} numberOfLines={2}>
              {info.title}
            </Text>
            {!!info.duration && (
              <Text style={s.note}>Length: {time(info.duration)}</Text>
            )}
            {!!info.chapters?.length && (
              <View>
                <Text style={[s.heading, { marginBottom: 4 }]}>Chapters</Text>
                <Text style={s.note}>Tap one to download only that part.</Text>
                <ScrollView
                  nestedScrollEnabled
                  style={{ maxHeight: 220, marginTop: 8 }}
                >
                  {info.chapters.map((c, i) => {
                    const selected =
                      clip &&
                      from === time(c.start_time) &&
                      to === time(c.end_time);
                    return (
                      <Pressable
                        key={i}
                        onPress={() => pickChapter(c, selected)}
                        style={{
                          flexDirection: "row",
                          gap: 10,
                          padding: 10,
                          borderRadius: 10,
                          backgroundColor: selected
                            ? colors.purple
                            : "transparent",
                        }}
                      >
                        <Text style={[s.text, { flex: 1 }]} numberOfLines={2}>
                          {c.title || `Part ${i + 1}`}
                        </Text>
                        <Text style={selected ? s.text : s.note}>
                          {time(c.start_time)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}
            {info.entries ? (
              <View style={{ gap: 8 }}>
                <View style={s.between}>
                  <Text style={s.note}>
                    {picked.length} of {videos.length} selected
                  </Text>
                  <Pressable
                    onPress={() =>
                      setSkipped(
                        skipped.length ? [] : videos.map((v) => v.position),
                      )
                    }
                  >
                    <Text style={{ color: colors.cyan, padding: 6 }}>
                      {skipped.length ? "Select all" : "Clear all"}
                    </Text>
                  </Pressable>
                </View>
                {videos.map((v) => {
                  const on = !skipped.includes(v.position);
                  return (
                    <Pressable
                      key={v.position}
                      onPress={() => toggleVideo(v.position)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        paddingVertical: 6,
                      }}
                    >
                      <Image
                        source={v.thumbnail || v.thumbnails?.[0]?.url}
                        contentFit="cover"
                        style={{
                          width: 72,
                          height: 44,
                          borderRadius: 8,
                          backgroundColor: colors.bg,
                        }}
                      />
                      <Text style={[s.text, { flex: 1 }]} numberOfLines={2}>
                        {v.title || "Unavailable video"}
                      </Text>
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          borderWidth: 2,
                          borderColor: on ? colors.cyan : colors.muted,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {on && (
                          <View
                            style={{
                              width: 12,
                              height: 12,
                              borderRadius: 3,
                              backgroundColor: colors.cyan,
                            }}
                          />
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            {info.entries ? (
              <QualityPicker
                value={shown}
                onChange={setQuality}
                m4a={m4a}
                allowed={allowed}
              />
            ) : (
              <View>
                {options.map((q) => {
                  const bytes = estimate(info, q);
                  const selected = q === shown;
                  return (
                    <Pressable
                      key={q}
                      disabled={!allowed(q)}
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
                        opacity: allowed(q) ? 1 : 0.4,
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
                      <Text style={[s.text, { flex: 1, fontSize: 15 }]}>
                        {label(q)}
                      </Text>
                      <Text style={s.note}>
                        {bytes ? `About ${mb(bytes)}` : "Size unknown"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            <Btn
              big
              title={
                info.entries
                  ? `Download ${picked.length} in ${shown}`
                  : clip
                    ? `Download ${from || "?"}–${to || "?"} in ${shown}`
                    : `Download ${shown}`
              }
              disabled={busy || (!!info.entries && !picked.length)}
              onPress={() => download(info.link)}
            />
          </View>
        )}

        <NavCard
          href="/status"
          icon="time"
          title="Quick Status"
          subtitle="Share, then delete"
        />
        <NavCard
          href="/later"
          icon="bookmark"
          title="Saved for later"
          subtitle="Links to download when you are ready"
        />
        <NavCard
          href="/history"
          icon="download"
          title="My downloads"
          subtitle="Open, share and manage files"
        />
        <NavCard
          href="/settings"
          icon="settings"
          title="Settings"
          subtitle="Quality, Wi-Fi and updates"
        />
      </ScrollView>
    </View>
  );
}
