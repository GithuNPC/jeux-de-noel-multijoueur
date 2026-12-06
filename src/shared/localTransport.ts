import { INITIAL_LIVES, type PlayerAction, type PlayerRecord, type PlayersMap, type RoomMeta } from './types';
import type { RoomTransport, Unsubscribe } from './transport';

interface LocalRoomState {
  meta: RoomMeta;
  players: PlayersMap;
}

const STORAGE_PREFIX = 'toupie-noel:room:';

function defaultRoomState(): LocalRoomState {
  return {
    meta: {
      status: 'lobby',
      countdownStart: null,
      winnerId: null,
      winnerName: null,
      round: 0,
      updatedAt: Date.now(),
    },
    players: {},
  };
}

function readState(roomId: string): LocalRoomState {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${roomId}`);
    if (!raw) return defaultRoomState();
    const parsed = JSON.parse(raw) as Partial<LocalRoomState>;
    return {
      meta: parsed.meta ?? defaultRoomState().meta,
      players: parsed.players ?? {},
    };
  } catch {
    return defaultRoomState();
  }
}

function writeState(roomId: string, state: LocalRoomState): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${roomId}`, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export class LocalRoomTransport implements RoomTransport {
  public readonly mode = 'local' as const;
  private channels = new Map<string, BroadcastChannel>();
  private localListeners = new Map<string, Set<() => void>>();

  private getChannel(roomId: string): BroadcastChannel | null {
    if (typeof BroadcastChannel === 'undefined') return null;
    let ch = this.channels.get(roomId);
    if (!ch) {
      ch = new BroadcastChannel(`toupie-noel-room-${roomId}`);
      ch.onmessage = () => {
        this.notifyLocalListeners(roomId);
      };
      this.channels.set(roomId, ch);
    }
    return ch;
  }

  private notifyLocalListeners(roomId: string): void {
    const set = this.localListeners.get(roomId);
    if (!set) return;
    for (const fn of set) {
      fn();
    }
  }

  private commit(roomId: string, state: LocalRoomState): void {
    writeState(roomId, state);
    this.getChannel(roomId)?.postMessage({ type: 'sync', ts: Date.now() });
    this.notifyLocalListeners(roomId);
  }

  private addRoomObserver(roomId: string, onChange: () => void): Unsubscribe {
    this.getChannel(roomId);
    let set = this.localListeners.get(roomId);
    if (!set) {
      set = new Set();
      this.localListeners.set(roomId, set);
    }
    set.add(onChange);

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === `${STORAGE_PREFIX}${roomId}`) {
        onChange();
      }
    };
    window.addEventListener('storage', onStorage);

    // Emit initial snapshot asynchronously
    queueMicrotask(onChange);

    return () => {
      set?.delete(onChange);
      window.removeEventListener('storage', onStorage);
    };
  }

  async initRoom(roomId: string): Promise<void> {
    const existing = readState(roomId);
    const next: LocalRoomState = {
      meta: {
        status: 'lobby',
        countdownStart: null,
        winnerId: null,
        winnerName: null,
        round: 0,
        updatedAt: Date.now(),
      },
      players: existing.players,
    };
    this.commit(roomId, next);
  }

  subscribePlayers(roomId: string, cb: (players: PlayersMap) => void): Unsubscribe {
    return this.addRoomObserver(roomId, () => {
      cb(readState(roomId).players);
    });
  }

  subscribeMeta(roomId: string, cb: (meta: RoomMeta | null) => void): Unsubscribe {
    return this.addRoomObserver(roomId, () => {
      cb(readState(roomId).meta);
    });
  }

  async updateMeta(roomId: string, patch: Partial<RoomMeta>): Promise<void> {
    const state = readState(roomId);
    state.meta = {
      ...state.meta,
      ...patch,
      updatedAt: Date.now(),
    };
    this.commit(roomId, state);
  }

  async updatePlayerFields(
    roomId: string,
    playerId: string,
    patch: Partial<PlayerRecord>
  ): Promise<void> {
    const state = readState(roomId);
    const current = state.players[playerId];
    if (!current) return;
    state.players[playerId] = {
      ...current,
      ...patch,
      timestamp: Date.now(),
    };
    this.commit(roomId, state);
  }

  async resetAllPlayersForReplay(
    roomId: string,
    playerIds: string[],
    startingLives = INITIAL_LIVES
  ): Promise<void> {
    const state = readState(roomId);
    const now = Date.now();
    for (const pid of playerIds) {
      const current = state.players[pid];
      if (!current) continue;
      state.players[pid] = {
        ...current,
        lives: startingLives,
        action: 'idle',
        ready: true,
        timestamp: now,
      };
    }
    this.commit(roomId, state);
  }

  async removePlayer(roomId: string, playerId: string): Promise<void> {
    const state = readState(roomId);
    if (playerId in state.players) {
      delete state.players[playerId];
      this.commit(roomId, state);
    }
  }

  async joinOrUpdatePlayer(roomId: string, playerId: string, record: PlayerRecord): Promise<void> {
    const state = readState(roomId);
    state.players[playerId] = {
      ...record,
      timestamp: Date.now(),
    };
    this.commit(roomId, state);
  }

  async setPlayerAction(roomId: string, playerId: string, action: PlayerAction): Promise<void> {
    await this.updatePlayerFields(roomId, playerId, { action });
  }

  async setPlayerReady(roomId: string, playerId: string, ready: boolean): Promise<void> {
    await this.updatePlayerFields(roomId, playerId, { ready });
  }

  subscribeSinglePlayer(
    roomId: string,
    playerId: string,
    cb: (player: PlayerRecord | null) => void
  ): Unsubscribe {
    return this.addRoomObserver(roomId, () => {
      cb(readState(roomId).players[playerId] ?? null);
    });
  }
}
