import React, { useEffect, useState } from 'react';
import { Image, Linking, Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from './firebase';
import { accountProblem, changeEmail, changePassword, deleteAccount, getMyData, isTaken } from './account';
import { unblockPerson, useBlocked } from './blocks';
import { showDialog, showToast } from './Dialog';
import { useHistory } from './HistoryContext';
import { forgetSearches, setTopic, startOver, useMemory } from './device';
import { useTaste } from './taste';
import { Look, setLook, useLook } from './look';
import { saveMe, useFollowRequests, useMe } from './me';
import { usePicture } from './pictures';
import { useMyPicture } from './ProfileParts';
import { acceptFollower, declineFollower, getPeople, Person } from './UserService';
import { Avatar, Button, Field, IconButton, Loading, Notice, T } from './ui';
import { colors } from './theme';

const tryAgain = 'Check your connection and try again.';

/** Saves a setting as soon as it's changed. */
const save = async (changes: Parameters<typeof saveMe>[0]) => {
  try {
    await saveMe(changes);
  } catch (error) {
    console.error('Saving a setting failed:', error);
    showDialog({ title: "Couldn't save that setting", message: tryAgain });
  }
};

const Problem = ({ text }: { text: string }) =>
  text === '' ? null : <T v="meta" color={colors.alert} accessibilityLiveRegion="polite">{text}</T>;

const Toggle = ({ label, detail, on, onChange }: { label: string; detail: string; on: boolean; onChange: (on: boolean) => void }) => (
  <Pressable role="switch" aria-checked={on} aria-label={label} onPress={() => onChange(!on)} style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.7 }]}>
    <View style={{ flex: 1 }}>
      <T v="h3">{label}</T>
      <T color={colors.mute} style={{ marginTop: 2 }}>{detail}</T>
    </View>
    <View style={[styles.track, on && { backgroundColor: colors.beet, borderColor: colors.beet }]}>
      <View style={[styles.knob, on && { backgroundColor: colors.white, transform: [{ translateX: 20 }] }]} />
    </View>
  </Pressable>
);

const Password = ({ label, ...props }: { label: string; value: string; onChangeText: (text: string) => void; isNew?: boolean }) => {
  const [shown, setShown] = useState(false);
  const { isNew, ...field } = props;
  return (
    <Field
      label={label} {...field} secureTextEntry={!shown} autoCapitalize="none" autoComplete={isNew ? 'new-password' : 'current-password'}
      right={<IconButton icon={shown ? 'eye-outline' : 'eye-off-outline'} label={shown ? 'Hide password' : 'Show password'} color={colors.mute} onPress={() => setShown(!shown)} />}
    />
  );
};

/** What went wrong when someone who's logged in typed their password again. */
const passwordProblem = (code?: string) =>
  code === 'auth/invalid-credential' || code === 'auth/wrong-password' ? "That's not your current password." : accountProblem(code);

const longestBio = 150;

const ProfilePage = () => {
  const me = useMe();
  if (!me) return <Loading />;
  return <ProfileForm key={auth.currentUser?.uid} username={me.username ?? ''} bio={me.bio ?? ''} />;
};

