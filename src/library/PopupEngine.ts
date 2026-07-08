import type { PopupConfig, ABTestConfig } from './types';
import { PopupTimer } from './PopupTimer';
import { PopupQueue } from './PopupQueue';
import { PopupRenderer } from './PopupRenderer';
import { ABTestEngine } from './ABTestEngine';
import { Analytics } from './Analytics';

export class PopupEngine {
  private timer: PopupTimer;
  private queue: PopupQueue;
  private renderer: PopupRenderer;
  private activeConfig: PopupConfig | null = null;
  private triggerCleanupFns: (() => void)[] = [];
  
  // Simulated user state for rules testing
  private userState = {
    loggedIn: false,
    role: 'guest'
  };

  constructor() {
    this.timer = new PopupTimer();
    this.renderer = new PopupRenderer();
    this.queue = new PopupQueue((active) => {
      const prevActive = this.activeConfig;
      this.activeConfig = active;
      
      if (active === null && prevActive !== null) {
        this.timer.destroy();
        this.renderer.destroy();
      }
    });
  }

  /**
   * Configure the simulated user state (useful for dashboard demo)
   */
  public setUserState(state: { loggedIn: boolean; role: string }) {
    this.userState = state;
  }

  /**
   * Register a new popup configuration with display rules & triggers
   */
  public registerPopup(config: PopupConfig) {
    // GDPR Consent check: block if consent decision is already saved
    if (config.type === 'cookie-consent') {
      const savedConsent = localStorage.getItem('ep-cookie-consent');
      if (savedConsent) {
        console.log(`[PopupEngine] Blocked cookie-consent popup ${config.id} as preference is already cached: ${savedConsent}`);
        return;
      }
    }
    // 1. Frequency check
    if (!this.checkFrequency(config)) {
      console.log(`[PopupEngine] Blocked popup ${config.id} due to frequency capping.`);
      return;
    }

    // 2. Targeting check
    if (!this.checkTargeting(config)) {
      console.log(`[PopupEngine] Blocked popup ${config.id} due to targeting rules.`);
      return;
    }

    // 3. Trigger delay wrapping
    const triggerFn = () => {
      this.queue.enqueue(config, () => {
        this.display(config);
      });
    };

    const autoShowDelay = (config.autoShowDelay ?? 0) * 1000;
    
    // Bind triggers
    const trigger = config.trigger || 'immediate';
    switch (trigger) {
      case 'immediate': {
        const timeoutId = setTimeout(triggerFn, autoShowDelay);
        this.triggerCleanupFns.push(() => clearTimeout(timeoutId));
        break;
      }
      
      case 'scroll': {
        const scrollPercent = typeof config.triggerValue === 'number' ? config.triggerValue : 30;
        const onScroll = () => {
          const scrollTop = window.scrollY || document.documentElement.scrollTop;
          const docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
          const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
          if (pct >= scrollPercent) {
            window.removeEventListener('scroll', onScroll);
            setTimeout(triggerFn, autoShowDelay);
          }
        };
        window.addEventListener('scroll', onScroll);
        this.triggerCleanupFns.push(() => window.removeEventListener('scroll', onScroll));
        break;
      }

      case 'inactivity': {
        const inactivitySeconds = typeof config.triggerValue === 'number' ? config.triggerValue : 5;
        let inactivityTimeout: number;

        const resetInactivityTimer = () => {
          clearTimeout(inactivityTimeout);
          inactivityTimeout = setTimeout(() => {
            // Remove listeners
            removeListeners();
            setTimeout(triggerFn, autoShowDelay);
          }, inactivitySeconds * 1000);
        };

        const removeListeners = () => {
          window.removeEventListener('mousemove', resetInactivityTimer);
          window.removeEventListener('keydown', resetInactivityTimer);
          window.removeEventListener('touchstart', resetInactivityTimer);
          clearTimeout(inactivityTimeout);
        };

        window.addEventListener('mousemove', resetInactivityTimer);
        window.addEventListener('keydown', resetInactivityTimer);
        window.addEventListener('touchstart', resetInactivityTimer);
        resetInactivityTimer();

        this.triggerCleanupFns.push(removeListeners);
        break;
      }

      case 'exit-intent': {
        const onExitIntent = (e: MouseEvent) => {
          // If mouse leaves the page boundaries at clientY <= 20 (meaning moving towards address bar)
          if (e.clientY <= 20) {
            document.removeEventListener('mouseleave', onExitIntent);
            setTimeout(triggerFn, autoShowDelay);
          }
        };
        document.addEventListener('mouseleave', onExitIntent);
        this.triggerCleanupFns.push(() => document.removeEventListener('mouseleave', onExitIntent));
        break;
      }

      case 'click': {
        const selector = typeof config.triggerValue === 'string' ? config.triggerValue : '.trigger-popup-btn';
        const onClick = (e: MouseEvent) => {
          const target = e.target as HTMLElement;
          if (target.closest(selector)) {
            // Click triggers bypass delay usually or respects it
            setTimeout(triggerFn, autoShowDelay);
          }
        };
        document.addEventListener('click', onClick);
        this.triggerCleanupFns.push(() => document.removeEventListener('click', onClick));
        break;
      }

      case 'scroll-up': {
        let lastScrollTop = window.scrollY || document.documentElement.scrollTop;
        let maxScrollTop = lastScrollTop;
        const minScrollDownThreshold = typeof config.triggerValue === 'number' ? config.triggerValue : 150;
        
        const onScrollUp = () => {
          const currentScrollTop = window.scrollY || document.documentElement.scrollTop;
          
          if (currentScrollTop > maxScrollTop) {
            maxScrollTop = currentScrollTop;
          }
          
          if (maxScrollTop >= minScrollDownThreshold && currentScrollTop < maxScrollTop - 30) {
            window.removeEventListener('scroll', onScrollUp);
            setTimeout(triggerFn, autoShowDelay);
          }
          
          lastScrollTop = currentScrollTop;
        };
        
        window.addEventListener('scroll', onScrollUp);
        this.triggerCleanupFns.push(() => window.removeEventListener('scroll', onScrollUp));
        break;
      }
    }
  }

