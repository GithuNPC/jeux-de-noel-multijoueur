import {
  COUNTDOWN_SECONDS,
  INITIAL_LIVES,
  INVINCIBILITY_MS,
  JUMP_DURATION_MS,
  MAX_PLAYERS,
  normalizeAvatarConfig,
  randomizeAvatarConfig,
  type AvatarConfig,
  type PlayerAction,
  type PlayersMap,
  type RoomStatus,
} from '../shared/types';
import type { RoomTransport } from '../shared/transport';
import type { AvatarVisualState } from './avatars3d';

const TAU = Math.PI * 2;
const HIT_WINDOW_RAD = 0.16;
export const POLE_OCCLUSION_CENTER = 1.5 * Math.PI;
export const POLE_OCCLUSION_HALF_RAD = 0.52;

export function computePlayerRingAngles(count: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [0.5 * Math.PI];

  const usableArc = TAU - 2 * POLE_OCCLUSION_HALF_RAD;
  const start = POLE_OCCLUSION_CENTER + POLE_OCCLUSION_HALF_RAD;
  const step = usableArc / count;
  const angles: number[] = [];
  for (let i = 0; i < count; i += 1) {
    angles.push(normalizeAngle(start + step * (i + 0.5)));
  }
  return angles;
}

export function normalizeAngle(angle: number): number {
  const m = angle % TAU;
  return m < 0 ? m + TAU : m;
}

export function angularDistance(a: number, b: number): number {
  const diff = Math.abs(normalizeAngle(a) - normalizeAngle(b));
  return diff > Math.PI ? TAU - diff : diff;
}

export function computeDynamicSafeGap(speed: number): number {
  return Math.min(2.2, Math.max(1.25, Math.abs(speed) * 1.05));
}

export function computeHighBarAngle(
  lowAngle: number,
  elapsedSec: number,
  speed: number
): number {
  const minGap = computeDynamicSafeGap(speed);
  const swing = (Math.sin(elapsedSec * 0.55) + 1) * 0.5;
  return normalizeAngle(lowAngle + minGap + swing * (Math.PI - minGap));
}

export function computeJumpHeight(jumpElapsedMs: number): number {
  if (jumpElapsedMs <= 0 || jumpElapsedMs >= JUMP_DURATION_MS) return 0;
  const p = jumpElapsedMs / JUMP_DURATION_MS;
  return 4 * p * (1 - p) * 2.15;
}

export interface CollisionCheckInput {
  playerAngle: number;
  lowBarAngle: number;
  highBarAngle: number;
  jumpHeight: number;
  duckAmount: number;
  invincibleRemainingMs: number;
  lives: number;
}

export interface CollisionCheckResult {
  hitBy: 'low' | 'high' | null;
  newLives: number;
  eliminatedNow: boolean;
  newInvincibleMs: number;
}

export function evaluateBarCollision(input: CollisionCheckInput): CollisionCheckResult {
  if (input.lives <= 0 || input.invincibleRemainingMs > 0) {
    return {
      hitBy: null,
      newLives: input.lives,
      eliminatedNow: false,
      newInvincibleMs: input.invincibleRemainingMs,
    };
  }

  const nearLow = angularDistance(input.playerAngle, input.lowBarAngle) < HIT_WINDOW_RAD;
  const nearHigh = angularDistance(input.playerAngle, input.highBarAngle) < HIT_WINDOW_RAD;

  let hitBy: 'low' | 'high' | null = null;
  if (nearLow && input.jumpHeight < 0.55) {
    hitBy = 'low';
  } else if (nearHigh && input.duckAmount < 0.45) {
    hitBy = 'high';
  }

  if (!hitBy) {
    return {
      hitBy: null,
      newLives: input.lives,
      eliminatedNow: false,
      newInvincibleMs: 0,
    };
  }

  const newLives = Math.max(0, input.lives - 1);
  return {
    hitBy,
    newLives,
    eliminatedNow: newLives === 0,
    newInvincibleMs: newLives > 0 ? INVINCIBILITY_MS : 0,
  };
}

export interface PodiumEntry {
  id: string;
  name: string;
  avatar: AvatarConfig;
  lives: number;
  survivalSec: number;
  isBot: boolean;
  rank: number;
}

