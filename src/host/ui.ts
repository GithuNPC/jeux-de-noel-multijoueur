import QRCode from 'qrcode';
import { renderCartoonAvatarSvg } from '../shared/avatarSvg';
import {
  MAX_PLAYERS,
  type BarModeId,
  type BotSkillId,
  type DifficultyId,
  type GameOptions,
} from '../shared/types';
import type { GameSnapshot, PodiumEntry } from './gameEngine';

export interface HostUiHandlers {
  onAddBot: () => void;
  onAddFourBots: () => void;
  onRemoveBots: () => void;
  onForceStart: () => void;
  onReplaySamePlayers: () => void;
  onReturnLobby: () => void;
  onTogglePause: () => boolean;
  onUpdateOptions: (patch: Partial<GameOptions>) => void;
  onToggleMusic: () => boolean;
  onToggleSfx: () => boolean;
  onUnlockAudio: () => void;
}

export class HostUi {
  private readonly roomId: string;
  private readonly playUrl: string;
  private readonly handlers: HostUiHandlers;

  private readonly lobbyCard: HTMLElement;
  private readonly optionsPanel: HTMLElement;
  private readonly survivorsPanel: HTMLElement;
  private readonly survivorsList: HTMLElement;
  private readonly lobbyPlayersList: HTMLElement;
  private readonly playerCountBadge: HTMLElement;
  private readonly countdownOverlay: HTMLElement;
  private readonly graceBanner: HTMLElement;
  private readonly pauseOverlay: HTMLElement;
  private readonly reverseBanner: HTMLElement;
  private readonly podiumOverlay: HTMLElement;
  private readonly podiumList: HTMLElement;
  private readonly speedBadge: HTMLElement;
  private readonly miniQrWrap: HTMLElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly topLobbyBtn: HTMLButtonElement;
  private readonly toggleOptionsBtn: HTMLButtonElement;

  private optionsOpenInLobby = true;
  private lastPlayersSignature = '';
  private lastOptionsSignature = '';
  private lastCountdownKey = '';
  private lastStatus = '';