  /**
   * Register a new A/B test experiment.
   */
  public registerABTest(config: ABTestConfig) {
    const selectedVariant = ABTestEngine.selectVariant(config);
    this.registerPopup(selectedVariant);
  }

  /**
   * Explicit API to show a popup immediately (bypassing normal rules).
   */
  public showPopup(config: PopupConfig) {
    this.queue.enqueue(config, () => {
      this.display(config);
    });
  }

  /**
   * Explicit API to hide the current popup.
   */
  public hidePopup() {
    if (this.activeConfig) {
      this.queue.setActive(null);
    }
  }

  /**
   * Queues a popup explicitly.
   */
  public queuePopup(config: PopupConfig) {
    this.queue.enqueue(config, () => {
      this.display(config);
    });
  }

  /**
   * Dynamically update active popup layout or config.
   */
  public updatePopup(config: PopupConfig) {
    if (this.activeConfig && this.activeConfig.id === config.id) {
      this.activeConfig = config;
      // Re-render
      this.display(config);
    }
  }

  /**
   * Destroy all triggers, clear the queue, hide any active popup.
   */
  public destroyPopup() {
    this.cleanupTriggers();
    this.queue.clear();
  }

  /**
   * Pause timers of active popup.
   */
  public pauseTimer() {
    this.timer.pause();
  }

  /**
   * Resume timers of active popup.
   */
  public resumeTimer() {
    this.timer.resume();
  }

  /**
   * Cleanup triggers and click event listeners
   */
  public cleanupTriggers() {
    this.triggerCleanupFns.forEach(cleanup => {
      try {
        cleanup();
      } catch (err) {
        console.error("Error cleaning up trigger:", err);
      }
    });
    this.triggerCleanupFns = [];
  }

  /**
   * Fetch active config
   */
  public getActiveConfig(): PopupConfig | null {
    return this.activeConfig;
  }

  /**
   * Fetch internal queue list
   */
  public getQueueConfigs(): PopupConfig[] {
    return this.queue.getQueue();
  }

  // --- INTERNAL ENGINE LOGIC ---