export interface InternalPlayer extends AvatarVisualState {
  action: PlayerAction;
  jumpElapsedMs: number;
  eliminatedAtSec: number | null;
  botNextReactionRollAt: number;
  botTargetAction: PlayerAction;
}

const BOT_NAMES = [
  'Flocon',
  'Moustache',
  'Cannelle',
  'Givrée',
  'Biscotte',
  'Comète',
  'Caramel',
  'Étoile',
  'Praline',
  'Blizzard',
];

export interface GameEngineCallbacks {
  onStateRender: (snapshot: GameSnapshot) => void;
  onCountdownTick: (secondsLeft: number) => void;
  onGameStart: () => void;
  onReverseWarning: () => void;
  onPlayerHit: (player: InternalPlayer) => void;
  onPlayerEliminated: (player: InternalPlayer) => void;
  onGameFinished: (podium: PodiumEntry[]) => void;
  onPlayerJoined: () => void;
  onPlayerReady: () => void;
}

export interface GameSnapshot {
  status: RoomStatus;
  round: number;
  countdownSecondsLeft: number;
  speedMultiplier: number;
  reverseWarningActive: boolean;
  direction: 1 | -1;
  players: InternalPlayer[];
  podium: PodiumEntry[];
}

export class GameEngine {
  private readonly roomId: string;
  private readonly transport: RoomTransport;
  private readonly cb: GameEngineCallbacks;

  private playersMap = new Map<string, InternalPlayer>();
  private status: RoomStatus = 'lobby';
  private round = 0;
  private countdownRemainingSec = 0;
  private lastAnnouncedCountdown = -1;

  private playElapsedSec = 0;
  private lowBarAngle = 0;
  private highBarAngle = Math.PI;
  private direction: 1 | -1 = 1;
  private currentSpeed = 0.78;
  private nextReverseAtSec = 11;
  private reversePhase: 'normal' | 'warning' = 'normal';
  private reverseWarningTimerSec = 0;
  private podium: PodiumEntry[] = [];
  private botCounter = 0;

  constructor(roomId: string, transport: RoomTransport, cb: GameEngineCallbacks) {
    this.roomId = roomId;
    this.transport = transport;
    this.cb = cb;
  }

  public getStatus(): RoomStatus {
    return this.status;
  }

  public getBarAngles(): { low: number; high: number; reverseWarning: boolean } {
    return {
      low: this.lowBarAngle,
      high: this.highBarAngle,
      reverseWarning: this.reversePhase === 'warning',
    };
  }

  public getVisualPlayers(): AvatarVisualState[] {
    return Array.from(this.playersMap.values());
  }

  public applyRemotePlayers(remote: PlayersMap): void {
    const remoteIds = new Set(Object.keys(remote));

    // Supprimer les joueurs distants déconnectés (sauf bots locaux)
    for (const [id, p] of this.playersMap.entries()) {
      if (!p.isBot && !remoteIds.has(id)) {
        this.playersMap.delete(id);
      }
    }

    for (const [id, rec] of Object.entries(remote)) {
      const normalizedAvatar = normalizeAvatarConfig(rec.avatar);
      const existing = this.playersMap.get(id);
      if (!existing) {
        if (this.playersMap.size >= MAX_PLAYERS) continue;
        const created = this.createInternalPlayer(id, rec.name, normalizedAvatar, rec.ready, false);
        created.lives = rec.lives;
        created.action = rec.action;
        this.playersMap.set(id, created);
        this.redistributeRingAngles();
        this.cb.onPlayerJoined();
      } else {
        const becameReady = !existing.ready && rec.ready;
        existing.name = rec.name;
        existing.avatar = normalizedAvatar;
        existing.ready = rec.ready;
        // Pendant le lobby, on accepte lives ; pendant playing l'hôte est autoritaire sur lives
        if (this.status === 'lobby') {
          existing.lives = rec.lives;
        }
        if (rec.action !== existing.action) {
          if (rec.action === 'jump' && existing.jumpElapsedMs <= 0) {
            existing.jumpElapsedMs = 0.001;
          }
          existing.action = rec.action;
        }
        if (becameReady && this.status === 'lobby') {
          this.cb.onPlayerReady();
        }
      }
    }

    this.checkAutoCountdown();
    this.emitSnapshot();
  }

