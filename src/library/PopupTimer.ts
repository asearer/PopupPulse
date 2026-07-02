export class PopupTimer {
  private autoCloseRemaining: number = 0;
  private autoCloseCallback?: () => void;
  private autoCloseLastTime: number = 0;

  private countdownRemaining: number = 0;
  private countdownCallback?: (remainingSeconds: number) => void;
  private countdownCompleteCallback?: () => void;
  private countdownLastTime: number = 0;

  private closeDelayRemaining: number = 0;
  private closeDelayCallback?: () => void;
  private closeDelayLastTime: number = 0;

  private isPaused: boolean = false;
  private rafId?: number;

  constructor() {
    this.tick = this.tick.bind(this);
  }

  /**
   * Start a countdown timer. Runs tick callback every second, and complete callback at 0.
   */
  public startCountdown(
    seconds: number,
    onTick: (remainingSeconds: number) => void,
    onComplete: () => void
  ) {
    this.countdownRemaining = seconds * 1000;
    this.countdownCallback = onTick;
    this.countdownCompleteCallback = onComplete;
    this.countdownLastTime = performance.now();
    onTick(seconds);
    this.ensureLoopRunning();
  }

  /**
   * Start auto-close timer.
   */
  public startAutoClose(seconds: number, onComplete: () => void) {
    this.autoCloseRemaining = seconds * 1000;
    this.autoCloseCallback = onComplete;
    this.autoCloseLastTime = performance.now();
    this.ensureLoopRunning();
  }

  /**
   * Start timer for showing close button.
   */
  public startCloseDelay(seconds: number, onComplete: () => void) {
    this.closeDelayRemaining = seconds * 1000;
    this.closeDelayCallback = onComplete;
    this.closeDelayLastTime = performance.now();
    this.ensureLoopRunning();
  }

  /**
   * Pause all timers (e.g. when popup hovered)
   */
  public pause() {
    if (this.isPaused) return;
    this.isPaused = true;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = undefined;
    }
  }

  /**
   * Resume all timers (e.g. when mouse leaves popup)
   */
  public resume() {
    if (!this.isPaused) return;
    this.isPaused = false;
    
    // Update baseline times to current timestamp so we don't count paused time
    const now = performance.now();
    if (this.countdownRemaining > 0) this.countdownLastTime = now;
    if (this.autoCloseRemaining > 0) this.autoCloseLastTime = now;
    if (this.closeDelayRemaining > 0) this.closeDelayLastTime = now;
    
    this.ensureLoopRunning();
  }

  /**
   * Stop and reset all timers
   */
  public destroy() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = undefined;
    }
    this.autoCloseRemaining = 0;
    this.autoCloseCallback = undefined;
    this.countdownRemaining = 0;
    this.countdownCallback = undefined;
    this.countdownCompleteCallback = undefined;
    this.closeDelayRemaining = 0;
    this.closeDelayCallback = undefined;
    this.isPaused = false;
  }

  private ensureLoopRunning() {
    if (!this.isPaused && !this.rafId && (this.autoCloseRemaining > 0 || this.countdownRemaining > 0 || this.closeDelayRemaining > 0)) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private tick(timestamp: number) {
    this.rafId = undefined;
    if (this.isPaused) return;

    let hasActiveTimers = false;

    // 1. Auto Close Timer
    if (this.autoCloseRemaining > 0 && this.autoCloseCallback) {
      const elapsed = timestamp - this.autoCloseLastTime;
      this.autoCloseRemaining -= elapsed;
      this.autoCloseLastTime = timestamp;

      if (this.autoCloseRemaining <= 0) {
        const callback = this.autoCloseCallback;
        this.autoCloseRemaining = 0;
        this.autoCloseCallback = undefined;
        callback();
      } else {
        hasActiveTimers = true;
      }
    }

    // 2. Close Button Delay Timer
    if (this.closeDelayRemaining > 0 && this.closeDelayCallback) {
      const elapsed = timestamp - this.closeDelayLastTime;
      this.closeDelayRemaining -= elapsed;
      this.closeDelayLastTime = timestamp;

      if (this.closeDelayRemaining <= 0) {
        const callback = this.closeDelayCallback;
        this.closeDelayRemaining = 0;
        this.closeDelayCallback = undefined;
        callback();
      } else {
        hasActiveTimers = true;
      }
    }

    // 3. Countdown Timer
    if (this.countdownRemaining > 0 && this.countdownCallback) {
      const elapsed = timestamp - this.countdownLastTime;
      
      const beforeSec = Math.ceil(this.countdownRemaining / 1000);
      this.countdownRemaining -= elapsed;
      this.countdownLastTime = timestamp;
      const afterSec = Math.max(0, Math.ceil(this.countdownRemaining / 1000));

      if (beforeSec !== afterSec && this.countdownCallback) {
        this.countdownCallback(afterSec);
      }

      if (this.countdownRemaining <= 0) {
        const completeCallback = this.countdownCompleteCallback;
        this.countdownRemaining = 0;
        this.countdownCallback = undefined;
        this.countdownCompleteCallback = undefined;
        if (completeCallback) completeCallback();
      } else {
        hasActiveTimers = true;
      }
    }

    if (hasActiveTimers) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  public getAutoCloseRemainingFraction(): number {
    // If autoClose is not running, return 0
    return Math.max(0, this.autoCloseRemaining);
  }
}
