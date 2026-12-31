import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { auth } from './firebase';
import { useBlocked } from './blocks';
import { showDialog } from './Dialog';
import { canChangeLook, useLook } from './look';
import { useFollowRequests, useMe } from './me';
import { lookNames, PageName, pages } from './SettingsPages';
import { Header, page as pageWidth, screen, T, UserRow } from './ui';
import { colors, useWide } from './theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const confirmLogOut = () =>
  showDialog({
    title: 'Log out of CookMate?',
    message: 'Your recipes and groceries stay saved to your account.',
    actions: [{ label: 'Stay', kind: 'quiet' }, { label: 'Log out', onPress: () => auth.signOut() }],
  });

/** Every setting. Phones open one page at a time, and computers show it beside the list. */
const SettingsScreen = () => {
  const navigation = useNavigation<any>();
  const opened = (useRoute().params as { page?: PageName } | undefined)?.page;
  const [chosen, setChosen] = useState<PageName>(opened ?? 'profile');
  const wide = useWide();
  const me = useMe();
  const look = useLook();
  const blocked = useBlocked().size;
  const requests = useFollowRequests().length;

  const open = (name: PageName) => (wide ? setChosen(name) : navigation.push('Settings', { page: name }));

  const row = (name: PageName, icon: IconName, detail?: string | number) => (
    <Row key={name} icon={icon} label={pages[name].title} detail={detail} chosen={wide && chosen === name} onPress={() => open(name)} />
  );

  if (!wide && opened) {
    const { title, Page } = pages[opened];
    return (
      <View style={screen}>
        <Header title={title} back />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[pageWidth, { paddingBottom: 48 }]}><Page /></ScrollView>
      </View>
    );
  }

  const list = (
    <>
      <Header title="Settings" back={!wide} />
      <ScrollView contentContainerStyle={[pageWidth, { paddingBottom: 40 }]}>
        <UserRow
          uid={auth.currentUser?.uid ?? ''} name={me?.username || 'You'} detail="Photo, name and bio"
          chosen={wide && chosen === 'profile'} onPress={() => open('profile')}
        />
        <Group title="Account">
          {row('login', 'key-outline')}
          {row('data', 'download-outline')}
        </Group>
        <Group title="Who can see and reach you">
          {row('privacy', 'lock-closed-outline', me?.private ? 'Private' : 'Public')}
          {row('requests', 'person-add-outline', requests || undefined)}
          {row('blocked', 'ban-outline', blocked || undefined)}
        </Group>
        <Group title="Your app">
          {canChangeLook && row('look', 'moon-outline', lookNames[look])}
          {row('feed', 'sparkles-outline')}
          {row('history', 'time-outline', me?.keepHistory === false ? 'Paused' : undefined)}
        </Group>
        <Group title="Help and about">
          {row('rules', 'heart-circle-outline')}
          {row('kept', 'shield-checkmark-outline')}
          <Row
            icon="chatbox-ellipses-outline" label="Report a problem" away
            onPress={() => Linking.openURL('https://github.com/NityaGehlot/CookMate/issues/new')}
          />
          {row('about', 'information-circle-outline')}
        </Group>
        <Group>
          <Row icon="log-out-outline" label="Log out" onPress={confirmLogOut} plain />
          <Row icon="trash-outline" label={pages.delete.title} color={colors.alert} chosen={wide && chosen === 'delete'} onPress={() => open('delete')} />
        </Group>
      </ScrollView>
    </>
  );

  if (!wide) return <View style={screen}>{list}</View>;
  const { title, Page } = pages[chosen];
  return (
    <View style={[screen, { flexDirection: 'row' }]}>
      <View style={styles.list}>{list}</View>
      <ScrollView key={chosen} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.pane}>
        <T v="h1" style={{ marginBottom: 18 }}>{title}</T>
        <Page />
      </ScrollView>
    </View>
  );
};

const Group = ({ title, children }: { title?: string; children: React.ReactNode }) => (
  <View style={styles.group}>
    {title && <T v="strong" color={colors.mute} style={{ marginBottom: 4 }}>{title}</T>}
    {children}
  </View>
);

type RowProps = {
  icon: IconName; label: string; detail?: string | number; chosen?: boolean; color?: string; onPress: () => void;
  /** Opens another site. */
  away?: boolean;
  /** Does something right here instead of opening a page. */
  plain?: boolean;
};

const Row = ({ icon, label, detail, chosen, color = colors.ink, onPress, away, plain }: RowProps) => (
  <Pressable
    role={away ? 'link' : 'button'}
    aria-label={detail === undefined ? label : `${label}, ${detail}`}
    aria-current={chosen ? 'page' : undefined}
    onPress={onPress}
    style={({ pressed, hovered }: any) => [styles.row, (chosen || hovered) && { backgroundColor: colors.petal }, pressed && { opacity: 0.6 }]}
  >
    <Ionicons name={icon} size={24} color={chosen && color === colors.ink ? colors.accent : color} />
    <T color={color} style={{ flex: 1 }}>{label}</T>
    {detail !== undefined && <T v="meta" color={colors.mute}>{detail}</T>}
    {!plain && <Ionicons name={away ? 'open-outline' : 'chevron-forward'} size={away ? 18 : 20} color={colors.mute} />}
  </Pressable>
);

const styles = StyleSheet.create({
  list: { width: 380, borderRightWidth: 2, borderRightColor: colors.petal },
  pane: { width: '100%', maxWidth: 700, paddingHorizontal: 48, paddingTop: 24, paddingBottom: 60 },
  group: { marginTop: 14, paddingTop: 16, borderTopWidth: 2, borderTopColor: colors.petal },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 50, marginHorizontal: -10, paddingHorizontal: 10, borderRadius: 12 },
});

export default SettingsScreen;