  public addDemoBot(): void {
    if (this.playersMap.size >= MAX_PLAYERS) return;
    this.botCounter += 1;
    const id = `bot_${this.botCounter}`;
    const name = `${BOT_NAMES[(this.botCounter - 1) % BOT_NAMES.length]} (Bot)`;
    const avatar = randomizeAvatarConfig();
    const bot = this.createInternalPlayer(id, name, avatar, true, true);
    this.playersMap.set(id, bot);
    this.redistributeRingAngles();
    this.cb.onPlayerJoined();
    this.checkAutoCountdown();
    this.emitSnapshot();
  }

  public addDemoBots(count: number): void {
    for (let i = 0; i < count; i += 1) {
      this.addDemoBot();
    }
  }

  public forceStart(): void {
    if (this.status === 'playing' || this.status === 'countdown') return;
    if (this.playersMap.size === 0) {
      this.addDemoBots(4);
    }
    this.startCountdown();
  }

  public replayWithSamePlayers(): void {
    const realIds: string[] = [];
    for (const p of this.playersMap.values()) {
      p.lives = INITIAL_LIVES;
      p.ready = true;
      p.action = 'idle';
      p.jumpElapsedMs = 0;
      p.jumpHeight = 0;
      p.duckAmount = 0;
      p.invincibleRemainingMs = 0;
      p.eliminated = false;
      p.eliminationProgress = 0;
      p.eliminatedAtSec = null;
      if (!p.isBot) realIds.push(p.id);
    }
    this.redistributeRingAngles();
    void this.transport.resetAllPlayersForReplay(this.roomId, realIds);
    this.startCountdown();
  }

  public returnToLobby(): void {
    this.status = 'lobby';
    this.podium = [];
    for (const p of this.playersMap.values()) {
      p.lives = INITIAL_LIVES;
      p.ready = p.isBot;
      p.action = 'idle';
      p.jumpElapsedMs = 0;
      p.jumpHeight = 0;
      p.duckAmount = 0;
      p.invincibleRemainingMs = 0;
      p.eliminated = false;
      p.eliminationProgress = 0;
      p.eliminatedAtSec = null;
      if (!p.isBot) {
        void this.transport.updatePlayerFields(this.roomId, p.id, {
          lives: INITIAL_LIVES,
          ready: false,
          action: 'idle',
        });
      }
    }
    void this.transport.updateMeta(this.roomId, {
      status: 'lobby',
      countdownStart: null,
      winnerId: null,
      winnerName: null,
    });
    this.emitSnapshot();
  }

