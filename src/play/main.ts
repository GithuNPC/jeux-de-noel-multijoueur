import './style.css';
import { renderCartoonAvatarSvg } from '../shared/avatarSvg';
import { createRoomTransport } from '../shared/transport';
import {
  ACCESSORY_LIST,
  CHARACTER_LIST,
  EXPRESSION_LIST,
  HAT_COLORS,
  HAT_STYLE_LIST,
  INITIAL_LIVES,
  JUMP_COOLDOWN_MS,
  JUMP_DURATION_MS,
  OUTFIT_COLORS,
  SCARF_COLORS,
  TRAIL_EFFECT_LIST,
  createDefaultAvatar,
  defaultOutfitColorForCharacter,
  generatePlayerId,
  normalizeAvatarConfig,
  randomizeAvatarConfig,
  sanitizePlayerName,
  sanitizeRoomCode,
  type AccessoryId,
  type AvatarConfig,
  type CharacterId,
  type ExpressionId,
  type HatStyle,
  type PlayerAction,
  type PlayerRecord,
  type RoomMeta,
  type TrailEffectId,
} from '../shared/types';
import { ControllerInputStateMachine } from './controller';

const NAME_STORAGE_KEY = 'toupie-noel:player-name';
const PLAYER_ID_KEY = 'toupie-noel:player-id';
const AVATAR_STORAGE_KEY = 'toupie-noel:avatar';

type CreatorTab = 'perso' | 'style' | 'colors' | 'effect';

const appEl = document.getElementById('app') as HTMLElement;
const transport = createRoomTransport();

function loadOrCreatePlayerId(): string {
  const existing = window.sessionStorage.getItem(PLAYER_ID_KEY);
  if (existing) return existing;
  const id = generatePlayerId();
  window.sessionStorage.setItem(PLAYER_ID_KEY, id);
  return id;
}

function loadSavedName(): string {
  return window.localStorage.getItem(NAME_STORAGE_KEY) || '';
}

function loadSavedAvatar(): AvatarConfig {
  try {
    const raw = window.localStorage.getItem(AVATAR_STORAGE_KEY);
    if (raw) {
      return normalizeAvatarConfig(JSON.parse(raw) as Partial<AvatarConfig>);
    }
  } catch {
    // Fallback below
  }
  return createDefaultAvatar(Math.floor(Math.random() * CHARACTER_LIST.length));
}

function tryLockPortrait(): void {
  const orientation = (
    screen as unknown as { orientation?: { lock?: (mode: string) => Promise<void> } }
  ).orientation;
  orientation?.lock?.('portrait').catch(() => {
    // CSS landscape guard prend le relais sur les navigateurs qui bloquent orientation.lock
  });
}

function renderRoomGate(initialCode: string): void {
  appEl.innerHTML = `
    <section class="room-gate">
      <div class="festive-card">
        <h1 class="brand-title">🎄 La Toupie de Noël</h1>
        <p class="brand-sub">Entrez le code affiché sur l'écran principal (PC/TV) pour rejoindre la patinoire.</p>
        <input
          id="room-code-input"
          class="room-input"
          type="text"
          maxlength="8"
          autocomplete="off"
          placeholder="CODE"
          value="${initialCode}"
        />
        <button id="join-room-btn" class="primary-btn" type="button">Rejoindre la partie</button>
      </div>
    </section>
  `;

  const input = document.getElementById('room-code-input') as HTMLInputElement;
  const btn = document.getElementById('join-room-btn') as HTMLButtonElement;

  const submit = () => {
    const code = sanitizeRoomCode(input.value);
    if (code.length < 3) {
      input.focus();
      return;
    }
    tryLockPortrait();
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    window.history.replaceState({}, '', url.toString());
    bootRoomSession(code);
  };

  btn.addEventListener('click', submit);
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') submit();
  });
}

