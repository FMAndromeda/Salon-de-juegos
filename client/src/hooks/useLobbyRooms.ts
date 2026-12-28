import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where, type Unsubscribe } from 'firebase/firestore';
import type { RoomPublicDoc } from '@salon/shared';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export function useLobbyRooms() {
  const { user, session } = useAuth();
  const [myRooms, setMyRooms] = useState<RoomPublicDoc[]>([]);
  const [openRooms, setOpenRooms] = useState<RoomPublicDoc[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!db || !user || !session) {
      setMyRooms([]);
      setOpenRooms([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubs: Unsubscribe[] = [];

    const myQuery = query(
      collection(db, 'rooms'),
      where('memberIds', 'array-contains', user.uid)
    );
    unsubs.push(
      onSnapshot(
        myQuery,
        (snap) => {
          const docs = snap.docs
            .map((d) => d.data() as RoomPublicDoc)
            .filter((r) => r.status !== 'archived')
            .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
          setMyRooms(docs);
          setLoading(false);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'rooms');
          setLoading(false);
        }
      )
    );

    if (session.canAccessSalonQueries) {
      const openQuery = query(
        collection(db, 'rooms'),
        where('isOpenInLobby', '==', true)
      );
      unsubs.push(
        onSnapshot(
          openQuery,
          (snap) => {
            const docs = snap.docs
              .map((d) => d.data() as RoomPublicDoc)
              .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
            setOpenRooms(docs);
          },
          (err) => {
            handleFirestoreError(err, OperationType.LIST, 'rooms');
          }
        )
      );
    } else {
      setOpenRooms([]);
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [user, session]);

  const activeRoomsForTables = useMemo(() => {
    const map = new Map<string, RoomPublicDoc>();
    for (const r of [...myRooms, ...openRooms]) {
      if (r.status === 'waiting' || r.status === 'playing') {
        map.set(r.code, r);
      }
    }
    return Array.from(map.values());
  }, [myRooms, openRooms]);

  const joinableLobbyRooms = useMemo(
    () => openRooms.filter((r) => r.status === 'waiting' && (!user || !r.memberIds.includes(user.uid))),
    [openRooms, user]
  );

  return { myRooms, openRooms: joinableLobbyRooms, allActiveRooms: activeRoomsForTables, loading };
}