  private display(config: PopupConfig) {
    this.timer.destroy(); // Clear any existing timers

    // Record view in analytics
    Analytics.record(config.id, 'view', config.variantName);

    // Render popup DOM
    this.renderer.render(
      config,
      this.timer,
      // onClose
      () => {
        Analytics.record(config.id, 'close', config.variantName);
        this.recordFrequencyShown(config);
        this.queue.setActive(null);
      },
      // onCTA
      () => {
        Analytics.record(config.id, 'click_cta', config.variantName);
        // Direct CTA redirect if target is defined and no custom script prevents it
        if (config.cta?.url) {
          window.open(config.cta.url, '_blank');
        }
      },
      // onSecondary
      () => {
        Analytics.record(config.id, 'click_secondary', config.variantName);
        if (config.secondaryAction?.url) {
          window.open(config.secondaryAction.url, '_blank');
        }
      },
      // onConversion
      () => {
        Analytics.record(config.id, 'convert', config.variantName);
      }
    );

    // Setup autoClose timer
    if (config.autoCloseDelay && config.autoCloseDelay > 0) {
      this.timer.startAutoClose(config.autoCloseDelay, () => {
        // Trigger autoClose
        Analytics.record(config.id, 'close', config.variantName);
        this.recordFrequencyShown(config);
        this.queue.setActive(null);
      });
    }
  }

  private checkFrequency(config: PopupConfig): boolean {
    const freq = config.frequency || 'always';
    if (freq === 'always') return true;

    if (freq === 'once-session') {
      if (sessionStorage.getItem(`ep-session-shown-${config.id}`)) return false;
    } else if (freq === 'once-user') {
      if (localStorage.getItem(`ep-user-shown-${config.id}`)) return false;
    } else if (freq === 'every-x-days') {
      const lastShown = localStorage.getItem(`ep-last-shown-${config.id}`);
      if (lastShown) {
        const days = config.frequencyDays || 1;
        const ms = days * 24 * 60 * 60 * 1000;
        if (Date.now() - parseInt(lastShown, 10) < ms) {
          return false;
        }
      }
    }
    return true;
  }

  private recordFrequencyShown(config: PopupConfig) {
    const freq = config.frequency || 'always';
    if (freq === 'once-session') {
      sessionStorage.setItem(`ep-session-shown-${config.id}`, 'true');
    } else if (freq === 'once-user') {
      localStorage.setItem(`ep-user-shown-${config.id}`, 'true');
    } else if (freq === 'every-x-days') {
      localStorage.setItem(`ep-last-shown-${config.id}`, Date.now().toString());
    }
  }

  private checkTargeting(config: PopupConfig): boolean {
    if (!config.targeting) return true;
    const t = config.targeting;

    if (t.loggedInOnly && !this.userState.loggedIn) return false;
    if (t.guestOnly && this.userState.loggedIn) return false;
    
    if (t.roles && t.roles.length > 0) {
      if (!this.userState.role || !t.roles.includes(this.userState.role)) return false;
    }

    if (t.pagePath) {
      const path = typeof window !== 'undefined' ? window.location.pathname : '';
      if (t.pagePath instanceof RegExp) {
        if (!t.pagePath.test(path)) return false;
      } else {
        if (path !== t.pagePath) return false;
      }
    }

    // Device targeting checks
    if (t.device && t.device !== 'all') {
      const isMobile = (typeof window !== 'undefined' && window.innerWidth <= 768) || 
        (typeof navigator !== 'undefined' && /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent));
      
      if (t.device === 'mobile' && !isMobile) return false;
      if (t.device === 'desktop' && isMobile) return false;
    }

    // Referrer targeting checks
    if (t.referrer) {
      const ref = typeof document !== 'undefined' ? document.referrer : '';
      try {
        if (t.referrer.startsWith('/') && t.referrer.endsWith('/')) {
          const regex = new RegExp(t.referrer.slice(1, -1), 'i');
          if (!regex.test(ref)) return false;
        } else {
          if (!ref.toLowerCase().includes(t.referrer.toLowerCase())) return false;
        }
      } catch {
        if (!ref.toLowerCase().includes(t.referrer.toLowerCase())) return false;
      }
    }

    // UTM query parameter checks
    if (t.utm && Object.keys(t.utm).length > 0) {
      const searchParams = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
      for (const [key, expectedVal] of Object.entries(t.utm)) {
        const actualVal = searchParams.get(key) || '';
        if (expectedVal.startsWith('/') && expectedVal.endsWith('/')) {
          try {
            const regex = new RegExp(expectedVal.slice(1, -1), 'i');
            if (!regex.test(actualVal)) return false;
          } catch {
            if (actualVal.toLowerCase() !== expectedVal.toLowerCase()) return false;
          }
        } else {
          if (actualVal.toLowerCase() !== expectedVal.toLowerCase()) return false;
        }
      }
    }

    if (t.customCheck) {
      if (!t.customCheck()) return false;
    }

    return true;
  }
}
