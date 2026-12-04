import {
  DUCK_MIN_DURATION_MS,
  JUMP_COOLDOWN_MS,
  JUMP_DURATION_MS,
  type PlayerAction,
} from '../shared/types';

export interface TimerAdapter {
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeout: (id: ReturnType<typeof setTimeout>) => void;
}

const defaultTimers: TimerAdapter = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (id) => globalThis.clearTimeout(id),
};

export interface ControllerStateSnapshot {
  action: PlayerAction;
  jumpLocked: boolean;
  duckHeld: boolean;
}

export class ControllerInputStateMachine {
  private currentAction: PlayerAction = 'idle';
  private jumpActiveUntil = 0;
  private jumpCooldownUntil = 0;
  private duckStartedAt = 0;
  private duckHeld = false;
  private queuedDuckAfterJump = false;

  private jumpTimer: ReturnType<typeof setTimeout> | null = null;
  private cooldownTimer: ReturnType<typeof setTimeout> | null = null;
  private duckReleaseTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly timers: TimerAdapter;
  private readonly onActionChange: (action: PlayerAction) => void;
  private readonly onStateChange?: (snapshot: ControllerStateSnapshot) => void;

  constructor(
    onActionChange: (action: PlayerAction) => void,
    onStateChange?: (snapshot: ControllerStateSnapshot) => void,
    timers: TimerAdapter = defaultTimers
  ) {
    this.onActionChange = onActionChange;
    this.onStateChange = onStateChange;
    this.timers = timers;
  }

  public getAction(): PlayerAction {
    return this.currentAction;
  }

  public isJumpLocked(now = this.timers.now()): boolean {
    return now < this.jumpCooldownUntil;
  }

  public getJumpLockRemainingMs(now = this.timers.now()): number {
    return Math.max(0, this.jumpCooldownUntil - now);
  }

  public triggerJump(): boolean {
    const now = this.timers.now();
    if (now < this.jumpCooldownUntil) {
      return false;
    }

    this.clearJumpTimers();
    this.clearDuckReleaseTimer();
    this.queuedDuckAfterJump = false;

    this.jumpActiveUntil = now + JUMP_DURATION_MS;
    this.jumpCooldownUntil = now + JUMP_DURATION_MS + JUMP_COOLDOWN_MS;
    this.setAction('jump');

    this.jumpTimer = this.timers.setTimeout(() => {
      this.jumpTimer = null;
      const t = this.timers.now();
      if (this.duckHeld || this.queuedDuckAfterJump) {
        this.queuedDuckAfterJump = false;
        this.duckStartedAt = t;
        this.setAction('duck');
        if (!this.duckHeld) {
          this.scheduleDuckRelease(DUCK_MIN_DURATION_MS);
        }
      } else {
        this.setAction('idle');
      }
    }, JUMP_DURATION_MS);

    this.cooldownTimer = this.timers.setTimeout(() => {
      this.cooldownTimer = null;
      this.emitState();
    }, JUMP_DURATION_MS + JUMP_COOLDOWN_MS);

    return true;
  }

  public startDuck(): void {
    const now = this.timers.now();
    this.duckHeld = true;
    this.clearDuckReleaseTimer();

    if (now < this.jumpActiveUntil) {
      // Le joueur a appuyé sur SE BAISSER en plein saut : on enclenche dès l'atterrissage.
      this.queuedDuckAfterJump = true;
      this.emitState();
      return;
    }

    if (this.currentAction !== 'duck') {
      this.duckStartedAt = now;
      this.setAction('duck');
    } else {
      this.emitState();
    }
  }

  public endDuck(): void {
    const now = this.timers.now();
    this.duckHeld = false;

    if (now < this.jumpActiveUntil) {
      this.emitState();
      return;
    }

    if (this.currentAction !== 'duck') {
      this.emitState();
      return;
    }

    const elapsed = now - this.duckStartedAt;
    const remaining = DUCK_MIN_DURATION_MS - elapsed;
    if (remaining <= 0) {
      this.setAction('idle');
    } else {
      this.scheduleDuckRelease(remaining);
      this.emitState();
    }
  }

  public reset(): void {
    this.clearJumpTimers();
    this.clearDuckReleaseTimer();
    this.jumpActiveUntil = 0;
    this.jumpCooldownUntil = 0;
    this.duckStartedAt = 0;
    this.duckHeld = false;
    this.queuedDuckAfterJump = false;
    this.setAction('idle');
  }

  private scheduleDuckRelease(delayMs: number): void {
    this.clearDuckReleaseTimer();
    this.duckReleaseTimer = this.timers.setTimeout(() => {
      this.duckReleaseTimer = null;
      if (!this.duckHeld && this.currentAction === 'duck') {
        this.setAction('idle');
      }
    }, delayMs);
  }

  private clearJumpTimers(): void {
    if (this.jumpTimer !== null) {
      this.timers.clearTimeout(this.jumpTimer);
      this.jumpTimer = null;
    }
    if (this.cooldownTimer !== null) {
      this.timers.clearTimeout(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }

  private clearDuckReleaseTimer(): void {
    if (this.duckReleaseTimer !== null) {
      this.timers.clearTimeout(this.duckReleaseTimer);
      this.duckReleaseTimer = null;
    }
  }

  private setAction(next: PlayerAction): void {
    const changed = this.currentAction !== next;
    this.currentAction = next;
    if (changed) {
      this.onActionChange(next);
    }
    this.emitState();
  }

  private emitState(): void {
    this.onStateChange?.({
      action: this.currentAction,
      jumpLocked: this.isJumpLocked(),
      duckHeld: this.duckHeld,
    });
  }
}