  constructor(roomId: string, mode: 'firebase' | 'local', handlers: HostUiHandlers) {
    this.roomId = roomId;
    this.handlers = handlers;
    this.playUrl = `${window.location.origin}/play?room=${roomId}`;

    const root = document.getElementById('hud-root') as HTMLElement;
    root.innerHTML = `
      <header class="top-bar">
        <div class="brand-cluster">
          <span class="logo-pill">🎄 La Toupie de Noël</span>
          <span class="room-code-pill">CODE : <strong>${this.roomId}</strong></span>
          <span class="mode-pill">${
            mode === 'firebase' ? '🔥 Firebase Live' : '🧪 Local multi-onglets'
          }</span>
          <span id="speed-badge" class="speed-pill">Vitesse x1.0</span>
        </div>
        <div class="action-cluster">
          <button id="btn-toggle-options" class="hud-btn active" type="button">⚙️ Options</button>
          <button id="btn-pause" class="hud-btn hidden" type="button">⏸️ Pause</button>
          <button id="btn-top-lobby" class="hud-btn hidden" type="button">🏠 Salon</button>
          <button id="btn-music" class="hud-btn active" type="button">🎵 Musique ON</button>
          <button id="btn-sfx" class="hud-btn active" type="button">🔔 Sons ON</button>
          <a class="hud-btn link-btn" href="${this.playUrl}" target="_blank" rel="noopener">📱 Manette</a>
        </div>
      </header>

      <aside id="lobby-card" class="lobby-card">
        <h2>Rejoins la patinoire !</h2>
        <p class="lobby-sub">Scanne le QR Code sur ton smartphone (ou ouvre un onglet manette)</p>
        <div class="qr-box">
          <img id="qr-img" alt="QR Code rejoindre la partie" />
          <div class="qr-url">${this.playUrl}</div>
        </div>
        <div class="lobby-players-head">
          <span>Joueurs connectés</span>
          <span id="player-count-badge" class="count-pill">0 / ${MAX_PLAYERS}</span>
        </div>
        <ul id="lobby-players-list" class="player-list"></ul>
        <div class="lobby-controls">
          <button id="btn-add-bot" class="ctrl-btn secondary" type="button">+ Bot démo</button>
          <button id="btn-add-4bots" class="ctrl-btn secondary" type="button">+4 Bots</button>
          <button id="btn-clear-bots" class="ctrl-btn secondary span-2" type="button">🗑️ Vider les bots</button>
          <button id="btn-force-start" class="ctrl-btn primary launch-btn span-2" type="button">▶️ Lancer la partie</button>
        </div>
      </aside>

      <aside id="options-panel" class="options-panel">
        <div class="panel-title">⚙️ Options de jeu</div>

        <div class="opt-group">
          <div class="opt-label">Départ de manche</div>
          <div class="opt-row-2">
            <button type="button" class="opt-pill" data-autostart="false">🖐️ Manuel (Bouton)</button>
            <button type="button" class="opt-pill" data-autostart="true">⚡ Auto (prêts)</button>
          </div>
        </div>

        <div class="opt-group">
          <div class="opt-label">Vitesse / Difficulté</div>
          <div class="opt-row-3">
            <button type="button" class="opt-pill" data-diff="chill">❄️ Détente</button>
            <button type="button" class="opt-pill" data-diff="normal">🎄 Classique</button>
            <button type="button" class="opt-pill" data-diff="turbo">⚡ Turbo</button>
          </div>
        </div>

        <div class="opt-group">
          <div class="opt-label">Vies (Cœurs)</div>
          <div class="opt-row-3">
            <button type="button" class="opt-pill" data-lives="1">1 ❤️ Subite</button>
            <button type="button" class="opt-pill" data-lives="3">3 ❤️</button>
            <button type="button" class="opt-pill" data-lives="5">5 ❤️</button>
          </div>
        </div>

        <div class="opt-group">
          <div class="opt-label">Mode des barres</div>
          <div class="opt-row-2">
            <button type="button" class="opt-pill" data-barmode="both">↕️ 2 barres</button>
            <button type="button" class="opt-pill" data-barmode="low_only">⬆️ Saut seul</button>
            <button type="button" class="opt-pill" data-barmode="high_only">⬇️ Esquive seule</button>
            <button type="button" class="opt-pill" data-barmode="chaos">🌀 Chaos</button>
          </div>
        </div>

        <div class="opt-group">
          <div class="opt-label">Inversions de sens</div>
          <div class="opt-row-2">
            <button type="button" class="opt-pill" data-rev="true">🔄 Activées</button>
            <button type="button" class="opt-pill" data-rev="false">➡️ Désactivées</button>
          </div>
        </div>

        <div class="opt-group">
          <div class="opt-label">Niveau des bots</div>
          <div class="opt-row-3">
            <button type="button" class="opt-pill" data-skill="easy">Débutant</button>
            <button type="button" class="opt-pill" data-skill="medium">Normal</button>
            <button type="button" class="opt-pill" data-skill="pro">Expert</button>
          </div>
        </div>
      </aside>

      <aside id="survivors-panel" class="survivors-panel hidden">
        <div class="panel-title">🏆 Survivants</div>
        <ul id="survivors-list" class="player-list"></ul>
        <div id="mini-qr-wrap" class="mini-qr hidden">
          <img id="mini-qr-img" alt="QR Code salle" />
          <div class="mini-qr-meta">
            <span>Rejoindre</span>
            <strong>Code ${this.roomId}</strong>
          </div>
        </div>
      </aside>

      <div id="countdown-overlay" class="center-overlay hidden"></div>
      <div id="grace-banner" class="grace-banner hidden">🛡️ Protection départ</div>
      <div id="reverse-banner" class="reverse-banner hidden">⚠️ INVERSION DE SENS ! ⚠️</div>

      <div id="pause-overlay" class="podium-overlay hidden">
        <div class="podium-card pause-card">
          <h2>⏸️ Partie en pause</h2>
          <p class="lobby-sub center-text">Les barres sont figées. Reprenez la manche ou retournez au salon pour changer les options.</p>
          <div class="podium-actions">
            <button id="btn-resume" class="ctrl-btn primary" type="button">▶️ Reprendre</button>
            <button id="btn-pause-lobby" class="ctrl-btn secondary" type="button">🏠 Retour au salon</button>
          </div>
        </div>
      </div>

      <div id="podium-overlay" class="podium-overlay hidden">
        <div class="podium-card">
          <h2>🏆 Podium de Noël 🏆</h2>
          <div id="podium-list" class="podium-list"></div>
          <div class="podium-actions">
            <button id="btn-replay" class="ctrl-btn primary" type="button">🔁 Rejouer avec les mêmes joueurs</button>
            <button id="btn-lobby" class="ctrl-btn secondary" type="button">🏠 Retour au salon</button>
          </div>
        </div>
      </div>
    `;

    this.lobbyCard = document.getElementById('lobby-card')!;
    this.optionsPanel = document.getElementById('options-panel')!;
    this.survivorsPanel = document.getElementById('survivors-panel')!;
    this.survivorsList = document.getElementById('survivors-list')!;
    this.lobbyPlayersList = document.getElementById('lobby-players-list')!;
    this.playerCountBadge = document.getElementById('player-count-badge')!;
    this.countdownOverlay = document.getElementById('countdown-overlay')!;
    this.graceBanner = document.getElementById('grace-banner')!;
    this.pauseOverlay = document.getElementById('pause-overlay')!;
    this.reverseBanner = document.getElementById('reverse-banner')!;
    this.podiumOverlay = document.getElementById('podium-overlay')!;
    this.podiumList = document.getElementById('podium-list')!;
    this.speedBadge = document.getElementById('speed-badge')!;
    this.miniQrWrap = document.getElementById('mini-qr-wrap')!;
    this.pauseBtn = document.getElementById('btn-pause') as HTMLButtonElement;
    this.topLobbyBtn = document.getElementById('btn-top-lobby') as HTMLButtonElement;
    this.toggleOptionsBtn = document.getElementById('btn-toggle-options') as HTMLButtonElement;

    this.bindEvents();
    void this.renderQrCodes();
  }