function bootRoomSession(roomId: string): void {
  const playerId = loadOrCreatePlayerId();
  let playerName = loadSavedName();
  let avatar = loadSavedAvatar();
  let activeTab: CreatorTab = 'perso';
  let isReady = false;
  let joined = false;
  let currentLives = INITIAL_LIVES;
  let lastMeta: RoomMeta | null = null;
  let lastScreenKind: 'creator' | 'controller' | 'eliminated' | 'finished' | null = null;

  let progressRaf = 0;

  const stateMachine = new ControllerInputStateMachine(
    (action: PlayerAction) => {
      void transport.setPlayerAction(roomId, playerId, action);
    },
    () => {
      updateControllerVisuals();
    }
  );

  const buildRecord = (): PlayerRecord => ({
    name: sanitizePlayerName(playerName),
    avatar,
    ready: isReady,
    lives: currentLives,
    action: stateMachine.getAction(),
    timestamp: Date.now(),
  });

  const syncProfile = async (): Promise<void> => {
    window.localStorage.setItem(NAME_STORAGE_KEY, playerName);
    window.localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(avatar));
    joined = true;
    await transport.joinOrUpdatePlayer(roomId, playerId, buildRecord());
  };

  const renderHeartsHtml = (lives: number): string => {
    const maxLives = Math.max(lives, lastMeta?.maxLives ?? INITIAL_LIVES);
    let html = '';
    for (let i = 0; i < maxLives; i += 1) {
      const alive = i < lives;
      html += `<span class="${alive ? 'heart-alive' : 'heart-lost'}">❤️</span>`;
    }
    return html;
  };

  const renderCreatorTabBody = (): string => {
    switch (activeTab) {
      case 'perso':
        return `
          <div>
            <div class="section-label">Personnage</div>
            <div id="char-grid" class="char-grid">
              ${CHARACTER_LIST.map(
                (c) => `
                <button
                  type="button"
                  class="char-btn ${avatar.character === c.id ? 'active' : ''}"
                  data-char="${c.id}"
                >
                  <span class="emoji">${c.emoji}</span>
                  <span>${c.label}</span>
                </button>
              `
              ).join('')}
            </div>
          </div>
          <div>
            <div class="section-label">Expression</div>
            <div id="expr-grid" class="opt-grid-5">
              ${EXPRESSION_LIST.map(
                (ex) => `
                <button
                  type="button"
                  class="mini-opt-btn ${avatar.expression === ex.id ? 'active' : ''}"
                  data-expr="${ex.id}"
                >
                  <span class="emoji">${ex.emoji}</span>
                  <span>${ex.label}</span>
                </button>
              `
              ).join('')}
            </div>
          </div>
        `;

      case 'style':
        return `
          <div>
            <div class="section-label">Chapeau</div>
            <div id="hat-style-grid" class="char-grid">
              ${HAT_STYLE_LIST.map(
                (h) => `
                <button
                  type="button"
                  class="char-btn ${avatar.hatStyle === h.id ? 'active' : ''}"
                  data-hat-style="${h.id}"
                >
                  <span class="emoji">${h.emoji}</span>
                  <span>${h.label}</span>
                </button>
              `
              ).join('')}
            </div>
          </div>
          <div>
            <div class="section-label">Accessoire</div>
            <div id="acc-grid" class="char-grid">
              ${ACCESSORY_LIST.map(
                (a) => `
                <button
                  type="button"
                  class="char-btn ${avatar.accessory === a.id ? 'active' : ''}"
                  data-acc="${a.id}"
                >
                  <span class="emoji">${a.emoji}</span>
                  <span>${a.label}</span>
                </button>
              `
              ).join('')}
            </div>
          </div>
        `;

      case 'colors':
        return `
          <div>
            <div class="section-label">Couleur de tenue</div>
            <div id="outfit-swatches" class="swatch-row">
              ${OUTFIT_COLORS.map(
                (c) => `
                <button
                  type="button"
                  class="swatch-btn ${avatar.outfitColor === c.hex ? 'active' : ''}"
                  data-outfit="${c.hex}"
                  title="${c.name}"
                  style="background:${c.hex}"
                ></button>
              `
              ).join('')}
            </div>
          </div>
          <div>
            <div class="section-label">Couleur du chapeau</div>
            <div id="hat-swatches" class="swatch-row">
              ${HAT_COLORS.map(
                (c) => `
                <button
                  type="button"
                  class="swatch-btn ${avatar.hatColor === c.hex ? 'active' : ''}"
                  data-hat="${c.hex}"
                  title="${c.name}"
                  style="background:${c.hex}"
                ></button>
              `
              ).join('')}
            </div>
          </div>
          <div>
            <div class="section-label">Couleur de l'écharpe</div>
            <div id="scarf-swatches" class="swatch-row">
              ${SCARF_COLORS.map(
                (c) => `
                <button
                  type="button"
                  class="swatch-btn ${avatar.scarfColor === c.hex ? 'active' : ''}"
                  data-scarf="${c.hex}"
                  title="${c.name}"
                  style="background:${c.hex}"
                ></button>
              `
              ).join('')}
            </div>
          </div>
        `;

      case 'effect':
        return `
          <div>
            <div class="section-label">Aura de patinage</div>
            <div id="trail-grid" class="char-grid">
              ${TRAIL_EFFECT_LIST.map(
                (tr) => `
                <button
                  type="button"
                  class="char-btn ${avatar.trailEffect === tr.id ? 'active' : ''}"
                  data-trail="${tr.id}"
                >
                  <span class="emoji">${tr.emoji}</span>
                  <span>${tr.label}</span>
                </button>
              `
              ).join('')}
            </div>
          </div>
        `;
    }
  };

  const renderCreator = (): void => {
    lastScreenKind = 'creator';
    appEl.innerHTML = `
      <section class="creator-screen">
        <div class="top-pill-bar">
          <span class="room-badge">Salle ${roomId}</span>
          <span class="mode-badge">${
            transport.mode === 'firebase' ? '⚡ Temps réel' : '🧪 Local multi-onglets'
          }</span>
        </div>

        <div class="avatar-stage">
          <button id="random-avatar-btn" class="random-btn" type="button">🎲 Aléatoire</button>
          <div id="avatar-preview" class="avatar-preview">
            ${renderCartoonAvatarSvg(avatar, 118)}
          </div>
          <input
            id="player-name-input"
            class="name-input"
            type="text"
            maxlength="20"
            placeholder="Ton prénom (ex: Bob)"
            value="${playerName.replace(/"/g, '&quot;')}"
          />
        </div>

        <div id="creator-tabs" class="tabs-bar">
          <button type="button" class="tab-btn ${activeTab === 'perso' ? 'active' : ''}" data-tab="perso">🧑 Perso</button>
          <button type="button" class="tab-btn ${activeTab === 'style' ? 'active' : ''}" data-tab="style">🎩 Style</button>
          <button type="button" class="tab-btn ${activeTab === 'colors' ? 'active' : ''}" data-tab="colors">🎨 Couleurs</button>
          <button type="button" class="tab-btn ${activeTab === 'effect' ? 'active' : ''}" data-tab="effect">✨ Effet</button>
        </div>

        <div id="tab-panel" class="tab-panel">
          ${renderCreatorTabBody()}
        </div>

        <button id="ready-btn" class="ready-btn ${isReady ? 'is-ready' : ''}" type="button">
          ${isReady ? '✅ PRÊT ! (Annuler)' : 'JE SUIS PRÊT !'}
        </button>
        <div id="ready-status" class="ready-status">
          ${
            isReady
              ? 'En attente des autres joueurs sur la patinoire...'
              : 'Personnalise ton avatar puis appuie sur JE SUIS PRÊT !'
          }
        </div>
      </section>
    `;

    const previewEl = document.getElementById('avatar-preview') as HTMLElement;
    const nameInput = document.getElementById('player-name-input') as HTMLInputElement;
    const readyBtn = document.getElementById('ready-btn') as HTMLButtonElement;
    const readyStatus = document.getElementById('ready-status') as HTMLElement;
    const tabPanel = document.getElementById('tab-panel') as HTMLElement;

    const refreshPreview = () => {
      previewEl.innerHTML = renderCartoonAvatarSvg(avatar, 118);
    };

    const refreshTabBody = () => {
      tabPanel.innerHTML = renderCreatorTabBody();
    };

    nameInput.addEventListener('input', () => {
      playerName = nameInput.value;
      if (joined) {
        void transport.updatePlayerFields(roomId, playerId, {
          name: sanitizePlayerName(playerName),
        });
      }
      window.localStorage.setItem(NAME_STORAGE_KEY, playerName);
    });

    document.getElementById('random-avatar-btn')?.addEventListener('click', () => {
      avatar = randomizeAvatarConfig();
      refreshPreview();
      refreshTabBody();
      if (joined) void syncProfile();
    });

    document.getElementById('creator-tabs')?.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-tab]');
      if (!btn || !btn.dataset.tab) return;
      activeTab = btn.dataset.tab as CreatorTab;
      document.querySelectorAll('#creator-tabs .tab-btn').forEach((el) => {
        el.classList.toggle('active', el === btn);
      });
      refreshTabBody();
    });

    tabPanel.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement;
      const charBtn = target.closest<HTMLButtonElement>('[data-char]');
      if (charBtn?.dataset.char) {
        const nextChar = charBtn.dataset.char as CharacterId;
        avatar = {
          ...avatar,
          character: nextChar,
          outfitColor: defaultOutfitColorForCharacter(nextChar),
        };
        refreshPreview();
        refreshTabBody();
        if (joined) void syncProfile();
        return;
      }

      const exprBtn = target.closest<HTMLButtonElement>('[data-expr]');
      if (exprBtn?.dataset.expr) {
        avatar = { ...avatar, expression: exprBtn.dataset.expr as ExpressionId };
        refreshPreview();
        refreshTabBody();
        if (joined) void syncProfile();
        return;
      }

      const hatStyleBtn = target.closest<HTMLButtonElement>('[data-hat-style]');
      if (hatStyleBtn?.dataset.hatStyle) {
        avatar = { ...avatar, hatStyle: hatStyleBtn.dataset.hatStyle as HatStyle };
        refreshPreview();
        refreshTabBody();
        if (joined) void syncProfile();
        return;
      }

      const accBtn = target.closest<HTMLButtonElement>('[data-acc]');
      if (accBtn?.dataset.acc) {
        avatar = { ...avatar, accessory: accBtn.dataset.acc as AccessoryId };
        refreshPreview();
        refreshTabBody();
        if (joined) void syncProfile();
        return;
      }

      const outfitBtn = target.closest<HTMLButtonElement>('[data-outfit]');
      if (outfitBtn?.dataset.outfit) {
        avatar = { ...avatar, outfitColor: outfitBtn.dataset.outfit };
        refreshPreview();
        refreshTabBody();
        if (joined) void syncProfile();
        return;
      }

      const hatBtn = target.closest<HTMLButtonElement>('[data-hat]');
      if (hatBtn?.dataset.hat) {
        avatar = { ...avatar, hatColor: hatBtn.dataset.hat };
        refreshPreview();
        refreshTabBody();
        if (joined) void syncProfile();
        return;
      }

      const scarfBtn = target.closest<HTMLButtonElement>('[data-scarf]');
      if (scarfBtn?.dataset.scarf) {
        avatar = { ...avatar, scarfColor: scarfBtn.dataset.scarf };
        refreshPreview();
        refreshTabBody();
        if (joined) void syncProfile();
        return;
      }

      const trailBtn = target.closest<HTMLButtonElement>('[data-trail]');
      if (trailBtn?.dataset.trail) {
        avatar = { ...avatar, trailEffect: trailBtn.dataset.trail as TrailEffectId };
        refreshPreview();
        refreshTabBody();
        if (joined) void syncProfile();
      }
    });

    readyBtn.addEventListener('click', async () => {
      tryLockPortrait();
      playerName = sanitizePlayerName(nameInput.value || playerName);
      nameInput.value = playerName;
      isReady = !isReady;
      readyBtn.classList.toggle('is-ready', isReady);
      readyBtn.textContent = isReady ? '✅ PRÊT ! (Annuler)' : 'JE SUIS PRÊT !';
      readyStatus.textContent = isReady
        ? 'Super ! En attente du départ automatique...'
        : 'Personnalise ton avatar puis appuie sur JE SUIS PRÊT !';
      await syncProfile();
    });

    void syncProfile();
  };

  const renderController = (): void => {
    lastScreenKind = 'controller';
    const isCountdown = lastMeta?.status === 'countdown';
    const dirHint =
      lastMeta?.startDirection === -1
        ? ' • Sens anti-horaire ↺'
        : lastMeta?.startDirection === 1
          ? ' • Sens horaire ↻'
          : '';
    appEl.innerHTML = `
      <section id="controller-root" class="controller-screen">
        <header class="hud-banner">
          <div class="hud-identity">
            <div class="hud-mini-avatar">${renderCartoonAvatarSvg(avatar, 42)}</div>
            <div>
              <div class="hud-name">${sanitizePlayerName(playerName)}</div>
              <div class="hud-sub">Salle ${roomId}${
                transport.mode === 'local' ? ' • Local' : ''
              }</div>
            </div>
          </div>
          <div id="hud-hearts" class="hud-hearts">${renderHeartsHtml(currentLives)}</div>
        </header>

        ${
          isCountdown
            ? `<div id="countdown-banner" class="countdown-pill">⏳ Départ imminent${dirHint}</div>`
            : ''
        }

        <div class="pad-zone">
          <button id="jump-pad" class="action-pad jump-pad" type="button">
            <span class="pad-icon">⬆️</span>
            <span class="pad-title">SAUTER</span>
            <span id="jump-hint" class="pad-hint">Appui simple • 0,7 s fixe</span>
            <div id="jump-progress" class="pad-progress"></div>
          </button>

          <button id="duck-pad" class="action-pad duck-pad" type="button">
            <span class="pad-icon">⬇️</span>
            <span class="pad-title">SE BAISSER</span>
            <span id="duck-hint" class="pad-hint">Maintenir ou 0,8 s min</span>
            <div id="duck-progress" class="pad-progress"></div>
          </button>
        </div>
      </section>
    `;

    const jumpPad = document.getElementById('jump-pad') as HTMLButtonElement;
    const duckPad = document.getElementById('duck-pad') as HTMLButtonElement;

    jumpPad.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      tryLockPortrait();
      if (stateMachine.triggerJump()) {
        navigator.vibrate?.(25);
      }
    });

    duckPad.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      tryLockPortrait();
      duckPad.setPointerCapture?.(ev.pointerId);
      stateMachine.startDuck();
      navigator.vibrate?.(20);
    });

    const releaseDuck = (ev: PointerEvent) => {
      ev.preventDefault();
      stateMachine.endDuck();
    };
    duckPad.addEventListener('pointerup', releaseDuck);
    duckPad.addEventListener('pointercancel', releaseDuck);

    updateControllerVisuals();
  };

  function updateControllerVisuals(): void {
    const jumpPad = document.getElementById('jump-pad');
    const duckPad = document.getElementById('duck-pad');
    const jumpHint = document.getElementById('jump-hint');
    const duckHint = document.getElementById('duck-hint');
    const jumpProgress = document.getElementById('jump-progress');
    if (!jumpPad || !duckPad) return;

    const action = stateMachine.getAction();
    const locked = stateMachine.isJumpLocked();
    jumpPad.classList.toggle('is-active', action === 'jump');
    jumpPad.classList.toggle('is-cooldown', locked && action !== 'jump');
    duckPad.classList.toggle('is-active', action === 'duck');

    if (jumpHint) {
      jumpHint.textContent =
        action === 'jump'
          ? 'EN L’AIR !'
          : locked
            ? 'Recharge rapide...'
            : 'Appui simple • 0,7 s fixe';
    }
    if (duckHint) {
      duckHint.textContent =
        action === 'duck' ? 'BAISSÉ !' : 'Maintenir ou 0,8 s min';
    }

    cancelAnimationFrame(progressRaf);
    if (locked && jumpProgress) {
      const total = JUMP_DURATION_MS + JUMP_COOLDOWN_MS;
      const tick = () => {
        const rem = stateMachine.getJumpLockRemainingMs();
        const pct = Math.max(0, Math.min(100, (rem / total) * 100));
        jumpProgress.style.width = `${pct}%`;
        if (rem > 0) {
          progressRaf = requestAnimationFrame(tick);
        } else {
          jumpProgress.style.width = '0%';
          jumpPad.classList.remove('is-cooldown');
          if (jumpHint) jumpHint.textContent = 'Appui simple • 0,7 s fixe';
        }
      };
      progressRaf = requestAnimationFrame(tick);
    } else if (jumpProgress) {
      jumpProgress.style.width = '0%';
    }
  }

  const renderEliminated = (): void => {
    lastScreenKind = 'eliminated';
    stateMachine.reset();
    appEl.innerHTML = `
      <section class="controller-screen">
        <header class="hud-banner">
          <div class="hud-identity">
            <div class="hud-mini-avatar">${renderCartoonAvatarSvg(avatar, 42)}</div>
            <div>
              <div class="hud-name">${sanitizePlayerName(playerName)}</div>
              <div class="hud-sub">Hors piste • Spectateur</div>
            </div>
          </div>
          <div class="hud-hearts">${renderHeartsHtml(0)}</div>
        </header>
        <div class="status-panel">
          <div class="big-emoji">⛄</div>
          <h2>Éliminé !</h2>
          <p class="brand-sub">Ton avatar encourage les survivants depuis le bord de la patinoire !</p>
          <div class="cheer-row">
            <button class="cheer-btn" type="button">👏</button>
            <button class="cheer-btn" type="button">🎄</button>
            <button class="cheer-btn" type="button">🔔</button>
          </div>
        </div>
      </section>
    `;
    appEl.querySelectorAll('.cheer-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigator.vibrate?.(15);
        btn.animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }],
          { duration: 280 }
        );
      });
    });
  };

  const renderFinished = (meta: RoomMeta): void => {
    lastScreenKind = 'finished';
    stateMachine.reset();
    const isWinner = meta.winnerId === playerId;
    appEl.innerHTML = `
      <section class="controller-screen">
        <header class="hud-banner">
          <div class="hud-identity">
            <div class="hud-mini-avatar">${renderCartoonAvatarSvg(avatar, 42)}</div>
            <div>
              <div class="hud-name">${sanitizePlayerName(playerName)}</div>
              <div class="hud-sub">Manche #${meta.round || 1} terminée</div>
            </div>
          </div>
          <div class="hud-hearts">${renderHeartsHtml(currentLives)}</div>
        </header>
        <div class="status-panel">
          <div class="big-emoji">${isWinner ? '🏆' : '🎉'}</div>
          <h2>${
            isWinner
              ? 'Victoire ! Tu es le dernier survivant !'
              : meta.winnerName
                ? `${meta.winnerName} remporte la manche !`
                : 'Manche terminée !'
          }</h2>
          <p class="brand-sub">L'écran principal peut lancer une nouvelle manche avec les mêmes joueurs à tout moment.</p>
        </div>
      </section>
    `;
  };

  const evaluateScreen = (): void => {
    const status = lastMeta?.status ?? 'lobby';
    if (status === 'lobby') {
      if (lastScreenKind !== 'creator') {
        stateMachine.reset();
        renderCreator();
      }
      return;
    }

    if (status === 'finished' && lastMeta) {
      if (lastScreenKind !== 'finished') {
        renderFinished(lastMeta);
      }
      return;
    }

    if (currentLives <= 0) {
      if (lastScreenKind !== 'eliminated') {
        renderEliminated();
      }
      return;
    }

    if (lastScreenKind !== 'controller') {
      renderController();
    } else {
      const countdownEl = document.getElementById('countdown-banner');
      if (status === 'playing' && countdownEl) {
        countdownEl.remove();
      }
    }
  };

  transport.subscribeMeta(roomId, (meta) => {
    lastMeta = meta;
    evaluateScreen();
  });

  transport.subscribeSinglePlayer(roomId, playerId, (player) => {
    if (!player) return;
    if (player.lives < currentLives) {
      navigator.vibrate?.([120, 50, 180]);
      const root = document.getElementById('controller-root');
      if (root) {
        root.classList.remove('hit-flash');
        void root.offsetWidth;
        root.classList.add('hit-flash');
      }
    }
    currentLives = player.lives;
    isReady = player.ready;
    const readyBtn = document.getElementById('ready-btn');
    const readyStatus = document.getElementById('ready-status');
    if (readyBtn && readyStatus) {
      readyBtn.classList.toggle('is-ready', isReady);
      readyBtn.textContent = isReady ? '✅ PRÊT ! (Annuler)' : 'JE SUIS PRÊT !';
      readyStatus.textContent = isReady
        ? 'Super ! En attente du départ automatique...'
        : 'Personnalise ton avatar puis appuie sur JE SUIS PRÊT !';
    }
    const heartsEl = document.getElementById('hud-hearts');
    if (heartsEl) {
      heartsEl.innerHTML = renderHeartsHtml(currentLives);
    }
    evaluateScreen();
  });

  renderCreator();
}

const params = new URLSearchParams(window.location.search);
const roomParam = sanitizeRoomCode(params.get('room'));
if (roomParam.length >= 3) {
  bootRoomSession(roomParam);
} else {
  renderRoomGate('');
}
