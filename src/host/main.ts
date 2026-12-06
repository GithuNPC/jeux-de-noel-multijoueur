import './style.css';
import { createRoomTransport } from '../shared/transport';
import { DEFAULT_GAME_OPTIONS, generateRoomCode, sanitizeRoomCode } from '../shared/types';
import { ChristmasAudioEngine } from './audio';
import { Avatars3DManager } from './avatars3d';
import { GameEngine, type GameSnapshot } from './gameEngine';
import { loadHostModels } from './models';
import { RinkScene } from './scene';
import { HostUi } from './ui';

function resolveRoomCode(): string {
  const url = new URL(window.location.href);
  const existing = sanitizeRoomCode(url.searchParams.get('room'));
  if (existing.length >= 3) return existing;
  const fresh = generateRoomCode(4);
  url.searchParams.set('room', fresh);
  window.history.replaceState({}, '', url.toString());
  return fresh;
}

const roomId = resolveRoomCode();
const transport = createRoomTransport();
const audio = new ChristmasAudioEngine();

const canvasContainer = document.getElementById('scene-container') as HTMLElement;
const rinkScene = new RinkScene(canvasContainer);
const avatars3d = new Avatars3DManager(rinkScene.scene);

void loadHostModels().then((lib) => {
  rinkScene.applyBlenderModels(lib);
  avatars3d.setModelLibrary(lib);
});

let latestSnapshot: GameSnapshot = {
  status: 'lobby',
  paused: false,
  round: 0,
  countdownSecondsLeft: 0,
  goBannerActive: false,
  startGraceRemainingSec: 0,
  speedMultiplier: 1,
  reverseWarningActive: false,
  direction: 1,
  lowBarEnabled: true,
  highBarEnabled: true,
  maxLives: DEFAULT_GAME_OPTIONS.startingLives,
  options: { ...DEFAULT_GAME_OPTIONS },
  players: [],
  podium: [],
};

const ui = new HostUi(roomId, transport.mode, {
  onAddBot: () => engine.addDemoBot(),
  onAddFourBots: () => engine.addDemoBots(4),
  onRemoveBots: () => engine.removeAllBots(),
  onForceStart: () => engine.forceStart(),
  onReplaySamePlayers: () => engine.replayWithSamePlayers(),
  onReturnLobby: () => engine.returnToLobby(),
  onTogglePause: () => engine.togglePause(),
  onUpdateOptions: (patch) => engine.updateOptions(patch),
  onToggleMusic: () => {
    audio.setMusicEnabled(!audio.isMusicEnabled());
    return audio.isMusicEnabled();
  },
  onToggleSfx: () => {
    audio.setSfxEnabled(!audio.isSfxEnabled());
    return audio.isSfxEnabled();
  },
  onUnlockAudio: () => audio.unlock(),
});

const engine = new GameEngine(roomId, transport, {
  onStateRender: (snap) => {
    latestSnapshot = snap;
    audio.setSpeedMultiplier(snap.speedMultiplier);
    ui.render(snap);
  },
  onCountdownTick: (sec) => audio.playCountdownTick(sec),
  onGameStart: () => audio.playGo(),
  onReverseWarning: () => audio.playReverseAlert(),
  onPlayerHit: (player) => {
    audio.playHit();
    const x = Math.cos(player.angle) * 6.2;
    const z = Math.sin(player.angle) * 6.2;
    rinkScene.spawnImpactBurst(x, 1.0 + player.jumpHeight, z, 0xff4d6d);
  },
  onPlayerEliminated: (player) => {
    audio.playEliminate();
    const x = Math.cos(player.angle) * 6.2;
    const z = Math.sin(player.angle) * 6.2;
    rinkScene.spawnImpactBurst(x, 1.2, z, 0xffd166);
  },
  onGameFinished: () => {
    audio.playVictory();
    rinkScene.spawnVictoryConfetti();
  },
  onPlayerJoined: () => audio.playJoin(),
  onPlayerReady: () => audio.playReady(),
});

void transport.initRoom(roomId).then(() => {
  transport.subscribePlayers(roomId, (players) => {
    engine.applyRemotePlayers(players);
  });
});

let lastFrameMs = performance.now();
let elapsedSec = 0;

function animate(nowMs: number): void {
  const dt = Math.min(0.08, (nowMs - lastFrameMs) / 1000);
  lastFrameMs = nowMs;
  if (!latestSnapshot.paused) {
    elapsedSec += dt;
  }

  engine.step(dt);
  const bars = engine.getBarAngles();
  avatars3d.sync(engine.getVisualPlayers(), elapsedSec);
  rinkScene.update(
    dt,
    elapsedSec,
    bars.low,
    bars.high,
    bars.reverseWarning,
    bars.lowVisible,
    bars.highVisible,
    bars.direction,
    bars.showDirectionArrows
  );

  requestAnimationFrame(animate);
}

ui.render(latestSnapshot);
requestAnimationFrame(animate);
