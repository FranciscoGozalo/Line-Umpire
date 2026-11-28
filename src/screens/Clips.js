/* Test clips: what the camera recorded, each with a note of what the app knew (the court it found, the lens).
   Share them (AirDrop, Files, Mail) so the ball finder can be tuned on your court. */
import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Sharing from 'expo-sharing';
import { File } from 'expo-file-system';
import { clipsDirectory } from '../clips';
import { Button, C, Panel, T } from '../ui/kit';

function listClips() {
  const dir = clipsDirectory();
  if (!dir.exists) return [];
  return dir.list()
    .filter((f) => f instanceof File && f.name.endsWith('.mov'))
    .map((f) => ({ file: f, name: f.name, size: f.size || 0, note: new File(dir, f.name.replace(/\.mov$/, '.json')) }))
    .sort((a, b) => (a.name < b.name ? 1 : -1));
}

export default function Clips({ go, setNote }) {
  const inset = useSafeAreaInsets();
  const [clips, setClips] = useState([]);
  const refresh = useCallback(() => { try { setClips(listClips()); } catch (e) { setClips([]); } }, []);
  useEffect(refresh, [refresh]);

  async function share(file) {
    try { await Sharing.shareAsync(file.uri); } catch (e) { setNote('It could not be shared.'); }
  }

  return (
    <View style={[s.wrap, { paddingLeft: inset.left + 24, paddingRight: inset.right + 24 }]}>
      <View style={s.head}>
        <Button title="Back" kind="ghost" small onPress={() => go('home')} />
        <Text style={T.h2}>Test clips</Text>
      </View>
      <Text style={T.dim}>
        Record clips from the Aim, Checks or Calling screens. Each clip has a note beside it with the court the phone found.
        Share both: they are what the ball finder gets tuned on.
      </Text>
      <FlatList
        data={clips}
        keyExtractor={(c) => c.name}
        style={s.list}
        ListEmptyComponent={<Text style={[T.dim, { marginTop: 16 }]}>No clips yet.</Text>}
        renderItem={({ item }) => (
          <Panel style={s.item}>
            <View style={{ flex: 1 }}>
              <Text style={T.body}>{item.name.replace(/^clip-/, '').replace(/\.mov$/, '').replace('T', ' ')}</Text>
              <Text style={T.dim}>{`${(item.size / 1e6).toFixed(0)} MB`}</Text>
            </View>
            <Button title="Share clip" small onPress={() => share(item.file)} />
            {item.note.exists ? <Button title="Share note" kind="ghost" small onPress={() => share(item.note)} /> : null}
            <Button
              title="Delete"
              kind="ghost"
              small
              onPress={() => { try { item.file.delete(); if (item.note.exists) item.note.delete(); } catch (e) { /* already gone */ } refresh(); }}
            />
          </Panel>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.bg, paddingTop: 16, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  list: { marginTop: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
});
