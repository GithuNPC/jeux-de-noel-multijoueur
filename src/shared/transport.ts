import type { PlayerAction, PlayerRecord, PlayersMap, RoomMeta } from './types';
import { FirebaseRoomTransport, isFirebaseConfigured } from './firebaseTransport';
import { LocalRoomTransport } from './localTransport';

export type Unsubscribe = () => void;

export interface RoomTransport {
  readonly mode: 'firebase' | 'local';
  initRoom(roomId: string): Promise<void>;
  subscribePlayers(roomId: string, cb: (players: PlayersMap) => void): Unsubscribe;
  subscribeMeta(roomId: string, cb: (meta: RoomMeta | null) => void): Unsubscribe;
  updateMeta(roomId: string, patch: Partial<RoomMeta>): Promise<void>;
  updatePlayerFields(roomId: string, playerId: string, patch: Partial<PlayerRecord>): Promise<void>;
  resetAllPlayersForReplay(
    roomId: string,
    playerIds: string[],
    startingLives?: number
  ): Promise<void>;
  removePlayer(roomId: string, playerId: string): Promise<void>;
  joinOrUpdatePlayer(roomId: string, playerId: string, record: PlayerRecord): Promise<void>;
  setPlayerAction(roomId: string, playerId: string, action: PlayerAction): Promise<void>;
  setPlayerReady(roomId: string, playerId: string, ready: boolean): Promise<void>;
  subscribeSinglePlayer(
    roomId: string,
    playerId: string,
    cb: (player: PlayerRecord | null) => void
  ): Unsubscribe;
}

export function createRoomTransport(): RoomTransport {
  if (isFirebaseConfigured()) {
    try {
      return new FirebaseRoomTransport();
    } catch (err) {
      console.warn('[Transport] Échec init Firebase, bascule en mode local multi-onglets.', err);
    }
  }
  return new LocalRoomTransport();
}
