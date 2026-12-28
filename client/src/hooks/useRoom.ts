import { useEffect, useState } from 'react';
import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import type { RoomPublicDoc, RoomSecretDoc } from '@salon/shared';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export function useRoom<
  TConfig = Record<string, unknown>,
  TPublicState = Record<string, unknown>,
  TSecret = Record<string, unknown>
>(roomCode: string | null, enabled: boolean) {
  const { user } = useAuth();
  const [room, setRoom] = useState<RoomPublicDoc<TConfig, TPublicState> | null>(null);
  const [secret, setSecret] = useState<TSecret | null>(null);
  const [loading, setLoading] = useState(Boolean(enabled && roomCode));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!db || !user || !roomCode || !enabled) {
      setRoom(null);
      setSecret(null);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    let secretUnsub: Unsubscribe | null = null;
    const stopSecretListener = () => {
      secretUnsub?.();
      secretUnsub = null;
    };

    const roomPath = `rooms/${roomCode}`;
    const roomUnsub = onSnapshot(
      doc(db, 'rooms', roomCode),
      (snap) => {
        if (!snap.exists()) {
          stopSecretListener();
          setRoom(null);
          setSecret(null);
          setError('La sala ya no existe o se cerró.');
          setLoading(false);
          return;
        }
        const data = snap.data() as RoomPublicDoc<TConfig, TPublicState>;
        setRoom(data);
        setError(null);
        setLoading(false);

        const isMember = Array.isArray(data.memberIds) && data.memberIds.includes(user.uid);
        if (isMember && !secretUnsub && db) {
          const secretPath = `rooms/${roomCode}/secrets/${user.uid}`;
          secretUnsub = onSnapshot(
            doc(db, 'rooms', roomCode, 'secrets', user.uid),
            (secretSnap) => {
              if (!secretSnap.exists()) {
                setSecret(null);
                return;
              }
              const secretDoc = secretSnap.data() as RoomSecretDoc<TSecret>;
              setSecret(secretDoc.data ?? null);
            },
            (err) => {
              setSecret(null);
              const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
              if (code !== 'permission-denied') {
                handleFirestoreError(err, OperationType.GET, secretPath);
              }
            }
          );
        } else if (!isMember) {
          stopSecretListener();
          setSecret(null);
        }
      },
      (err) => {
        stopSecretListener();
        handleFirestoreError(err, OperationType.GET, roomPath);
        setError('La sala ya no existe o no tienes acceso.');
        setLoading(false);
      }
    );

    return () => {
      roomUnsub();
      stopSecretListener();
    };
  }, [user, roomCode, enabled]);

  return { room, secret, loading, error, setRoom };
}
