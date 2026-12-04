import QRCode from 'qrcode';
import { renderCartoonAvatarSvg } from '../shared/avatarSvg';
import { INITIAL_LIVES, MAX_PLAYERS } from '../shared/types';
import type { GameSnapshot, PodiumEntry } from './gameEngine';

export interface HostUiHandlers {
  onAddBot: () => void;
  onAddFourBots: () => void;
  onForceStart: () => void;
  onReplaySamePlayers: () => void;
  onReturnLobby: () => void;
  onToggleMusic: () => boolean;
  onToggleSfx: () => boolean;
  onUnlockAudio: () => void;
}

export class HostUi {
  private readonly roomId: string;
  private readonly playUrl: string;
  private readonly handlers: HostUiHandlers;

  private readonly lobbyCard: HTMLElement;
  private readonly survivorsPanel: HTMLElement;
  private readonly survivorsList: HTMLElement;
  private readonly lobbyPlayersList: HTMLElement;
  private readonly playerCountBadge: HTMLElement;
  private readonly countdownOverlay: HTMLElement;
  private readonly reverseBanner: HTMLElement;
  private readonly podiumOverlay: HTMLElement;
  private readonly podiumList: HTMLElement;
  private readonly speedBadge: HTMLElement;
  private readonly miniQrWrap: HTMLElement;

  private lastPlayersSignature = '';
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
          <button id="btn-music" class="hud-btn active" type="button">🎵 Musique ON</button>
          <button id="btn-sfx" class="hud-btn active" type="button">🔔 Sons ON</button>
          <a class="hud-btn link-btn" href="${this.playUrl}" target="_blank" rel="noopener">📱 Ouvrir manette</a>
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
          <button id="btn-force-start" class="ctrl-btn primary" type="button">🚀 Forcer le départ</button>
        </div>
      </aside>

      <aside id="survivors-panel" class="survivors-panel hidden">
        <div class="panel-title">🏆 Survivants</div>
        <ul id="survivors-list" class="player-list"></ul>
      </aside>

      <div id="mini-qr-wrap" class="mini-qr hidden">
        <img id="mini-qr-img" alt="QR Code salle" />
        <span>Code ${this.roomId}</span>
      </div>

      <div id="countdown-overlay" class="center-overlay hidden"></div>
      <div id="reverse-banner" class="reverse-banner hidden">⚠️ INVERSION DE SENS ! ⚠️</div>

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
    this.survivorsPanel = document.getElementById('survivors-panel')!;
    this.survivorsList = document.getElementById('survivors-list')!;
    this.lobbyPlayersList = document.getElementById('lobby-players-list')!;
    this.playerCountBadge = document.getElementById('player-count-badge')!;
    this.countdownOverlay = document.getElementById('countdown-overlay')!;
    this.reverseBanner = document.getElementById('reverse-banner')!;
    this.podiumOverlay = document.getElementById('podium-overlay')!;
    this.podiumList = document.getElementById('podium-list')!;
    this.speedBadge = document.getElementById('speed-badge')!;
    this.miniQrWrap = document.getElementById('mini-qr-wrap')!;

    this.bindEvents();
    void this.renderQrCodes();
  }

  public render(snapshot: GameSnapshot): void {
    this.speedBadge.textContent = `Vitesse x${snapshot.speedMultiplier.toFixed(1)} ${
      snapshot.direction === 1 ? '↻' : '↺'
    }`;

    this.reverseBanner.classList.toggle('hidden', !snapshot.reverseWarningActive);

    if (snapshot.status === 'countdown') {
      this.countdownOverlay.classList.remove('hidden');
      this.countdownOverlay.innerHTML = `<div class="countdown-num">${snapshot.countdownSecondsLeft}</div>`;
    } else {
      this.countdownOverlay.classList.add('hidden');
    }

    if (snapshot.status !== this.lastStatus) {
      this.lastStatus = snapshot.status;
      this.lobbyCard.classList.toggle('hidden', snapshot.status !== 'lobby');
      this.survivorsPanel.classList.toggle('hidden', snapshot.status === 'lobby');
      this.miniQrWrap.classList.toggle('hidden', snapshot.status === 'lobby');
      this.podiumOverlay.classList.toggle('hidden', snapshot.status !== 'finished');

      if (snapshot.status === 'finished') {
        this.renderPodium(snapshot.podium);
      }
    }

    const sig = snapshot.players
      .map((p) => `${p.id}:${p.name}:${p.ready}:${p.lives}:${p.eliminated}:${p.avatar.character}:${p.avatar.hatColor}:${p.avatar.scarfColor}`)
      .join('|');

    if (sig !== this.lastPlayersSignature) {
      this.lastPlayersSignature = sig;
      this.playerCountBadge.textContent = `${snapshot.players.length} / ${MAX_PLAYERS}`;
      this.renderPlayerLists(snapshot);
    }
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
              : renderHeartsText(p.lives)
          }
        </span>
      </li>
    `
      )
      .join('');
  }

  private renderPodium(podium: PodiumEntry[]): void {
    const medals = ['🥇', '🥈', '🥉'];
    this.podiumList.innerHTML = podium
      .map(
        (entry, idx) => `
      <div class="podium-row rank-${idx + 1}">
        <div class="podium-medal">${medals[idx] ?? '⭐'}</div>
        <div class="podium-av">${renderCartoonAvatarSvg(entry.avatar, 62)}</div>
        <div class="podium-info">
          <div class="podium-name">${escapeHtml(entry.name)}</div>
          <div class="podium-meta">Survie : ${entry.survivalSec}s • ${renderHeartsText(entry.lives)}</div>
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

function renderHeartsText(lives: number): string {
  let out = '';
  for (let i = 0; i < INITIAL_LIVES; i += 1) {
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
