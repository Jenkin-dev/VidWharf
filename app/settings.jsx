import { useEffect, useState } from "react";
import { ScrollView, Switch, Text, View } from "react-native";
import { Stack } from "expo-router";
import Ytdlp from "../modules/ytdlp";
import { get, set } from "../lib/store";
import { friendlyError } from "../lib/errors";
import { Btn, colors, s } from "../lib/ui";
import { NavCard } from "../lib/NavCard";
function Toggle({ label, name }) {
  const [on, setOn] = useState(get(name) === "true");
  return (
    <View style={s.between}>
      <Text style={s.text}>{label}</Text>
      <Switch
        value={on}
        onValueChange={(v) => {
          setOn(v);
          set(name, v);
        }}
        thumbColor={colors.white}
        trackColor={{ true: colors.purple, false: colors.line }}
      />
    </View>
  );
}

export default function Settings() {
  const [quality, setQuality] = useState(get("quality") || "720p");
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
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: "Settings" }} />
      <View style={s.card}>
        <Text style={s.heading}>Default quality</Text>
        <View style={s.row}>
          {["360p", "720p", "1080p", "MP3"].map((q) => (
            <Btn
              grow
              key={q}
              title={q}
              active={q === quality}
              onPress={() => {
                setQuality(q);
                set("quality", q);
              }}
            />
          ))}
        </View>
      </View>
      <View style={s.card}>
        <Text style={s.heading}>Downloads</Text>
        <Toggle label="English subtitles" name="subs" />
        <Toggle label="Wi-Fi only" name="wifiOnly" />
        <Toggle label="Data saver" name="dataSaver" />
        <Text style={s.note}>Downloads videos in 360p on mobile data.</Text>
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
