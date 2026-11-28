/* Test clips: what the camera recorded, each with a note of what the app knew (the court it found, the lens, and
   while calling what the ball finder saw), and the calls of each session of calling. Share them (AirDrop, Files,
   Mail) so the ball finder can be tuned on your court. */
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { File } from 'expo-file-system';
import { clipsDirectory } from '../clips';
import { ShareIcon, TrashIcon } from '../ui/icons';
import { Button, C, Card, Group, RoundButton, Segmented, T, Tx } from '../ui/kit';
import { Page } from '../ui/layout';

// Clips (clip-….mov, each with its note clip-….json) and the calls of each session (calls-….json), newest first.
function listClips() {
  const dir = clipsDirectory();
  if (!dir.exists) return [];
  const when = (name) => name.replace(/^(clip|calls)-/, '');
  return dir.list()
    .filter((f) => f instanceof File && (f.name.endsWith('.mov') || /^calls-.*\.json$/.test(f.name)))
    .map((f) => (f.name.endsWith('.mov')
      ? { file: f, name: f.name, size: f.size || 0, note: new File(dir, f.name.replace(/\.mov$/, '.json')) }
      : { file: f, name: f.name, size: f.size || 0, calls: true }))
    .sort((a, b) => (when(a.name) < when(b.name) ? 1 : -1));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n) => String(n).padStart(2, '0');

// "clip-2026-11-28T14-05-09Z.mov" (the time in UTC) reads "28 Nov 2026, 14:05" on this iPhone's clock; any other
// name reads as it is.
export function clipTitle(name) {
  const bare = name.replace(/^(clip|calls)-/, '').replace(/\.(mov|json)$/, '');
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})[-:.](\d{2})/.exec(bare);
  if (!m || !MONTHS[+m[2] - 1]) return bare.replace('T', ' ');
  const d = /Z$/.test(bare) ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])) : new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${two(d.getHours())}:${two(d.getMinutes())}`;
}

const sizeWords = (bytes) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(0)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);

export default function Clips({ go, setNote, initial, settings, setSettings }) {
  const [clips, setClips] = useState((initial && initial.clips) || []);
  const refresh = useCallback(() => {
    if (initial && initial.clips) return;
    try { setClips(listClips()); } catch (e) { setClips([]); }
  }, [initial]);
  useEffect(refresh, [refresh]);

  async function share(file) {
    try { await Sharing.shareAsync(file.uri); } catch (e) { setNote('It could not be shared.'); }
  }

  function remove(item) {
    const doIt = () => {
      try { item.file.delete(); if (item.note && item.note.exists) item.note.delete(); } catch (e) { /* already gone */ }
      refresh();
    };
    if (Platform.OS === 'web') { doIt(); return; }
    Alert.alert(item.calls ? 'Delete These Calls?' : 'Delete This Clip?', item.calls ? 'The list of calls is deleted from this iPhone.' : 'The clip and its note are deleted from this iPhone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: doIt },
    ]);
  }

  return (
    <Page
      title="Test Clips"
      onBack={() => go('home')}
      lede="Record clips from Aim, Checks or Calling. Each has a note of the court the phone found. Share both: they are what the ball finder gets tuned on."
    >
      <Group title="Clip Length" footer="Five seconds is small enough to send in a message. Thirty shows a whole rally.">
        <View style={s.inset}>
          <Segmented
            label="Clip Length"
            value={settings && settings.clipSeconds === 5 ? 5 : 30}
            onChange={(v) => setSettings({ ...settings, clipSeconds: v })}
            options={[[5, '5 Seconds'], [30, '30 Seconds']]}
          />
        </View>
      </Group>
      {clips.length === 0 ? (
        <Card style={s.empty}>
          <Tx style={T.head}>No Clips Yet</Tx>
          <Tx style={[T.sub, s.centre]}>A clip comes straight from the camera, at its full frame rate.</Tx>
        </Card>
      ) : (
        <View style={s.list}>
          {clips.map((item) => {
            const title = clipTitle(item.name);
            if (item.calls) {
              return (
                <Card key={item.name} style={s.item}>
                  <View style={s.itemHead}>
                    <View style={s.itemText}>
                      <Tx style={[T.head, T.num]}>{title}</Tx>
                      <Tx style={T.foot}>{`The calls of a session · ${sizeWords(item.size)}`}</Tx>
                    </View>
                    <RoundButton label={`Delete the calls of ${title}`} onPress={() => remove(item)} style={s.trash}>
                      <TrashIcon />
                    </RoundButton>
                  </View>
                  <View style={s.actions}>
                    <Button grow size="card" title="Share Calls" label={`Share the calls of ${title}`} icon={<ShareIcon />} onPress={() => share(item.file)} />
                  </View>
                </Card>
              );
            }
            return (
              <Card key={item.name} style={s.item}>
                <View style={s.itemHead}>
                  <View style={s.itemText}>
                    <Tx style={[T.head, T.num]}>{title}</Tx>
                    <Tx style={T.foot}>{`${sizeWords(item.size)}${item.note.exists ? ' · with its note' : ''}`}</Tx>
                  </View>
                  <RoundButton label={`Delete the clip of ${title}`} onPress={() => remove(item)} style={s.trash}>
                    <TrashIcon />
                  </RoundButton>
                </View>
                <View style={s.actions}>
                  <Button grow size="card" title="Share Clip" label={`Share the clip of ${title}`} icon={<ShareIcon />} onPress={() => share(item.file)} />
                  <Button grow size="card" title="Share Note" label={`Share the note of ${title}`} icon={<ShareIcon />} disabled={!item.note.exists} onPress={() => share(item.note)} />
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </Page>
  );
}

const s = StyleSheet.create({
  inset: { padding: 12 },
  empty: { alignItems: 'center', gap: 4, paddingVertical: 32, paddingHorizontal: 16 },
  centre: { textAlign: 'center' },
  list: { gap: 12 },
  item: { padding: 16, gap: 14 },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemText: { flex: 1, gap: 2 },
  trash: { backgroundColor: C.raised },
  actions: { flexDirection: 'row', gap: 10 },
});
