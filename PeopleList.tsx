import React from 'react';
import { FlatList } from 'react-native';
import { useBlocked } from './blocks';
import { Loading, Notice, page, UserRow } from './ui';
import { followerText, Person } from './UserService';

type Props = {
  people: Person[] | null; // null while loading
  failed?: boolean;
  onRetry?: () => void;
  onOpen: (person: Person) => void;
  /** The person whose chat is open beside the list. */
  chosen?: string;
  empty: React.ReactElement | null;
};

const PeopleList = ({ people, failed, onRetry, onOpen, chosen, empty }: Props) => {
  const blocked = useBlocked();
  return (
  <FlatList
    data={failed ? [] : (people ?? []).filter(({ uid }) => !blocked.has(uid))}
    keyExtractor={(person) => person.uid}
    keyboardShouldPersistTaps="handled"
    contentContainerStyle={[page, { paddingBottom: 40 }]}
    renderItem={({ item }) => <UserRow uid={item.uid} name={item.username} detail={item.reason ?? followerText(item.followersCount)} chosen={item.uid === chosen} onPress={() => onOpen(item)} />}
    ListEmptyComponent={
      failed ? <Notice title="Couldn't load people" message="Check your connection and try again." action="Try again" onPress={onRetry} />
        : !people ? <Loading /> : empty
    }
  />
  );
};

export default PeopleList;
