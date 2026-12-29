import { useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import Ytdlp from '../modules/ytdlp';
import { getFiles, removeFile } from '../lib/store';
import { Btn, s } from '../lib/ui';

export default function History() {
  const [files, setFiles] = useState(getFiles);
  const [message, setMessage] = useState('');
  const act = (task) => task.catch((e) => setMessage(e.message));

  async function remove(f) {
    try { await Ytdlp.remove(f.uri); } catch (e) { return setMessage(e.message); }
    removeFile(f.id);
    setFiles(getFiles());
  }

  return (
    <FlatList style={s.screen} contentContainerStyle={s.content} data={files} keyExtractor={(f) => String(f.id)}
      ListHeaderComponent={message ? <Text style={s.text}>{message}</Text> : null}
      ListEmptyComponent={<Text style={s.text}>Nothing saved yet.</Text>}
      renderItem={({ item }) => (
        <View style={s.card}>
          <Text style={s.text}>{item.name}</Text>
          <View style={s.row}>
            <Btn title="Open" onPress={() => act(Ytdlp.open(item.uri, item.mime))} />
            <Btn title="Share" active={false} onPress={() => act(Ytdlp.share(item.uri, item.mime))} />
            <Btn title="Delete" active={false} onPress={() => remove(item)} />
          </View>
        </View>
      )} />
  );
}