  public step(dtSec: number): void {
    const clampedDt = Math.min(0.08, Math.max(0, dtSec));

    // Animation d'éjection hors piste même après élimination ou fin
    for (const p of this.playersMap.values()) {
      if (p.eliminated && p.eliminationProgress < 1) {
        p.eliminationProgress = Math.min(1, p.eliminationProgress + clampedDt * 1.4);
      }
    }

    if (this.status === 'countdown') {
      this.countdownRemainingSec -= clampedDt;
      const ceilSec = Math.max(0, Math.ceil(this.countdownRemainingSec));
      if (ceilSec > 0 && ceilSec !== this.lastAnnouncedCountdown) {
        this.lastAnnouncedCountdown = ceilSec;
        this.cb.onCountdownTick(ceilSec);
      }
      if (this.countdownRemainingSec <= 0) {
        this.beginPlaying();
      }
      this.emitSnapshot();
      return;
    }

    if (this.status !== 'playing') {
      return;
    }

    this.playElapsedSec += clampedDt;
    const baseTargetSpeed = Math.min(2.15, 0.78 + this.playElapsedSec * 0.032);

    if (this.reversePhase === 'normal') {
      this.currentSpeed = THREE_LERP(this.currentSpeed, baseTargetSpeed, clampedDt * 2.5);
      if (this.playElapsedSec >= this.nextReverseAtSec) {
        this.reversePhase = 'warning';
        this.reverseWarningTimerSec = 1.6;
        this.cb.onReverseWarning();
      }
    } else {
      this.reverseWarningTimerSec -= clampedDt;
      // Décélération douce pendant l'alerte
      this.currentSpeed = Math.max(0.08, this.currentSpeed - clampedDt * 1.5);
      if (this.reverseWarningTimerSec <= 0) {
        this.direction = this.direction === 1 ? -1 : 1;
        this.reversePhase = 'normal';
        this.nextReverseAtSec = this.playElapsedSec + 10 + Math.random() * 5;
      }
    }

    this.lowBarAngle = normalizeAngle(this.lowBarAngle + this.direction * this.currentSpeed * clampedDt);
    this.highBarAngle = computeHighBarAngle(this.lowBarAngle, this.playElapsedSec, this.currentSpeed);

    // Mise à jour des joueurs + bots + collisions
    for (const p of this.playersMap.values()) {
      if (p.eliminated) continue;

      if (p.isBot) {
        this.updateBotAI(p);
      }

      if (p.invincibleRemainingMs > 0) {
        p.invincibleRemainingMs = Math.max(0, p.invincibleRemainingMs - clampedDt * 1000);
      }

      // Saut parabolique 0.7s
      if (p.jumpElapsedMs > 0) {
        p.jumpElapsedMs += clampedDt * 1000;
        if (p.jumpElapsedMs >= JUMP_DURATION_MS) {
          p.jumpElapsedMs = 0;
          p.jumpHeight = 0;
          if (p.action === 'jump') {
            p.action = 'idle';
          }
        } else {
          p.jumpHeight = computeJumpHeight(p.jumpElapsedMs);
        }
      } else {
        p.jumpHeight = 0;
      }

      // Accroupissement lissé
      const targetDuck = p.action === 'duck' && p.jumpHeight <= 0.01 ? 1 : 0;
      const duckStep = clampedDt * 9;
      if (p.duckAmount < targetDuck) {
        p.duckAmount = Math.min(targetDuck, p.duckAmount + duckStep);
      } else {
        p.duckAmount = Math.max(targetDuck, p.duckAmount - duckStep);
      }

      const col = evaluateBarCollision({
        playerAngle: p.angle,
        lowBarAngle: this.lowBarAngle,
        highBarAngle: this.highBarAngle,
        jumpHeight: p.jumpHeight,
        duckAmount: p.duckAmount,
        invincibleRemainingMs: p.invincibleRemainingMs,
        lives: p.lives,
      });

      if (col.hitBy) {
        p.lives = col.newLives;
        p.invincibleRemainingMs = col.newInvincibleMs;
        this.cb.onPlayerHit(p);

        if (!p.isBot) {
          void this.transport.updatePlayerFields(this.roomId, p.id, { lives: p.lives });
        }

        if (col.eliminatedNow) {
          p.eliminated = true;
          p.eliminatedAtSec = this.playElapsedSec;
          this.cb.onPlayerEliminated(p);
        }
      }
    }

    this.checkWinCondition();
    this.emitSnapshot();
  }

  private checkAutoCountdown(): void {
    const all = Array.from(this.playersMap.values());
    if (this.status === 'lobby') {
      if (all.length >= 2 && all.length <= MAX_PLAYERS && all.every((p) => p.ready)) {
        this.startCountdown();
      }
    } else if (this.status === 'countdown') {
      if (all.length < 2 || !all.every((p) => p.ready)) {
        // Un joueur s'est déconnecté ou a annulé "Prêt"
        this.status = 'lobby';
        void this.transport.updateMeta(this.roomId, { status: 'lobby', countdownStart: null });
      }
    }
  }

  private startCountdown(): void {
    this.status = 'countdown';
    this.countdownRemainingSec = COUNTDOWN_SECONDS;
    this.lastAnnouncedCountdown = -1;
    this.podium = [];
    void this.transport.updateMeta(this.roomId, {
      status: 'countdown',
      countdownStart: Date.now(),
      winnerId: null,
      winnerName: null,
    });
    this.emitSnapshot();
  }

