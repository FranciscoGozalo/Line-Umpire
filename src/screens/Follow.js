/* Follow Another Phone: the second phone's way in, in the app. The link the phone on the fence shows (its Share,
   src/screens/Share.js) is pasted or typed here, and the calls open in the same view Safari shows for the link
   (Viewer.js). Scanning the link's code with the iPhone's Camera opens it here from 0.4.0, which is tied to the site's
   address (App.js useLinkFollowed); in Safari on earlier builds (README, "Second phone"). */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { idFromLink, tiedToSite } from '../core/live';
import { pasted } from '../paste';
import { ArrowIcon } from '../ui/icons';
import { Button, Field, Group, Tx } from '../ui/kit';
import { Page } from '../ui/layout';
import { themed, useType } from '../ui/theme';

export default function Follow({ go, follow, initial, version }) {
  const T = useType();
  const s = useS();
  const [text, setText] = useState((initial && initial.followText) || '');
  const id = idFromLink(text);
  const typed = text.trim().length > 0;
  const paste = async () => {
    const got = await pasted();
    if (got && got.trim()) setText(got.trim());
  };
  const open = () => { if (id) follow(id); };
  const linked = tiedToSite(version);
  return (
    <Page
      title="Follow Another Phone"
      onBack={() => go('home')}
      lede="See the calls of the phone on the fence as it makes them, each one from above, and keep the score from here."
      actions={{ main: { title: 'Follow', icon: ArrowIcon, disabled: !id, onPress: open } }}
    >
      <Group
        title="The Link"
        footer={
          typed && !id
            ? <Tx style={[T.foot, s.warn]}>That isn’t a Line Umpire link. On the phone on the fence, tap Share, then Share Link, and send it here.</Tx>
            : linked
              ? 'On the phone on the fence, tap Share. Its link starts line-umpire.netlify.app/l/. Scanning its code with the Camera opens it here too.'
              : 'On the phone on the fence, tap Share. Its link starts line-umpire.netlify.app/l/. Scanning its code with the Camera opens it in Safari instead.'
        }
      >
        <View style={s.fieldRow}>
          <Field
            value={text}
            onChangeText={setText}
            placeholder="line-umpire.netlify.app/l/…"
            autoCapitalize="none"
            keyboardType="url"
            returnKeyType="go"
            onSubmitEditing={open}
            accessibilityLabel="The link"
          />
          <Button title="Paste" size="card" onPress={paste} style={s.paste} />
        </View>
      </Group>
    </Page>
  );
}

const useS = themed((C) => StyleSheet.create({
  fieldRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, paddingRight: 8, paddingVertical: 6 },
  paste: { minWidth: 88 },
  warn: { color: C.warn },
}));