  public render(snapshot: GameSnapshot): void {
    const dirLabel = snapshot.direction === 1 ? '↻ Horaire' : '↺ Anti-horaire';
    this.speedBadge.textContent = `Vitesse x${snapshot.speedMultiplier.toFixed(1)} • ${dirLabel}`;

    this.reverseBanner.classList.toggle('hidden', !snapshot.reverseWarningActive || snapshot.paused);
    this.pauseOverlay.classList.toggle('hidden', !snapshot.paused);

    const showGrace =
      snapshot.status === 'playing' &&
      snapshot.startGraceRemainingSec > 0 &&
      !snapshot.goBannerActive &&
      !snapshot.paused;
    this.graceBanner.classList.toggle('hidden', !showGrace);
    if (showGrace) {
      this.graceBanner.textContent = `🛡️ Protection départ (${snapshot.startGraceRemainingSec.toFixed(1)} s)`;
    }

    this.pauseBtn.textContent = snapshot.paused ? '▶️ Reprendre' : '⏸️ Pause';
    this.pauseBtn.classList.toggle('active', snapshot.paused);

    if (snapshot.status === 'countdown' && !snapshot.paused) {
      const key = `cd:${snapshot.countdownSecondsLeft}:${snapshot.direction}`;
      this.countdownOverlay.classList.remove('hidden');
      if (key !== this.lastCountdownKey) {
        this.lastCountdownKey = key;
        const dirText =
          snapshot.direction === 1 ? '↻ SENS HORAIRE →' : '← SENS ANTI-HORAIRE ↺';
        this.countdownOverlay.innerHTML = `
          <div class="countdown-stack">
            <div class="countdown-num">${snapshot.countdownSecondsLeft}</div>
            <div class="dir-callout">${dirText}</div>
            <div class="grace-callout">🛡️ 2,5 s sans dégâts au départ</div>
          </div>
        `;
      }
    } else if (snapshot.status === 'playing' && snapshot.goBannerActive && !snapshot.paused) {
      const key = `go:${snapshot.direction}`;
      this.countdownOverlay.classList.remove('hidden');
      if (key !== this.lastCountdownKey) {
        this.lastCountdownKey = key;
        const dirText =
          snapshot.direction === 1 ? '↻ SENS HORAIRE →' : '← SENS ANTI-HORAIRE ↺';
        this.countdownOverlay.innerHTML = `
          <div class="countdown-stack">
            <div class="go-title">🚀 C'EST PARTI !</div>
            <div class="dir-callout">${dirText}</div>
          </div>
        `;
      }
    } else {
      this.lastCountdownKey = '';
      this.countdownOverlay.classList.add('hidden');
    }

    const inLobby = snapshot.status === 'lobby';
    const inActiveMatch = snapshot.status === 'countdown' || snapshot.status === 'playing';
    this.toggleOptionsBtn.classList.toggle('hidden', !inLobby);
    this.pauseBtn.classList.toggle('hidden', !inActiveMatch);
    this.topLobbyBtn.classList.toggle('hidden', inLobby);
    this.optionsPanel.classList.toggle('hidden', !inLobby || !this.optionsOpenInLobby);

    if (snapshot.status !== this.lastStatus) {
      this.lastStatus = snapshot.status;
      document.body.classList.toggle('mode-playing', !inLobby);
      this.lobbyCard.classList.toggle('hidden', !inLobby);
      this.survivorsPanel.classList.toggle('hidden', inLobby);
      this.miniQrWrap.classList.toggle('hidden', inLobby);
      this.podiumOverlay.classList.toggle('hidden', snapshot.status !== 'finished');

      if (snapshot.status === 'finished') {
        this.renderPodium(snapshot.podium, snapshot.maxLives);
      }
    }

    const optSig = JSON.stringify(snapshot.options);
    if (optSig !== this.lastOptionsSignature) {
      this.lastOptionsSignature = optSig;
      this.syncOptionsUi(snapshot.options);
    }

    const sig =
      `${snapshot.maxLives}|` +
      snapshot.players
        .map(
          (p) =>
            `${p.id}:${p.name}:${p.ready}:${p.lives}:${p.eliminated}:${JSON.stringify(p.avatar)}`
        )
        .join('|');

    if (sig !== this.lastPlayersSignature) {
      this.lastPlayersSignature = sig;
      this.playerCountBadge.textContent = `${snapshot.players.length} / ${MAX_PLAYERS}`;
      this.renderPlayerLists(snapshot);
    }
  }