  private beginPlaying(): void {
    this.status = 'playing';
    this.round += 1;
    this.playElapsedSec = 0;
    this.direction = 1;
    this.currentSpeed = 0.78;
    this.lowBarAngle = 0;
    this.highBarAngle = computeHighBarAngle(0, 0, this.currentSpeed);
    this.reversePhase = 'normal';
    this.nextReverseAtSec = 10 + Math.random() * 4;

    void this.transport.updateMeta(this.roomId, {
      status: 'playing',
      countdownStart: null,
      round: this.round,
    });
    this.cb.onGameStart();
  }

  private updateBotAI(bot: InternalPlayer): void {
    const lowDiff = angularDistance(bot.angle, this.lowBarAngle);
    const highDiff = angularDistance(bot.angle, this.highBarAngle);

    // Taux d'erreur progressif léger pour que les manches se terminent naturellement
    const errorProb = Math.min(0.24, 0.04 + this.playElapsedSec * 0.004);
    if (this.playElapsedSec > bot.botNextReactionRollAt) {
      bot.botNextReactionRollAt = this.playElapsedSec + 0.35;
      if (lowDiff < 0.42 && bot.jumpElapsedMs <= 0) {
        if (Math.random() > errorProb) {
          bot.action = 'jump';
          bot.jumpElapsedMs = 0.001;
        }
      } else if (highDiff < 0.48) {
        bot.action = Math.random() > errorProb ? 'duck' : 'idle';
      } else if (bot.jumpElapsedMs <= 0) {
        bot.action = 'idle';
      }
    }
  }

  private checkWinCondition(): void {
    const all = Array.from(this.playersMap.values());
    if (all.length === 0) return;

    const alive = all.filter((p) => !p.eliminated);
    const shouldEnd = all.length >= 2 ? alive.length <= 1 : alive.length === 0;
    if (!shouldEnd) return;

    this.status = 'finished';
    const sorted = [...all].sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (a.lives !== b.lives) return b.lives - a.lives;
      return (b.eliminatedAtSec ?? this.playElapsedSec) - (a.eliminatedAtSec ?? this.playElapsedSec);
    });

    this.podium = sorted.slice(0, 3).map((p, idx) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      lives: p.lives,
      survivalSec: Math.round((p.eliminated ? (p.eliminatedAtSec ?? this.playElapsedSec) : this.playElapsedSec) * 10) / 10,
      isBot: p.isBot,
      rank: idx + 1,
    }));

    const winner = this.podium[0] ?? null;
    void this.transport.updateMeta(this.roomId, {
      status: 'finished',
      winnerId: winner?.id ?? null,
      winnerName: winner?.name ?? null,
      round: this.round,
    });
    this.cb.onGameFinished(this.podium);
  }

  private createInternalPlayer(
    id: string,
    name: string,
    avatar: AvatarConfig,
    ready: boolean,
    isBot: boolean
  ): InternalPlayer {
    return {
      id,
      name,
      avatar,
      lives: INITIAL_LIVES,
      ready,
      isBot,
      angle: 0,
      spectatorAngle: 0,
      jumpHeight: 0,
      duckAmount: 0,
      invincibleRemainingMs: 0,
      eliminated: false,
      eliminationProgress: 0,
      action: 'idle',
      jumpElapsedMs: 0,
      eliminatedAtSec: null,
      botNextReactionRollAt: 0,
      botTargetAction: 'idle',
    };
  }

  private redistributeRingAngles(): void {
    const list = Array.from(this.playersMap.values());
    const n = list.length;
    if (n === 0) return;
    const angles = computePlayerRingAngles(n);
    list.forEach((p, idx) => {
      const a = angles[idx];
      p.angle = a;
      p.spectatorAngle = normalizeAngle(a + 0.12);
    });
  }

  private emitSnapshot(): void {
    const players = Array.from(this.playersMap.values()).sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      return b.lives - a.lives;
    });

    this.cb.onStateRender({
      status: this.status,
      round: this.round,
      countdownSecondsLeft: Math.max(0, Math.ceil(this.countdownRemainingSec)),
      speedMultiplier: Math.round((this.currentSpeed / 0.78) * 10) / 10,
      reverseWarningActive: this.reversePhase === 'warning',
      direction: this.direction,
      players,
      podium: this.podium,
    });
  }
}

function THREE_LERP(a: number, b: number, t: number): number {
  return a + (b - a) * Math.min(1, Math.max(0, t));
}