const ProfileForm = (saved: { username: string; bio: string }) => {
  const uid = auth.currentUser?.uid;
  const picture = usePicture(uid);
  const photo = useMyPicture();
  const [username, setUsername] = useState(saved.username);
  const [bio, setBio] = useState(saved.bio);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const next = { username: username.trim(), bio: bio.trim() };
  const changed = next.username !== saved.username || next.bio !== saved.bio;

  const submit = async () => {
    if (!next.username) return setProblem('Enter a username.');
    setBusy(true);
    setProblem('');
    try {
      if (next.username !== saved.username && await isTaken(next.username)) return setProblem('Someone else has that username. Try another one.');
      await saveMe(next);
      showToast('Profile saved');
    } catch (error) {
      console.error('Saving your profile failed:', error);
      setProblem(`Couldn't save your profile. ${tryAgain}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
        <Avatar uid={uid} name={saved.username} size={96} />
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Button label={picture ? 'Change photo' : 'Add a profile photo'} kind="quiet" busy={photo.busy} onPress={photo.change} style={styles.small} />
          {picture && !photo.busy && <Button label="Remove photo" kind="quiet" onPress={photo.remove} style={styles.small} />}
        </View>
      </View>
      <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" maxLength={30} />
      <View>
        <Field label="Bio" value={bio} onChangeText={setBio} maxLength={longestBio} multiline style={{ minHeight: 90 }} placeholder="What do you like to cook?" accessibilityLabel="Bio" />
        <T v="meta" color={colors.mute} style={{ marginTop: 6 }}>{longestBio - bio.length} characters left</T>
      </View>
      <Problem text={problem} />
      <Button label="Save changes" busy={busy} disabled={!changed} onPress={submit} style={styles.button} />
    </View>
  );
};

const LoginPage = () => {
  const email = auth.currentUser?.email ?? '';
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [address, setAddress] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [busy, setBusy] = useState<'password' | 'email'>();
  const [problems, setProblems] = useState({ password: '', email: '' });

  const run = async (which: 'password' | 'email', work: () => Promise<void>) => {
    setBusy(which);
    setProblems({ password: '', email: '' });
    try {
      await work();
    } catch (error: any) {
      console.error(`Changing your ${which} failed:`, error.code);
      setProblems({ password: '', email: '', [which]: passwordProblem(error.code) });
    } finally {
      setBusy(undefined);
    }
  };

  const savePassword = () => run('password', async () => {
    await changePassword(current, next);
    setCurrent('');
    setNext('');
    showToast('Password changed');
  });

  const saveEmail = () => run('email', async () => {
    const to = address.trim();
    await changeEmail(emailPassword, to);
    setAddress('');
    setEmailPassword('');
    showDialog({ title: 'Check your new email', message: `We sent a link to ${to}. Open it to finish, then log in with the new email. Check your spam folder too.` });
  });

  const reset = async () => {
    try {
      await sendPasswordResetEmail(auth, email);
      showDialog({ title: 'Check your email', message: `A link to set a new password is on its way to ${email}. Check your spam folder too.` });
    } catch (error: any) {
      showDialog({ title: "Couldn't send the reset link", message: accountProblem(error.code) });
    }
  };

  return (
    <View style={{ gap: 16 }}>
      <T v="h2">Change your password</T>
      <Password label="Current password" value={current} onChangeText={setCurrent} />
      <Password label="New password" value={next} onChangeText={setNext} isNew />
      <Problem text={problems.password} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Button label="Change password" busy={busy === 'password'} disabled={!current || !next} onPress={savePassword} />
        <Button label="Email me a reset link" kind="quiet" onPress={reset} />
      </View>
      <View style={styles.part}>
        <T v="h2">Change your email</T>
        <T color={colors.mute}>You log in with {email}. Other people never see it.</T>
        <Field label="New email" value={address} onChangeText={setAddress} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Password label="Your password" value={emailPassword} onChangeText={setEmailPassword} />
        <Problem text={problems.email} />
        <Button label="Send confirmation link" busy={busy === 'email'} disabled={!address.trim() || !emailPassword} onPress={saveEmail} style={styles.button} />
      </View>
    </View>
  );
};

const DataPage = () => {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const data = await getMyData();
      if (Platform.OS !== 'web') await Share.share({ message: data });
      else {
        const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
        const link = Object.assign(document.createElement('a'), { href: url, download: 'cookmate-data.json' });
        link.click();
        URL.revokeObjectURL(url);
        showToast('Your data was downloaded');
      }
    } catch (error) {
      console.error('Downloading your data failed:', error);
      showDialog({ title: "Couldn't get your data", message: tryAgain });
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 20 }}>
      <T>Get one file with your profile and settings, the recipes you uploaded, and your saved recipes, likes, history and groceries.</T>
      <T color={colors.mute}>It doesn't include your comments or messages. The file is in a format called JSON, which any text editor can open.</T>
      <Button label="Download" icon="download-outline" busy={busy} onPress={download} style={styles.button} />
    </View>
  );
};

const PrivacyPage = () => {
  const me = useMe();
  if (!me) return <Loading />;
  return (
    <View>
      <Toggle
        label="Private account" on={me.private === true} onChange={(on) => save({ private: on })}
        detail="Only your followers can see your recipes and what you save, and new followers need your OK. People who already follow you stay."
      />
      <Toggle
        label="Show saved recipes" on={me.showSaved !== false} onChange={(on) => save({ showSaved: on })}
        detail="People who can see your profile can also see the recipes you've saved."
      />
      <Toggle
        label="Messages" on={me.messages !== false} onChange={(on) => save({ messages: on })}
        detail="People you follow who follow you back can message you. Turn this off and nobody can."
      />
      <T v="meta" color={colors.mute} style={{ marginTop: 18 }}>Everyone on CookMate can see your username, photo, bio, and who you follow, even if your account is private.</T>
    </View>
  );
};

const RequestsPage = () => {
  const navigation = useNavigation<any>();
  const ids = useFollowRequests().join();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    let current = true;
    setFailed(false);
    (ids ? getPeople(ids.split(',')) : Promise.resolve([]))
      .then((found) => { if (current) setPeople(found); })
      .catch((error) => {
        console.error('Loading follow requests failed:', error);
        if (current) setFailed(true);
      });
    return () => { current = false; };
  }, [ids]);

  const answer = async ({ uid, username }: Person, yes: boolean) => {
    setBusy(uid);
    try {
      await (yes ? acceptFollower : declineFollower)(uid);
      if (yes) showToast(`${username} follows you now`);
    } catch (error) {
      console.error('Answering a follow request failed:', error);
      showDialog({ title: `Couldn't answer ${username}`, message: tryAgain });
    } finally {
      setBusy('');
    }
  };

  if (failed) return <Notice title="Couldn't load your requests" message={tryAgain} />;
  if (!people) return <Loading />;
  if (!people.length) return <Notice title="No requests right now" message="When your account is private, people who want to follow you show up here." />;
  return people.map((person) => (
    <View key={person.uid} style={styles.person}>
      <Pressable role="link" aria-label={person.username} onPress={() => navigation.navigate('UserProfile', { userId: person.uid })} style={styles.who}>
        <Avatar uid={person.uid} name={person.username} />
        <T v="h3" numberOfLines={1} style={{ flex: 1 }}>{person.username}</T>
      </Pressable>
      <Button label="Accept" name={`Accept ${person.username}`} busy={busy === person.uid} onPress={() => answer(person, true)} style={styles.small} />
      <Button label="Decline" name={`Decline ${person.username}`} kind="quiet" disabled={busy === person.uid} onPress={() => answer(person, false)} style={styles.small} />
    </View>
  ));
};

export const unblock = async (id: string, name: string) => {
  try {
    await unblockPerson(id);
    showToast(`You unblocked ${name}`);
  } catch (error) {
    console.error('Unblocking failed:', error);
    showDialog({ title: `Couldn't unblock ${name}`, message: tryAgain });
  }
};

const BlockedPage = () => {
  const blocked = useBlocked();
  const [busy, setBusy] = useState('');
  if (!blocked.size) return <Notice title="You haven't blocked anyone" message="To block someone, open their profile and tap the three dots." />;
  return (
    <View>
      {[...blocked].map(([id, name]) => (
        <View key={id} style={styles.person}>
          <Avatar uid={id} name={name} />
          <T v="h3" numberOfLines={1} style={{ flex: 1 }}>{name}</T>
          <Button
            label="Unblock" name={`Unblock ${name}`} kind="quiet" busy={busy === id} style={styles.small}
            onPress={async () => { setBusy(id); await unblock(id, name); setBusy(''); }}
          />
        </View>
      ))}
      <T v="meta" color={colors.mute} style={{ marginTop: 16 }}>Unblocking someone doesn't make you follow each other again.</T>
    </View>
  );
};

export const lookNames: Record<Look, string> = { light: 'Light', dark: 'Dark', device: 'Match device' };
const looks: { key: Look; icon: 'sunny-outline' | 'moon-outline' | 'contrast-outline'; detail: string }[] = [
  { key: 'light', icon: 'sunny-outline', detail: "CookMate's usual white pages." },
  { key: 'dark', icon: 'moon-outline', detail: 'Easier on your eyes at night.' },
  { key: 'device', icon: 'contrast-outline', detail: 'Switches when your phone or computer does.' },
];

const LookPage = () => {
  const look = useLook();
  return (
    <View role="radiogroup" aria-label="Appearance" style={{ gap: 10 }}>
      {looks.map(({ key, icon, detail }) => (
        <Pressable
          key={key} role="radio" aria-checked={look === key} aria-label={lookNames[key]} onPress={() => setLook(key)}
          style={[styles.look, look === key && { borderColor: colors.accent }]}
        >
          <Ionicons name={icon} size={26} color={look === key ? colors.accent : colors.ink} />
          <View style={{ flex: 1 }}>
            <T v="h3">{lookNames[key]}</T>
            <T color={colors.mute}>{detail}</T>
          </View>
          {look === key && <Ionicons name="checkmark-circle" size={26} color={colors.accent} />}
        </Pressable>
      ))}
      <T v="meta" color={colors.mute} style={{ marginTop: 6 }}>This is saved on this device only.</T>
    </View>
  );
};

const HistoryPage = () => {
  const navigation = useNavigation<any>();
  const me = useMe();
  const { history, clearHistory } = useHistory();
  const { searches } = useMemory();
  const confirmClear = () =>
    showDialog({
      title: 'Clear your history?',
      message: "This removes every recipe you've opened from your history. It can't be undone.",
      actions: [{ label: 'Keep it', kind: 'quiet' }, {
        label: 'Clear history',
        kind: 'danger',
        onPress: async () => {
          try {
            await clearHistory();
            showToast('History cleared');
          } catch (error) {
            console.error('Clearing history failed:', error);
            showDialog({ title: "Couldn't clear your history", message: tryAgain });
          }
        },
      }],
    });
  if (!me) return <Loading />;
  return (
    <View>
      <Toggle
        label="Keep my history" on={me.keepHistory !== false} onChange={(on) => save({ keepHistory: on })}
        detail="Recipes you open and things you search for are saved so you can find them again. Only you can see them."
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
        <Button label="See my history" kind="quiet" onPress={() => navigation.navigate('History')} />
        <Button label="Clear history" kind="danger" disabled={!history.length} onPress={confirmClear} />
        <Button label="Clear searches" kind="danger" disabled={!searches.length} onPress={() => { forgetSearches(); showToast('Recent searches cleared'); }} />
      </View>
    </View>
  );
};

const foods = ['Breakfast', 'Chicken', 'Beef', 'Pork', 'Lamb', 'Seafood', 'Pasta', 'Vegetarian', 'Vegan', 'Soup', 'Salad', 'Side', 'Starter', 'Dessert'];
const foodNames: Record<string, string> = { Soup: 'Soups', Salad: 'Salads', Side: 'Side dishes', Starter: 'Starters', Dessert: 'Desserts' };

const FeedPage = () => {
  const { topics, hidden } = useMemory();
  const taste = useTaste();
  const confirmReset = () =>
    showDialog({
      title: 'Start your recommendations over?',
      message: "For You and Explore will act like you're new. Your saved recipes, likes and history stay where they are.",
      actions: [{ label: 'Cancel', kind: 'quiet' }, { label: 'Start over', kind: 'danger', onPress: () => { startOver(taste.ids); showToast('Recommendations started over'); } }],
    });
  return (
    <View style={{ gap: 12 }}>
      <T>Choose what you like to cook, and you'll see more of it on For You and Explore.</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
        {foods.map((food) => {
          const on = topics.includes(food);
          return (
            <Pressable key={food} role="checkbox" aria-checked={on} aria-label={foodNames[food] ?? food} onPress={() => setTopic(food, !on)} style={[styles.food, on && { backgroundColor: colors.beet }]}>
              <Ionicons name={on ? 'checkmark' : 'add'} size={18} color={on ? colors.white : colors.accent} />
              <T v="strong" color={on ? colors.white : colors.ink}>{foodNames[food] ?? food}</T>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.part}>
        <T v="h3">How it works</T>
        <T>Recipes you save count the most, then ones you like, then ones you open. New uploads are mixed in, and so is something different now and then. To see less of something, tap More on a recipe, then Not interested.</T>
        <T color={colors.mute}>
          {taste.ids.length === 0 ? 'Nothing you\'ve saved, liked or opened counts yet.' : `Right now ${taste.ids.length} ${taste.ids.length === 1 ? 'recipe counts' : 'recipes count'}.`}
          {hidden.length > 0 && ` You've hidden ${hidden.length}.`}
          {' '}This is worked out on this device and never sent anywhere.
        </T>
        <Button label="Start over" kind="danger" disabled={taste.empty && !hidden.length} onPress={confirmReset} style={styles.button} />
      </View>
    </View>
  );
};

const Points = ({ points }: { points: [string, string][] }) => points.map(([title, text]) => (
  <View key={title} style={{ marginBottom: 20 }}>
    <T v="h3">{title}</T>
    <T style={{ marginTop: 4 }}>{text}</T>
  </View>
));

const RulesPage = () => (
  <Points
    points={[
      ['Be kind', "Say what you'd say to someone at your table. No bullying, threats or hateful words, in comments, messages or names."],
      ['Share food that is safe', "Don't upload recipes that could hurt someone. If a recipe has nuts or another common allergen, say so."],
      ['Give credit', "Upload your own recipes and photos. If you learned a recipe from someone, name them in the steps."],
      ['Be yourself', "Don't pretend to be another person, and don't post spam."],
      ['Keep private things private', "Don't share anyone's address, phone number or school, including your own."],
      ['Speak up', 'Tap the three dots on a recipe, comment or profile to report it or block the person. They never find out who reported them.'],
    ]}
  />
);

const KeptPage = () => (
  <Points
    points={[
      ['What everyone on CookMate can see', 'Your username, photo, bio, followers, who you follow, and your comments. Also the recipes you upload and save, unless you change that under Privacy.'],
      ['What only you see in the app', "Your email, history, groceries, likes, and who you've blocked. Messages are between you and the person you're talking to."],
      ['What stays on this device', "Your recent searches, what your feed has shown you, recipes you're not interested in, and the food you said you like."],
      ['Where the rest is stored', "In Firebase, a service from Google. Your password goes to Firebase, and CookMate never sees it. The person who runs CookMate can open the rest of what's stored, for example to look into a report."],
      ['Ads and tracking', "CookMate has no ads and doesn't sell your information. Recipe photos load from TheMealDB, and videos and links open other sites, which have their own rules."],
      ['Taking it with you', 'You can download your data or delete your account in Settings at any time.'],
    ]}
  />
);

const AboutPage = () => (
  <View style={{ gap: 16 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Image source={require('./assets/images/CookMateLogo.png')} style={{ width: 55, height: 62 }} resizeMode="contain" />
      <View style={{ flex: 1 }}>
        <T v="h2">CookMate</T>
        <T color={colors.mute}>Find your flavor, every time</T>
      </View>
    </View>
    <T>CookMate is a social recipe app. Find something to cook, save it, turn it into a grocery list, and share your own recipes with friends.</T>
    <T>It started as a project for a junior year high school class, Mobile Application Development, and it's still being improved.</T>
    <T>Many of the recipes and their photos come from TheMealDB.</T>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      <Button label="See the project" icon="logo-github" kind="quiet" onPress={() => Linking.openURL('https://github.com/NityaGehlot/CookMate')} />
      <Button label="Visit TheMealDB" icon="open-outline" kind="quiet" onPress={() => Linking.openURL('https://www.themealdb.com')} />
    </View>
  </View>
);

const DeletePage = () => {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const run = async () => {
    setBusy(true);
    setProblem('');
    try {
      await deleteAccount(password);
      showToast('Your account was deleted'); // App.tsx goes back to the login page
    } catch (error: any) {
      console.error('Deleting your account failed:', error);
      setProblem(String(error.code).startsWith('auth/')
        ? passwordProblem(error.code)
        : "Your account isn't fully deleted yet. Check your connection, then try again to finish.");
      setBusy(false);
    }
  };

  const confirm = () =>
    showDialog({
      title: 'Delete your account for good?',
      message: "Everything you've put on CookMate goes with it, and nobody can bring it back.",
      actions: [{ label: 'Keep my account', kind: 'quiet' }, { label: 'Delete it', kind: 'danger', onPress: run }],
    });

  return (
    <View style={{ gap: 18 }}>
      <T>This deletes your profile, recipes, comments, likes, saved recipes, groceries and history. Messages you sent disappear for the other person too.</T>
      <T color={colors.mute}>If you only want a break from people, you can make your account private or turn off messages instead. If you want a copy of your things, download your data first.</T>
      <Password label="Your password" value={password} onChangeText={setPassword} />
      <Problem text={problem} />
      <Button label="Delete my account" kind="danger" busy={busy} disabled={!password} onPress={confirm} style={styles.button} />
      {busy && <T color={colors.mute} accessibilityLiveRegion="polite">Deleting your things. Keep this page open until it's done.</T>}
    </View>
  );
};

export const pages = {
  profile: { title: 'Edit profile', Page: ProfilePage },
  login: { title: 'Password and email', Page: LoginPage },
  data: { title: 'Download your data', Page: DataPage },
  privacy: { title: 'Privacy', Page: PrivacyPage },
  requests: { title: 'Follow requests', Page: RequestsPage },
  blocked: { title: 'Blocked people', Page: BlockedPage },
  look: { title: 'Appearance', Page: LookPage },
  feed: { title: 'Recommendations', Page: FeedPage },
  history: { title: 'History', Page: HistoryPage },
  rules: { title: 'Community rules', Page: RulesPage },
  kept: { title: 'What CookMate keeps', Page: KeptPage },
  about: { title: 'About CookMate', Page: AboutPage },
  delete: { title: 'Delete account', Page: DeletePage },
};
export type PageName = keyof typeof pages;

const styles = StyleSheet.create({
  small: { minHeight: 44, paddingHorizontal: 18 },
  button: { alignSelf: 'flex-start' },
  food: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.petal },
  part: { gap: 16, marginTop: 20, paddingTop: 28, borderTopWidth: 2, borderTopColor: colors.petal },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingVertical: 16, borderBottomWidth: 2, borderBottomColor: colors.petal },
  track: { width: 52, height: 32, borderRadius: 16, borderWidth: 2, padding: 4, borderColor: colors.mute },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.mute },
  person: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  who: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 14 },
  look: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18, borderRadius: 18, borderWidth: 2, borderColor: colors.line },
});