  private syncOptionsUi(opts: GameOptions): void {
    this.optionsPanel.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === opts.difficulty);
    });
    this.optionsPanel.querySelectorAll<HTMLButtonElement>('[data-lives]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.lives) === opts.startingLives);
    });
    this.optionsPanel.querySelectorAll<HTMLButtonElement>('[data-barmode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.barmode === opts.barMode);
    });
    this.optionsPanel.querySelectorAll<HTMLButtonElement>('[data-rev]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.rev === String(opts.reversalsEnabled));
    });
    this.optionsPanel.querySelectorAll<HTMLButtonElement>('[data-skill]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.skill === opts.botSkill);
    });
    this.optionsPanel.querySelectorAll<HTMLButtonElement>('[data-autostart]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.autostart === String(opts.autoStart));
    });
  }

  private renderPlayerLists(snapshot: GameSnapshot): void {
    const emptyMsg = `<li class="empty-msg">En attente de joueurs... Ajoute des bots démo ou scanne le QR Code !</li>`;

    if (snapshot.players.length === 0) {
      this.lobbyPlayersList.innerHTML = emptyMsg;
      this.survivorsList.innerHTML = emptyMsg;
      return;
    }

    this.lobbyPlayersList.innerHTML = snapshot.players
      .map(
        (p) => `
      <li class="player-row">
        <div class="row-left">
          <span class="mini-av">${renderCartoonAvatarSvg(p.avatar, 32)}</span>
          <span class="row-name">${escapeHtml(p.name)}</span>
        </div>
        <span class="ready-pill ${p.ready ? 'ok' : 'wait'}">
          ${p.ready ? 'Prêt' : 'Création...'}
        </span>
      </li>
    `
      )
      .join('');

    this.survivorsList.innerHTML = snapshot.players
      .map(
        (p) => `
      <li class="player-row ${p.eliminated ? 'is-eliminated' : ''}">
        <div class="row-left">
          <span class="mini-av">${renderCartoonAvatarSvg(p.avatar, 32)}</span>
          <span class="row-name">${escapeHtml(p.name)}</span>
        </div>
        <span class="hearts-row">
          ${
            p.eliminated
              ? '<span class="elim-tag">Hors piste</span>'
              : renderHeartsText(p.lives, snapshot.maxLives)
          }
        </span>
      </li>
    `
      )
      .join('');
  }

  private renderPodium(podium: PodiumEntry[], maxLives: number): void {
    const medals = ['🥇', '🥈', '🥉'];
    this.podiumList.innerHTML = podium
      .map(
        (entry, idx) => `
      <div class="podium-row rank-${idx + 1}">
        <div class="podium-medal">${medals[idx] ?? '⭐'}</div>
        <div class="podium-av">${renderCartoonAvatarSvg(entry.avatar, 62)}</div>
        <div class="podium-info">
          <div class="podium-name">${escapeHtml(entry.name)}</div>
          <div class="podium-meta">Survie : ${entry.survivalSec}s • ${renderHeartsText(entry.lives, maxLives)}</div>
        </div>
      </div>
    `
      )
      .join('');
  }

  private async renderQrCodes(): Promise<void> {
    try {
      const dataUrl = await QRCode.toDataURL(this.playUrl, {
        width: 240,
        margin: 2,
        color: { dark: '#09172e', light: '#ffffff' },
      });
      const img = document.getElementById('qr-img') as HTMLImageElement | null;
      const mini = document.getElementById('mini-qr-img') as HTMLImageElement | null;
      if (img) img.src = dataUrl;
      if (mini) mini.src = dataUrl;
    } catch (err) {
      console.warn('QR Code error', err);
    }
  }

  private bindEvents(): void {
    const unlock = () => this.handlers.onUnlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    document.getElementById('btn-add-bot')?.addEventListener('click', () => {
      unlock();
      this.handlers.onAddBot();
    });
    document.getElementById('btn-add-4bots')?.addEventListener('click', () => {
      unlock();
      this.handlers.onAddFourBots();
    });
    document.getElementById('btn-clear-bots')?.addEventListener('click', () => {
      unlock();
      this.handlers.onRemoveBots();
    });
    document.getElementById('btn-force-start')?.addEventListener('click', () => {
      unlock();
      this.handlers.onForceStart();
    });
    document.getElementById('btn-replay')?.addEventListener('click', () => {
      unlock();
      this.handlers.onReplaySamePlayers();
    });
    document.getElementById('btn-lobby')?.addEventListener('click', () => {
      unlock();
      this.handlers.onReturnLobby();
    });
    document.getElementById('btn-top-lobby')?.addEventListener('click', () => {
      unlock();
      this.handlers.onReturnLobby();
    });
    document.getElementById('btn-pause-lobby')?.addEventListener('click', () => {
      unlock();
      this.handlers.onReturnLobby();
    });
    document.getElementById('btn-pause')?.addEventListener('click', () => {
      unlock();
      this.handlers.onTogglePause();
    });
    document.getElementById('btn-resume')?.addEventListener('click', () => {
      unlock();
      this.handlers.onTogglePause();
    });

    this.toggleOptionsBtn.addEventListener('click', () => {
      unlock();
      this.optionsOpenInLobby = !this.optionsOpenInLobby;
      this.toggleOptionsBtn.classList.toggle('active', this.optionsOpenInLobby);
      this.optionsPanel.classList.toggle('hidden', !this.optionsOpenInLobby);
    });

    this.optionsPanel.addEventListener('click', (ev) => {
      unlock();
      const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!btn) return;
      if (btn.dataset.diff) {
        this.handlers.onUpdateOptions({ difficulty: btn.dataset.diff as DifficultyId });
      } else if (btn.dataset.lives) {
        this.handlers.onUpdateOptions({
          startingLives: Number(btn.dataset.lives) as 1 | 3 | 5,
        });
      } else if (btn.dataset.barmode) {
        this.handlers.onUpdateOptions({ barMode: btn.dataset.barmode as BarModeId });
      } else if (btn.dataset.rev) {
        this.handlers.onUpdateOptions({ reversalsEnabled: btn.dataset.rev === 'true' });
      } else if (btn.dataset.skill) {
        this.handlers.onUpdateOptions({ botSkill: btn.dataset.skill as BotSkillId });
      } else if (btn.dataset.autostart) {
        this.handlers.onUpdateOptions({ autoStart: btn.dataset.autostart === 'true' });
      }
    });

    const musicBtn = document.getElementById('btn-music') as HTMLButtonElement;
    musicBtn.addEventListener('click', () => {
      unlock();
      const on = this.handlers.onToggleMusic();
      musicBtn.classList.toggle('active', on);
      musicBtn.textContent = on ? '🎵 Musique ON' : '🔇 Musique OFF';
    });

    const sfxBtn = document.getElementById('btn-sfx') as HTMLButtonElement;
    sfxBtn.addEventListener('click', () => {
      unlock();
      const on = this.handlers.onToggleSfx();
      sfxBtn.classList.toggle('active', on);
      sfxBtn.textContent = on ? '🔔 Sons ON' : '🔕 Sons OFF';
    });
  }
}

function renderHeartsText(lives: number, maxLives: number): string {
  let out = '';
  const total = Math.max(lives, maxLives);
  for (let i = 0; i < total; i += 1) {
    out += i < lives ? '❤️' : '🖤';
  }
  return out;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
