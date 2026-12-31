import { useEffect, useState } from "react";
import { ScrollView, Switch, Text, View } from "react-native";
import { Stack } from "expo-router";
import Ytdlp from "../modules/ytdlp";
import { get, set } from "../lib/store";
import { friendlyError } from "../lib/errors";
import { gb, LOW, storage } from "../lib/storage";
import { Btn, colors, s } from "../lib/ui";
import { NavCard } from "../lib/NavCard";

function Toggle({ label, name, note, onChange }) {
  const [on, setOn] = useState(get(name) === "true");
  return (
    <View style={{ gap: 4 }}>
      <View style={s.between}>
        <Text style={[s.text, { flex: 1 }]}>{label}</Text>
        <Switch
          value={on}
          thumbColor={colors.white}
          trackColor={{ true: colors.purple, false: colors.line }}
          onValueChange={(v) => {
            setOn(v);
            set(name, v);
            onChange?.(v);
          }}
        />
      </View>
      {!!note && <Text style={s.note}>{note}</Text>}
    </View>
  );
}

function Storage() {
  const space = storage();
  if (!space) return null;
  const low = space.free < LOW;
  return (
    <View style={s.card}>
      <Text style={s.heading}>Phone storage</Text>
      <Text style={s.text}>
        {gb(space.free)} free of {gb(space.total)} ({space.percent}% left)
      </Text>
      {/* The filled part is used space */}
      <View style={s.track}>
        <View
          style={[
            s.fill,
            {
              width: `${100 - space.percent}%`,
              backgroundColor: low ? "#FF6B6B" : colors.cyan,
            },
          ]}
        />
      </View>
      <Text style={s.note}>
        {low
          ? "Storage is low. Free some space before downloading."
          : `${100 - space.percent}% used`}
      </Text>
    </View>
  );
}

export default function Settings() {
  const [quality, setQuality] = useState(get("quality") || "720p");
  const [m4a, setM4a] = useState(get("m4a") === "true");
  const [version, setVersion] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const readVersion = () =>
    Ytdlp.version()
      .then(setVersion)
      .catch(() => {});

  useEffect(() => {
    readVersion();
  }, []);

  const pick = (q) => {
    setQuality(q);
    set("quality", q);
  };

  async function update() {
    setBusy(true);
    setMessage("Checking for an update…");
    try {
      await Ytdlp.update(get("nightly") === "true");
      set("lastUpdate", Date.now());
      setMessage("VidWharf is up to date");
    } catch (e) {
      console.log(e);
      setMessage(friendlyError(e, "Update failed. Please try again."));
    }
    await readVersion();
    setBusy(false);
  }

  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={[s.content, { paddingBottom: 40 }]}
    >
      <Stack.Screen options={{ title: "Settings" }} />
      <Storage />
      <View style={s.card}>
        <Text style={s.heading}>Default quality</Text>
        <View style={s.row}>
          {["360p", "720p", "1080p", "MP3", ...(m4a ? ["M4A"] : [])].map(
            (q) => (
              <Btn
                grow
                key={q}
                title={q}
                active={q === quality}
                onPress={() => pick(q)}
              />
            ),
          )}
        </View>
      </View>
      <View style={s.card}>
        <Text style={s.heading}>Audio</Text>
        <Toggle
          label="Show M4A option"
          name="m4a"
          onChange={(v) => {
            setM4a(v);
            if (!v && quality === "M4A") pick("MP3");
          }}
          note="M4A is usually quicker to save and keeps sound quality well, but some older players and car stereos cannot play it. MP3 plays almost everywhere, but converting takes longer."
        />
      </View>
      <View style={s.card}>
        <Text style={s.heading}>Downloads</Text>
        <Toggle label="English subtitles" name="subs" />
        <Toggle
          label="Automatic captions"
          name="autoCaptions"
          note="Uses the site’s computer-made English captions when offered. They can contain mistakes."
        />
        <Toggle label="Wi-Fi only" name="wifiOnly" />
        <Toggle
          label="Data saver"
          name="dataSaver"
          note="Downloads videos in 360p on mobile data."
        />
      </View>
      <View style={s.card}>
        <Text style={s.heading}>Updates</Text>
        <Toggle label="Nightly builds" name="nightly" />
        <Btn
          title="Update VidWharf now"
          active={false}
          disabled={busy}
          onPress={update}
        />
        {!!message && <Text style={s.note}>{message}</Text>}
        <Text style={s.note}>Engine Version: {version}</Text>
      </View>
      <NavCard
        href="/help"
        icon="help-circle"
        title="Help"
        subtitle="How VidWharf works"
      />
    </ScrollView>
  );
}
