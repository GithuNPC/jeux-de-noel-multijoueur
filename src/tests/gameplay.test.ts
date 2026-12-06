import { describe, expect, it, vi } from 'vitest';
import {
  GameEngine,
  POLE_OCCLUSION_CENTER,
  POLE_OCCLUSION_HALF_RAD,
  angularDistance,
  computeDynamicSafeGap,
  computeHighBarAngle,
  computeJumpHeight,
  computePlayerRingAngles,
  evaluateBarCollision,
} from '../host/gameEngine';
import { ControllerInputStateMachine, type TimerAdapter } from '../play/controller';
import { renderCartoonAvatarSvg } from '../shared/avatarSvg';
import type { RoomTransport } from '../shared/transport';
import {
  DUCK_MIN_DURATION_MS,
  INVINCIBILITY_MS,
  JUMP_COOLDOWN_MS,
  JUMP_DURATION_MS,
  createDefaultAvatar,
  normalizeAvatarConfig,
  randomizeAvatarConfig,
  type PlayerAction,
  type PlayersMap,
  type RoomMeta,
} from '../shared/types';

function createFakeClock(): {
  timers: TimerAdapter;
  advance: (ms: number) => void;
} {
  let currentTime = 1000;
  let nextId = 1;
  const tasks = new Map<number, { runAt: number; fn: () => void }>();

  const timers: TimerAdapter = {
    now: () => currentTime,
    setTimeout: (fn, ms) => {
      const id = nextId++;
      tasks.set(id, { runAt: currentTime + ms, fn });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimeout: (id) => {
      tasks.delete(id as unknown as number);
    },
  };

  const advance = (ms: number) => {
    const target = currentTime + ms;
    while (true) {
      let nextTaskId: number | null = null;
      let nextRunAt = Infinity;
      for (const [id, task] of tasks.entries()) {
        if (task.runAt <= target && task.runAt < nextRunAt) {
          nextRunAt = task.runAt;
          nextTaskId = id;
        }
      }
      if (nextTaskId === null) break;
      const task = tasks.get(nextTaskId)!;
      tasks.delete(nextTaskId);
      currentTime = task.runAt;
      task.fn();
    }
    currentTime = target;
  };

  return { timers, advance };
}

describe('Décalage dynamique sécurisé des deux barres', () => {
  it('maintient un écart angulaire supérieur ou égal au minGap à toute vitesse', () => {
    const speeds = [0.78, 1.1, 1.5, 1.9, 2.15];
    for (const speed of speeds) {
      const minGap = computeDynamicSafeGap(speed);
      for (let t = 0; t <= 40; t += 0.25) {
        const lowAngle = (t * speed) % (Math.PI * 2);
        const highAngle = computeHighBarAngle(lowAngle, t, speed);
        const dist = angularDistance(lowAngle, highAngle);
        expect(dist).toBeGreaterThanOrEqual(minGap - 1e-6);
      }
    }
  });
});

describe('Machine à états manette mobile (/play)', () => {
  it('déclenche un saut fixe de 700 ms et bloque le spam pendant 850 ms', () => {
    const { timers, advance } = createFakeClock();
    const actions: PlayerAction[] = [];
    const sm = new ControllerInputStateMachine((a) => actions.push(a), undefined, timers);

    expect(sm.triggerJump()).toBe(true);
    expect(sm.getAction()).toBe('jump');

    // Anti-spam pendant le saut et pendant les 150 ms de recharge
    advance(300);
    expect(sm.triggerJump()).toBe(false);
    expect(sm.getAction()).toBe('jump');

    advance(JUMP_DURATION_MS - 300);
    expect(sm.getAction()).toBe('idle');
    expect(sm.triggerJump()).toBe(false);

    advance(JUMP_COOLDOWN_MS);
    expect(sm.triggerJump()).toBe(true);
    expect(actions).toEqual(['jump', 'idle', 'jump']);
  });

  it('garantit un maintien minimum de 800 ms sur appui court SE BAISSER', () => {
    const { timers, advance } = createFakeClock();
    const spy = vi.fn();
    const sm = new ControllerInputStateMachine(spy, undefined, timers);

    sm.startDuck();
    expect(sm.getAction()).toBe('duck');

    advance(120);
    sm.endDuck();
    // Toujours baissé car < 800 ms
    expect(sm.getAction()).toBe('duck');

    advance(DUCK_MIN_DURATION_MS - 120 - 10);
    expect(sm.getAction()).toBe('duck');

    advance(15);
    expect(sm.getAction()).toBe('idle');
    expect(spy).toHaveBeenNthCalledWith(1, 'duck');
    expect(spy).toHaveBeenNthCalledWith(2, 'idle');
  });

  it('relâche SE BAISSER immédiatement si maintenu plus de 800 ms', () => {
    const { timers, advance } = createFakeClock();
    const sm = new ControllerInputStateMachine(() => {}, undefined, timers);

    sm.startDuck();
    advance(DUCK_MIN_DURATION_MS + 250);
    expect(sm.getAction()).toBe('duck');

    sm.endDuck();
    expect(sm.getAction()).toBe('idle');
  });
});

describe('Collisions, invincibilité et élimination', () => {
  it('esquive la barre basse en sautant et la barre haute en se baissant', () => {
    const midJump = computeJumpHeight(JUMP_DURATION_MS / 2);
    expect(midJump).toBeGreaterThan(1.8);

    const lowDodged = evaluateBarCollision({
      playerAngle: 1.0,
      lowBarAngle: 1.02,
      highBarAngle: 3.5,
      jumpHeight: midJump,
      duckAmount: 0,
      invincibleRemainingMs: 0,
      lives: 3,
    });
    expect(lowDodged.hitBy).toBeNull();

    const highDodged = evaluateBarCollision({
      playerAngle: 3.5,
      lowBarAngle: 1.0,
      highBarAngle: 3.52,
      jumpHeight: 0,
      duckAmount: 0.9,
      invincibleRemainingMs: 0,
      lives: 3,
    });
    expect(highDodged.hitBy).toBeNull();
  });

  it('retire 1 cœur et active 1,5 s d’invincibilité puis élimine à 0 cœur', () => {
    const hit1 = evaluateBarCollision({
      playerAngle: 0.5,
      lowBarAngle: 0.5,
      highBarAngle: 3.0,
      jumpHeight: 0,
      duckAmount: 0,
      invincibleRemainingMs: 0,
      lives: 3,
    });
    expect(hit1.hitBy).toBe('low');
    expect(hit1.newLives).toBe(2);
    expect(hit1.newInvincibleMs).toBe(INVINCIBILITY_MS);
    expect(hit1.eliminatedNow).toBe(false);

    // Protégé pendant l’invincibilité
    const blocked = evaluateBarCollision({
      playerAngle: 3.0,
      lowBarAngle: 0.5,
      highBarAngle: 3.0,
      jumpHeight: 0,
      duckAmount: 0,
      invincibleRemainingMs: 900,
      lives: hit1.newLives,
    });
    expect(blocked.hitBy).toBeNull();
    expect(blocked.newLives).toBe(2);

    // Dernier cœur -> élimination
    const fatal = evaluateBarCollision({
      playerAngle: 3.0,
      lowBarAngle: 0.5,
      highBarAngle: 3.0,
      jumpHeight: 0,
      duckAmount: 0,
      invincibleRemainingMs: 0,
      lives: 1,
    });
    expect(fatal.hitBy).toBe('high');
    expect(fatal.newLives).toBe(0);
    expect(fatal.eliminatedNow).toBe(true);
    expect(fatal.newInvincibleMs).toBe(0);
  });
});

describe('Placement des joueurs hors zone cachée derrière le poteau', () => {
  it('exclut la zone derrière le poteau central pour 1 à 20 joueurs', () => {
    for (let count = 1; count <= 20; count += 1) {
      const angles = computePlayerRingAngles(count);
      expect(angles).toHaveLength(count);
      for (const a of angles) {
        expect(angularDistance(a, POLE_OCCLUSION_CENTER)).toBeGreaterThanOrEqual(
          POLE_OCCLUSION_HALF_RAD - 1e-6
        );
      }
    }
  });
});

describe('Personnalisation avancée des avatars', () => {
  it('normalise les anciens profils partiels et génère des looks aléatoires valides', () => {
    const legacy = normalizeAvatarConfig({
      character: 'santa',
      hatColor: '#e63946',
      scarfColor: '#2ec4b6',
    });
    expect(legacy.hatStyle).toBe('classic');
    expect(legacy.accessory).toBe('none');
    expect(legacy.expression).toBe('happy');
    expect(legacy.trailEffect).toBe('none');
    expect(legacy.outfitColor).toBe('#d90429');

    const rnd = randomizeAvatarConfig();
    const svg = renderCartoonAvatarSvg({
      ...rnd,
      hatStyle: 'crown',
      accessory: 'shades',
      expression: 'wink',
      trailEffect: 'rainbow',
    });
    expect(svg).toContain('<svg');
    expect(svg).toContain('#38bdf8');
  });
});

function createMockEngine(): {
  engine: GameEngine;
  lastMeta: () => Partial<RoomMeta> | null;
  triggerRemote: (players: PlayersMap) => void;
} {
  let metaState: Partial<RoomMeta> | null = null;
  let remotePlayers: PlayersMap = {};
  const transport: RoomTransport = {
    mode: 'local',
    initRoom: async () => {},
    subscribePlayers: () => () => {},
    subscribeMeta: () => () => {},
    updateMeta: async (_r, patch) => {
      metaState = { ...(metaState ?? {}), ...patch };
    },
    updatePlayerFields: async (_r, pid, patch) => {
      if (remotePlayers[pid]) {
        remotePlayers[pid] = { ...remotePlayers[pid], ...patch };
      }
    },
    resetAllPlayersForReplay: async () => {},
    removePlayer: async () => {},
    joinOrUpdatePlayer: async () => {},
    setPlayerAction: async () => {},
    setPlayerReady: async () => {},
    subscribeSinglePlayer: () => () => {},
  };

  const engine = new GameEngine('TEST', transport, {
    onStateRender: () => {},
    onCountdownTick: () => {},
    onGameStart: () => {},
    onReverseWarning: () => {},
    onPlayerHit: () => {},
    onPlayerEliminated: () => {},
    onGameFinished: () => {},
    onPlayerJoined: () => {},
    onPlayerReady: () => {},
  });

  return {
    engine,
    lastMeta: () => metaState,
    triggerRemote: (players) => {
      remotePlayers = players;
      engine.applyRemotePlayers(remotePlayers);
    },
  };
}

describe('Retour au salon et options TV Host', () => {
  it('reste au salon après addDemoBots et après returnToLobby avec des bots', () => {
    const { engine, triggerRemote, lastMeta } = createMockEngine();

    engine.addDemoBots(4);
    expect(engine.getStatus()).toBe('lobby');

    engine.forceStart();
    expect(engine.getStatus()).toBe('countdown');

    engine.returnToLobby();
    expect(engine.getStatus()).toBe('lobby');
    expect(lastMeta()?.status).toBe('lobby');

    // Même si un événement transport rappelle applyRemotePlayers, le jeu reste au salon
    triggerRemote({});
    expect(engine.getStatus()).toBe('lobby');
  });

  it('attend le bouton Lancer par défaut et lance en autoStart quand activé', () => {
    const { engine, triggerRemote } = createMockEngine();
    engine.updateOptions({ startingLives: 5, barMode: 'low_only', difficulty: 'turbo' });

    engine.addDemoBot();
    expect(engine.getStatus()).toBe('lobby');

    triggerRemote({
      p1: {
        name: 'Bob',
        avatar: createDefaultAvatar(0),
        ready: true,
        lives: 3,
        action: 'idle',
        timestamp: 1,
      },
    });
    // Par défaut (autoStart: false), le salon attend le bouton "Lancer la partie"
    expect(engine.getStatus()).toBe('lobby');

    // Avec autoStart: true, l'ajout d'un second joueur prêt déclenche le décompte
    engine.updateOptions({ autoStart: true });
    engine.addDemoBot();
    expect(engine.getStatus()).toBe('countdown');
    expect(engine.getBarAngles().lowVisible).toBe(true);
    expect(engine.getBarAngles().highVisible).toBe(false);
    expect(engine.getVisualPlayers()[0].lives).toBe(5);

    expect(engine.togglePause()).toBe(true);
    expect(engine.isPaused()).toBe(true);

    engine.returnToLobby();
    expect(engine.getStatus()).toBe('lobby');
    expect(engine.isPaused()).toBe(false);
    engine.removeAllBots();
    expect(engine.getVisualPlayers()).toHaveLength(1);
  });

  it('place les barres dans la zone vide et protège les joueurs pendant le délai de départ (2,5 s)', () => {
    const { engine, triggerRemote, lastMeta } = createMockEngine();
    engine.updateOptions({ difficulty: 'turbo', startingLives: 3 });

    triggerRemote({
      p1: {
        name: 'Bob',
        avatar: createDefaultAvatar(0),
        ready: true,
        lives: 3,
        action: 'idle',
        timestamp: 1,
      },
      p2: {
        name: 'Alice',
        avatar: createDefaultAvatar(1),
        ready: true,
        lives: 3,
        action: 'idle',
        timestamp: 1,
      },
    });

    engine.forceStart();
    expect(engine.getStatus()).toBe('countdown');
    expect(angularDistance(engine.getBarAngles().low, POLE_OCCLUSION_CENTER)).toBeLessThan(1e-6);
    expect(lastMeta()?.startDirection).toBe(1);

    // Fin exacte du décompte (3 s) -> début de manche
    for (let i = 0; i < 80 && engine.getStatus() === 'countdown'; i += 1) {
      engine.step(0.05);
    }
    expect(engine.getStatus()).toBe('playing');

    // Pendant 2,4 s (< 2,5 s de grâce) même sans aucun saut/esquive, personne ne perd de cœur
    for (let i = 0; i < 48; i += 1) {
      engine.step(0.05);
    }
    for (const p of engine.getVisualPlayers()) {
      expect(p.lives).toBe(3);
    }

    // Une fois le délai de grâce écoulé, les collisions retirent bien des cœurs
    for (let i = 0; i < 45; i += 1) {
      engine.step(0.05);
    }
    const minLives = Math.min(...engine.getVisualPlayers().map((p) => p.lives));
    expect(minLives).toBeLessThan(3);
  });
});
