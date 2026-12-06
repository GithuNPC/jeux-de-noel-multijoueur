import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getDatabase,
  ref,
  onValue,
  set,
  update,
  remove,
  onDisconnect,
  type Database,
} from 'firebase/database';
import { INITIAL_LIVES, type PlayerAction, type PlayerRecord, type PlayersMap, type RoomMeta } from './types';
import type { RoomTransport, Unsubscribe } from './transport';

function readFirebaseEnv() {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() ?? '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? '',
    databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL?.trim() ?? '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() ?? '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() ?? '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() ?? '',
  };
}

export function isFirebaseConfigured(): boolean {
  const cfg = readFirebaseEnv();
  return Boolean(cfg.apiKey && cfg.databaseURL && cfg.projectId);
}

export class FirebaseRoomTransport implements RoomTransport {
  public readonly mode = 'firebase' as const;
  private readonly app: FirebaseApp;
  private readonly db: Database;

  constructor() {
    const cfg = readFirebaseEnv();
    if (!cfg.apiKey || !cfg.databaseURL) {
      throw new Error('Firebase configuration missing');
    }
    this.app = getApps().length > 0 ? getApps()[0] : initializeApp(cfg);
    this.db = getDatabase(this.app);
  }

  async initRoom(roomId: string): Promise<void> {
    const metaRef = ref(this.db, `rooms/${roomId}/meta`);
    const initialMeta: RoomMeta = {
      status: 'lobby',
      countdownStart: null,
      winnerId: null,
      winnerName: null,
      round: 0,
      updatedAt: Date.now(),
    };
    await set(metaRef, initialMeta);
  }

  subscribePlayers(roomId: string, cb: (players: PlayersMap) => void): Unsubscribe {
    const playersRef = ref(this.db, `rooms/${roomId}/players`);
    return onValue(playersRef, (snapshot) => {
      const val = snapshot.val() as PlayersMap | null;
      cb(val ?? {});
    });
  }

  subscribeMeta(roomId: string, cb: (meta: RoomMeta | null) => void): Unsubscribe {
    const metaRef = ref(this.db, `rooms/${roomId}/meta`);
    return onValue(metaRef, (snapshot) => {
      cb((snapshot.val() as RoomMeta | null) ?? null);
    });
  }

  async updateMeta(roomId: string, patch: Partial<RoomMeta>): Promise<void> {
    const metaRef = ref(this.db, `rooms/${roomId}/meta`);
    await update(metaRef, {
      ...patch,
      updatedAt: Date.now(),
    });
  }

  async updatePlayerFields(
    roomId: string,
    playerId: string,
    patch: Partial<PlayerRecord>
  ): Promise<void> {
    const playerRef = ref(this.db, `rooms/${roomId}/players/${playerId}`);
    await update(playerRef, {
      ...patch,
      timestamp: Date.now(),
    });
  }

  async resetAllPlayersForReplay(
    roomId: string,
    playerIds: string[],
    startingLives = INITIAL_LIVES
  ): Promise<void> {
    if (playerIds.length === 0) return;
    const updates: Record<string, unknown> = {};
    const now = Date.now();
    for (const pid of playerIds) {
      updates[`rooms/${roomId}/players/${pid}/lives`] = startingLives;
      updates[`rooms/${roomId}/players/${pid}/action`] = 'idle';
      updates[`rooms/${roomId}/players/${pid}/ready`] = true;
      updates[`rooms/${roomId}/players/${pid}/timestamp`] = now;
    }
    await update(ref(this.db), updates);
  }

  async removePlayer(roomId: string, playerId: string): Promise<void> {
    const playerRef = ref(this.db, `rooms/${roomId}/players/${playerId}`);
    await remove(playerRef);
  }

  async joinOrUpdatePlayer(roomId: string, playerId: string, record: PlayerRecord): Promise<void> {
    const playerRef = ref(this.db, `rooms/${roomId}/players/${playerId}`);
    try {
      await onDisconnect(playerRef).remove();
    } catch {
      // Ignore if offline or unsupported
    }
    await set(playerRef, {
      ...record,
      timestamp: Date.now(),
    });
  }

  async setPlayerAction(roomId: string, playerId: string, action: PlayerAction): Promise<void> {
    const playerRef = ref(this.db, `rooms/${roomId}/players/${playerId}`);
    await update(playerRef, {
      action,
      timestamp: Date.now(),
    });
  }

  async setPlayerReady(roomId: string, playerId: string, ready: boolean): Promise<void> {
    const playerRef = ref(this.db, `rooms/${roomId}/players/${playerId}`);
    await update(playerRef, {
      ready,
      timestamp: Date.now(),
    });
  }

  subscribeSinglePlayer(
    roomId: string,
    playerId: string,
    cb: (player: PlayerRecord | null) => void
  ): Unsubscribe {
    const playerRef = ref(this.db, `rooms/${roomId}/players/${playerId}`);
    return onValue(playerRef, (snapshot) => {
      cb((snapshot.val() as PlayerRecord | null) ?? null);
    });
  }
}
