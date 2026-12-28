import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import type { DiscordTable, RoomPublicDoc } from '@salon/shared';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export interface DiscordTableWithStatus extends DiscordTable {
  occupiedByCode: string | null;
  occupiedByGame: string | null;
}

export function useDiscordTables(activeRooms: RoomPublicDoc[] = []) {
  const { user, session } = useAuth();
  const [tables, setTables] = useState<DiscordTable[]>([]);

  useEffect(() => {
    if (!db || !user || !session || !session.canAccessSalonQueries) {
      setTables([]);
      return;
    }

    const q = query(collection(db, 'discordTables'), where('active', '==', true));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs
          .map((d) => d.data() as DiscordTable)
          .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'es'));
        setTables(docs);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'discordTables');
      }
    );

    return () => unsub();
  }, [user, session]);

  const tablesWithStatus = useMemo<DiscordTableWithStatus[]>(() => {
    const busyMap = new Map<string, RoomPublicDoc>();
    for (const room of activeRooms) {
      if (room.discordTableId && (room.status === 'waiting' || room.status === 'playing')) {
        busyMap.set(room.discordTableId, room);
      }
    }
    return tables.map((t) => {
      const occ = busyMap.get(t.id);
      return {
        ...t,
        occupiedByCode: occ?.code ?? null,
        occupiedByGame: occ?.gameType ?? null,
      };
    });
  }, [tables, activeRooms]);

  return { tables: tablesWithStatus };
}
