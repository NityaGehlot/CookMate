import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { unblockPerson, useBlocked } from './blocks';
import { showDialog, showToast } from './Dialog';
import { Avatar, Button, Header, Notice, page, screen, T } from './ui';

export const unblock = async (id: string, name: string) => {
  try {
    await unblockPerson(id);
    showToast(`You unblocked ${name}`);
  } catch (error) {
    console.error('Unblocking failed:', error);
    showDialog({ title: `Couldn't unblock ${name}`, message: 'Check your connection and try again.' });
  }
};

/** Everyone you've blocked, to change your mind. */
const BlockedScreen = () => {
  const blocked = useBlocked();
  const [busy, setBusy] = useState('');
  return (
    <View style={screen}>
      <Header title="Blocked people" back />
      <ScrollView contentContainerStyle={[page, { paddingBottom: 40 }]}>
        {[...blocked].map(([id, name]) => (
          <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 }}>
            <Avatar uid={id} name={name} />
            <T v="h3" numberOfLines={1} style={{ flex: 1 }}>{name}</T>
            <Button
              label="Unblock" name={`Unblock ${name}`} kind="quiet" busy={busy === id} style={{ minHeight: 44 }}
              onPress={async () => { setBusy(id); await unblock(id, name); setBusy(''); }}
            />
          </View>
        ))}
        {blocked.size === 0
          ? <Notice title="You haven't blocked anyone" message="To block someone, open their profile and tap the three dots." />
          : <T v="meta" style={{ marginTop: 16 }}>Unblocking someone doesn't make you follow each other again.</T>}
      </ScrollView>
    </View>
  );
};

export default BlockedScreen;
