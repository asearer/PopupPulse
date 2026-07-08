import type { PopupConfig } from './types';
import { PopupTimer } from './PopupTimer';

export class PopupRenderer {
  private activeElementBeforeOpen: HTMLElement | null = null;
  private containerEl?: HTMLDivElement;
  private overlayEl?: HTMLDivElement;
  private wrapperEl?: HTMLDivElement;
  private escListener?: (e: KeyboardEvent) => void;
  private clickOutsideListener?: (e: MouseEvent) => void;
  private focusTrapListener?: (e: KeyboardEvent) => void;

  constructor() {
    this.injectLibraryStyles();
  }

  /**
   * Inject default themes.css into document head if not already present
   */
  private injectLibraryStyles() {
    if (document.getElementById('ep-core-styles')) return;

    // We can fetch themes.css or use Vite compile. But to make it self-contained
    // and easily running, we will import it in main.ts or inject it.
    // In our Vite setup, we'll let Vite bundle themes.css, but just in case,
    // we check if it is imported. In main.ts we will do: import './library/themes.css'
  }

  /**
   * Render a popup configuration to the DOM.
   */
  public render(
    config: PopupConfig,
    timer: PopupTimer,
    onClose: () => void,
    onCTA: () => void,
    onSecondary: () => void,
    onConversion: (data?: any) => void
  ): HTMLDivElement {
    this.destroy(); // Clear any existing popup

    this.activeElementBeforeOpen = document.activeElement as HTMLElement;

    // Create wrapper & container
    const wrapper = document.createElement('div');
    wrapper.className = `ep-popup-root ep-wrapper ep-position-${config.position || 'center'}`;
    this.wrapperEl = wrapper;

    const container = document.createElement('div');
    container.className = `ep-container ep-layout-${config.type} ep-theme-${config.theme || 'modern'}`;
    container.setAttribute('role', 'dialog');
    container.setAttribute('aria-modal', 'true');
    container.setAttribute('tabindex', '-1');
    if (config.title) {
      container.setAttribute('aria-labelledby', `ep-title-${config.id}`);
    }
    if (config.subtitle) {
      container.setAttribute('aria-describedby', `ep-subtitle-${config.id}`);
    }
    this.containerEl = container;

    // Apply custom colors if specified
    if (config.colors) {
      const c = config.colors;
      if (c.primary) container.style.setProperty('--ep-primary', c.primary);
      if (c.secondary) container.style.setProperty('--ep-secondary', c.secondary);
      if (c.text) container.style.setProperty('--ep-text', c.text);
      if (c.background) container.style.setProperty('--ep-bg', c.background);
      if (c.accent) container.style.setProperty('--ep-accent', c.accent);
      if (c.overlay) {
        // Set overlay bg color
        wrapper.style.setProperty('--ep-overlay-bg', c.overlay);
      }
    }

    if (config.width) {
      container.style.setProperty('--ep-width', config.width);
    }
    if (config.height) {
      container.style.height = config.height;
    }

    // Overlay
    if (config.overlay) {
      const overlay = document.createElement('div');
      overlay.className = 'ep-overlay';
      if (config.colors?.overlay) {
        overlay.style.backgroundColor = config.colors.overlay;
      }
      document.body.appendChild(overlay);
      this.overlayEl = overlay;
      
      // Trigger transition
      requestAnimationFrame(() => {
        overlay.classList.add('ep-visible');
      });

      // Click outside to close
      if (config.dismissBehavior === 'click-outside' || config.dismissBehavior === 'all' || !config.dismissBehavior) {
        this.clickOutsideListener = (e: MouseEvent) => {
          if (e.target === overlay) {
            onClose();
          }
        };
        overlay.addEventListener('click', this.clickOutsideListener);
      }
    }

    // Build the inner HTML based on template
    this.buildHTML(container, config, timer, onClose, onCTA, onSecondary, onConversion);

    // Append to body
    wrapper.appendChild(container);
    document.body.appendChild(wrapper);

    // Close button fade-in delay handling
    const closeBtn = container.querySelector('.ep-close-btn') as HTMLButtonElement;
    if (closeBtn) {
      const delay = config.closeButtonDelay ?? 0;
      if (delay > 0) {
        closeBtn.style.opacity = '0';
        closeBtn.style.pointerEvents = 'none';
        timer.startCloseDelay(delay, () => {
          closeBtn.style.transition = 'opacity 0.5s ease';
          closeBtn.style.opacity = '1';
          closeBtn.style.pointerEvents = 'auto';
        });
      } else {
        closeBtn.style.opacity = '1';
        closeBtn.style.pointerEvents = 'auto';
      }

      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onClose();
      });
    }

    // Setup animation entry classes
    const anim = config.animation || 'fade';
    let entryClass = `ep-anim-${anim}-in`;
    // Specialized animation names
    if (anim === 'slide-up' || anim === 'slide-down' || anim === 'blur-in' || anim === 'fade-zoom') {
      entryClass = `ep-anim-${anim}-in`;
    } else if (anim === 'slide') {
      // Intelligently slide based on position
      entryClass = 'ep-anim-slide-in';
    }
    container.classList.add(entryClass);

    // Lock background scroll if modal/fullscreen
    if (config.type === 'modal' || config.type === 'fullscreen') {
      document.body.classList.add('ep-scroll-locked');
    }

    // Setup Keyboard Listeners (ESC)
    if (config.dismissBehavior === 'esc' || config.dismissBehavior === 'all' || !config.dismissBehavior) {
      this.escListener = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onClose();
        }
      };
      document.addEventListener('keydown', this.escListener);
    }

    // Hover listeners to pause/resume timer
    container.addEventListener('mouseenter', () => {
      timer.pause();
      // Visual feedback: pause progress bar animation
      const prog = container.querySelector('.ep-progress-bar') as HTMLElement;
      if (prog) {
        prog.style.animationPlayState = 'paused';
      }
    });

    container.addEventListener('mouseleave', () => {
      timer.resume();
      const prog = container.querySelector('.ep-progress-bar') as HTMLElement;
      if (prog) {
        prog.style.animationPlayState = 'running';
      }
    });

    // Auto-close progress bar animation setup
    if (config.autoCloseDelay && config.autoCloseDelay > 0) {
      const progressBar = container.querySelector('.ep-progress-bar') as HTMLElement;
      if (progressBar) {
        const duration = config.autoCloseDelay * 1000;
        
        const updateProgressBar = () => {
          if (!this.containerEl) return;
          const remaining = timer.getAutoCloseRemainingFraction();
          const percent = (remaining / duration) * 100;
          progressBar.style.transform = `scaleX(${percent / 100})`;
          if (remaining > 0) {
            requestAnimationFrame(updateProgressBar);
          }
        };
        requestAnimationFrame(updateProgressBar);
      }
    }

    // Focus Trapping & Initial Focus
    this.setupFocusTrap(container);
    container.focus();

    return container;
  }

  /**
   * Destroys active popup DOM, cleans up listeners, and restores focus.
   */
  public destroy() {
    // 1. Remove keyboard scroll lock
    document.body.classList.remove('ep-scroll-locked');

    // 2. Remove ESC listener
    if (this.escListener) {
      document.removeEventListener('keydown', this.escListener);
      this.escListener = undefined;
    }

    // 3. Remove focus trap listener
    if (this.focusTrapListener && this.containerEl) {
      this.containerEl.removeEventListener('keydown', this.focusTrapListener);
      this.focusTrapListener = undefined;
    }

    // 4. Remove click outside listener
    if (this.clickOutsideListener && this.overlayEl) {
      this.overlayEl.removeEventListener('click', this.clickOutsideListener);
      this.clickOutsideListener = undefined;
    }

    // 5. Remove elements with nice animation exit
    const container = this.containerEl;
    const overlay = this.overlayEl;
    const wrapper = this.wrapperEl;

    if (container && wrapper) {
      // Find matching exit animation
      // Since transitions on remove are tricky with immediate remove, we can transition first
      container.style.pointerEvents = 'none';
      if (overlay) {
        overlay.classList.remove('ep-visible');
        overlay.style.opacity = '0';
      }

      // Add exit class
      container.style.opacity = '0';
      container.style.transform = 'scale(0.95)';
      container.style.transition = 'all 0.2s ease-out';
      
      setTimeout(() => {
        try {
          if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
          if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
        } catch (e) {
          // ignore if already removed
        }
      }, 200);
    }

    this.containerEl = undefined;
    this.overlayEl = undefined;
    this.wrapperEl = undefined;

    // 6. Restore focus
    if (this.activeElementBeforeOpen) {
      try {
        this.activeElementBeforeOpen.focus();
      } catch {
        // ignore
      }
      this.activeElementBeforeOpen = null;
    }
  }

  private setupFocusTrap(container: HTMLElement) {
    const focusableSelectors = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    
    this.focusTrapListener = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      const focusables = container.querySelectorAll(focusableSelectors);
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }

      const firstEl = focusables[0] as HTMLElement;
      const lastEl = focusables[focusables.length - 1] as HTMLElement;

      if (e.shiftKey) {
        // Shift + Tab: loop back to last element
        if (document.activeElement === firstEl || document.activeElement === container) {
          lastEl.focus();
          e.preventDefault();
        }
      } else {
        // Tab: loop to first element
        if (document.activeElement === lastEl) {
          firstEl.focus();
          e.preventDefault();
        }
      }
    };

    container.addEventListener('keydown', this.focusTrapListener);
  }

  private buildHTML(
    container: HTMLDivElement,
    config: PopupConfig,
    timer: PopupTimer,
    onClose: () => void,
    onCTA: () => void,
    onSecondary: () => void,
    onConversion: (data?: any) => void
  ) {
    // 1. Close button (if supported, not none)
    let closeButtonHTML = '';
    if (config.dismissBehavior !== 'none') {
      closeButtonHTML = `
        <button class="ep-close-btn" aria-label="Close promotion" title="Dismiss">
          &times;
        </button>
      `;
    }

    // 2. Auto-close progress bar
    let progressBarHTML = '';
    if (config.autoCloseDelay && config.autoCloseDelay > 0) {
      progressBarHTML = `
        <div class="ep-progress-bar-container">
          <div class="ep-progress-bar"></div>
        </div>
      `;
    }

    // Let's customize inner content based on layouts/templates
    let innerContent = '';

    // Badges, stars ratings, testimonials, etc.
    const badgeHTML = config.badge ? `<div class="ep-badge">${config.badge}</div>` : '';
    const iconHTML = config.icon ? `<div class="ep-icon">${config.icon}</div>` : '';
    const imageHTML = config.image ? `<img class="ep-image" src="${config.image}" alt="${config.title || 'Promotion Image'}">` : '';
    
    // Ratings
    let ratingsHTML = '';
    if (config.ratings) {
      const val = Math.round(config.ratings.value);
      let stars = '';
      for (let i = 0; i < 5; i++) {
        stars += i < val ? '★' : '☆';
      }
      ratingsHTML = `
        <div class="ep-ratings" title="${config.ratings.value} out of 5 stars">
          <span class="ep-stars">${stars}</span>
          <span style="font-size: 12px; color: var(--ep-text-muted);">(${config.ratings.count})</span>
        </div>
      `;
    }

    // Testimonial box
    let testimonialHTML = '';
    if (config.testimonial) {
      const tm = config.testimonial;
      const tAvatar = tm.avatarUrl ? `<img src="${tm.avatarUrl}" style="width: 24px; height: 24px; border-radius: 50%; object-fit: cover; margin-right: 8px;">` : '';
      testimonialHTML = `
        <div class="ep-testimonial-box">
          <p class="ep-testimonial-quote">"${tm.quote}"</p>
          <div style="display: flex; align-items: center;">
            ${tAvatar}
            <span class="ep-testimonial-author">${tm.author} — ${tm.role}</span>
          </div>
        </div>
      `;
    }

    // Countdown markup
    let countdownHTML = '';
    if (config.countdown && config.countdown.duration > 0) {
      countdownHTML = `
        <div class="ep-countdown-timer">
          <span style="font-size: 12px; color: var(--ep-text-muted); font-weight: 500;">
            ${config.countdown.label || 'Offer ends in:'}
          </span>
          <div class="ep-countdown-box ep-countdown-min">00</div>
          <span>:</span>
          <div class="ep-countdown-box ep-countdown-sec">00</div>
        </div>
      `;
    }

    // Standard Buttons Action
    let actionsHTML = '';
    if (config.cta) {
      const pulseClass = config.type === 'coupon' || config.type === 'urgency' ? 'ep-cta-pulse' : '';
      actionsHTML += `
        <button class="ep-btn ep-btn-primary ${pulseClass} ep-cta-btn">
          ${config.cta.text}
        </button>
      `;
    }
    if (config.secondaryAction) {
      actionsHTML += `
        <button class="ep-btn ep-btn-secondary ep-secondary-btn">
          ${config.secondaryAction.text}
        </button>
      `;
    }

    // Trust / Guarantee badge
    let trustHTML = '';
    if (config.type === 'coupon' || config.type === 'urgency' || config.type === 'modal') {
      trustHTML = `
        <div class="ep-trust-guarantee">
          <span class="ep-trust-icon">✓</span> 100% Satisfaction Guaranteed
          <span style="margin: 0 4px;">•</span>
          <span class="ep-trust-icon">🔒</span> Secure Checkout
        </div>
      `;
    }

    // Scarcity Stock Indicator
    let stockHTML = '';
    if (config.stockLimit && config.stockCount !== undefined) {
      const pct = Math.max(0, Math.min(100, (config.stockCount / config.stockLimit) * 100));
      stockHTML = `
        <div class="ep-urgency-stock">
          <span>🔥 Limited Stock: Only ${config.stockCount} left!</span>
          <span>${Math.round(pct)}% remaining</span>
        </div>
        <div class="ep-urgency-stock-bar">
          <div class="ep-urgency-stock-progress" style="width: ${pct}%"></div>
        </div>
      `;
    }

    // Now template-specific structural builds
    switch (config.type) {
      case 'bar':
        innerContent = `
          <div class="ep-bar-content">
            ${badgeHTML}
            ${iconHTML}
            <div style="display: flex; flex-direction: column;">
              <h4 class="ep-title" id="ep-title-${config.id}">${config.title || ''}</h4>
              ${config.subtitle ? `<p class="ep-subtitle" id="ep-subtitle-${config.id}">${config.subtitle}</p>` : ''}
            </div>
            ${countdownHTML}
          </div>
          <div style="display: flex; gap: 8px; align-items: center;">
            ${config.cta ? `<button class="ep-btn ep-btn-primary ep-cta-btn">${config.cta.text}</button>` : ''}
          </div>
        `;
        break;

      case 'coupon':
        const couponCode = config.coupon?.code || 'WELCOME10';
        innerContent = `
          ${badgeHTML}
          <h3 class="ep-title" id="ep-title-${config.id}">${config.title || 'Claim Your Coupon'}</h3>
          <p class="ep-subtitle" id="ep-subtitle-${config.id}">${config.subtitle || 'Use this code at checkout for an extra discount!'}</p>
          
          <div class="ep-coupon-code-container">
            <span class="ep-coupon-code">${couponCode}</span>
            <button class="ep-coupon-copy-btn">Copy Code</button>
          </div>
          
          ${countdownHTML}
          ${actionsHTML}
          ${trustHTML}
        `;
        break;

      case 'newsletter':
        const newsletter = config.newsletter || {};
        innerContent = `
          ${imageHTML}
          ${badgeHTML}
          <h3 class="ep-title" id="ep-title-${config.id}">${config.title || 'Subscribe to our Newsletter'}</h3>
          <p class="ep-subtitle" id="ep-subtitle-${config.id}">${config.subtitle || 'Get weekly updates, premium tips, and exclusive deals.'}</p>
          ${testimonialHTML}
          
          <form class="ep-newsletter-form">
            <input type="email" required class="ep-newsletter-input" placeholder="${newsletter.placeholder || 'Enter your email address'}">
            <button type="submit" class="ep-btn ep-btn-primary ep-newsletter-submit-btn">
              ${newsletter.buttonText || 'Subscribe Now'}
            </button>
          </form>
          <p class="ep-newsletter-privacy">🔒 We value your privacy. Unsubscribe at any time.</p>
        `;
        break;

      case 'social-proof':
        const proof = config.socialProof || { user: 'Someone', location: 'USA', action: 'purchased our product', timeAgo: '2 minutes ago' };
        const avatar = proof.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&h=100&q=80';
        innerContent = `
          <img class="ep-social-avatar" src="${avatar}" alt="${proof.user}">
          <div class="ep-social-content">
            <div class="ep-social-desc">
              <span class="ep-social-user">${proof.user}</span> from ${proof.location} ${proof.action}
            </div>
            <div class="ep-social-time">${proof.timeAgo}</div>
          </div>
        `;
        break;

      case 'urgency':
        innerContent = `
          ${badgeHTML}
          <h3 class="ep-title" id="ep-title-${config.id}">${config.title || 'Flash Sale! Act Fast'}</h3>
          <p class="ep-subtitle" id="ep-subtitle-${config.id}">${config.subtitle || 'Prices go up soon. Don\'t miss out on this deal.'}</p>
          ${stockHTML}
          ${countdownHTML}
          ${actionsHTML}
          ${trustHTML}
        `;
        break;

      case 'cookie-consent': {
        const consent = config.cookieConsent || {};
        innerContent = `
          <div class="ep-cookie-content" style="padding: 8px;">
            <h4 class="ep-title" id="ep-title-${config.id}">${config.title || 'Cookie Preferences & Consent'}</h4>
            <p class="ep-subtitle" id="ep-subtitle-${config.id}" style="font-size: 12px; margin-bottom: 12px; line-height: 1.4;">${config.subtitle || 'We use cookies to improve your browsing experience, analyze site traffic, and personalize ad metrics.'}</p>
            <div class="ep-cookie-options" style="display: flex; gap: 12px; margin-top: 12px; font-size: 11px; margin-bottom: 12px;">
              <label style="display: flex; align-items: center; gap: 4px; color: var(--ep-text); cursor: pointer;">
                <input type="checkbox" checked disabled style="accent-color: var(--ep-primary);"> Essential
              </label>
              <label style="display: flex; align-items: center; gap: 4px; color: var(--ep-text); cursor: pointer;">
                <input type="checkbox" id="ep-cookie-opt-analytics" checked style="accent-color: var(--ep-primary);"> Analytics
              </label>
              <label style="display: flex; align-items: center; gap: 4px; color: var(--ep-text); cursor: pointer;">
                <input type="checkbox" id="ep-cookie-opt-marketing" checked style="accent-color: var(--ep-primary);"> Marketing
              </label>
            </div>
            <div class="ep-cookie-actions" style="display: flex; gap: 8px; margin-top: 12px; width: 100%;">
              <button class="ep-btn ep-btn-primary ep-cookie-accept-all" style="flex: 1; font-size: 12px; padding: 8px 12px;">
                ${consent.buttonAcceptText || 'Accept All'}
              </button>
              <button class="ep-btn ep-btn-secondary ep-cookie-decline" style="flex: 1; font-size: 12px; padding: 8px 12px;">
                ${consent.buttonDeclineText || 'Decline'}
              </button>
            </div>
          </div>
        `;
        break;
      }

      case 'callback-lead': {
        const callbackLead = config.callbackLead || {};
        innerContent = `
          ${imageHTML}
          ${badgeHTML}
          <h3 class="ep-title" id="ep-title-${config.id}">${config.title || 'Request a Free Callback'}</h3>
          <p class="ep-subtitle" id="ep-subtitle-${config.id}">${config.subtitle || 'Enter your details below and our team will call you back within 10 minutes.'}</p>
          
          <form class="ep-callback-form" style="display: flex; flex-direction: column; gap: 8px; margin-top: 12px; width: 100%;">
            <input type="text" required class="ep-callback-name-input" placeholder="${callbackLead.placeholderName || 'Your Full Name'}" style="width: 100%; padding: 10px 12px; border: 1px solid var(--ep-border, #ccc); border-radius: 6px; font-size: 13px;">
            <input type="tel" required class="ep-callback-phone-input" placeholder="${callbackLead.placeholderPhone || 'Your Phone Number'}" style="width: 100%; padding: 10px 12px; border: 1px solid var(--ep-border, #ccc); border-radius: 6px; font-size: 13px;">
            <button type="submit" class="ep-btn ep-btn-primary ep-callback-submit-btn" style="width: 100%; padding: 10px; font-size: 13px; font-weight: 600;">
              ${callbackLead.buttonText || 'Request Call Now'}
            </button>
          </form>
          <div class="ep-callback-success" style="display: none; color: var(--ep-accent, #10b981); font-weight: 600; font-size: 13px; text-align: center; margin-top: 12px;">
            ${callbackLead.successMessage || 'Callback request submitted! We will call you shortly.'}
          </div>
        `;
        break;
      }

      case 'sidebar':
        innerContent = `
          ${imageHTML}
          ${badgeHTML}
          <h3 class="ep-title" id="ep-title-${config.id}">${config.title || 'Special Promotion'}</h3>
          <p class="ep-subtitle" id="ep-subtitle-${config.id}">${config.subtitle || 'Here are the exclusive benefits you\'ll receive today:'}</p>
          
          <ul class="ep-benefits-list">
            <li>Exclusive access to premium tools</li>
            <li>Step-by-step masterclass guide</li>
            <li>Free lifetime feature upgrades</li>
            <li>Priority 24/7 dedicated support</li>
          </ul>

          <div style="flex-grow: 1;"></div>
          <div style="display: flex; flex-direction: column; gap: 8px; width: 100%;">
            ${actionsHTML}
          </div>
        `;
        break;

      case 'toast':
      case 'card':
      case 'modal':
      case 'fullscreen':
      default:
        // Modal / Toast / Fullscreen / Card general layouts
        innerContent = `
          ${imageHTML}
          ${badgeHTML}
          ${iconHTML}
          <h3 class="ep-title" id="ep-title-${config.id}">${config.title || ''}</h3>
          ${config.subtitle ? `<p class="ep-subtitle" id="ep-subtitle-${config.id}">${config.subtitle}</p>` : ''}
          ${ratingsHTML}
          ${testimonialHTML}
          ${countdownHTML}
          ${stockHTML}
          <div style="display: flex; flex-direction: column; width: 100%; gap: 4px; margin-top: 12px;">
            ${actionsHTML}
          </div>
          ${trustHTML}
        `;
        break;
    }

    container.innerHTML = `
      ${closeButtonHTML}
      ${innerContent}
      ${progressBarHTML}
    `;

    // Hook events inside the container
    // CTA click
    const ctaBtn = container.querySelector('.ep-cta-btn') as HTMLElement;
    if (ctaBtn) {
      ctaBtn.addEventListener('click', () => {
        onCTA();
        if (config.cta?.action) {
          config.cta.action();
        }
      });
    }

    // Secondary button click
    const secondaryBtn = container.querySelector('.ep-secondary-btn') as HTMLElement;
    if (secondaryBtn) {
      secondaryBtn.addEventListener('click', () => {
        onSecondary();
        if (config.secondaryAction?.action) {
          config.secondaryAction.action();
        }
      });
    }

    // Copy Coupon action
    const copyBtn = container.querySelector('.ep-coupon-copy-btn') as HTMLButtonElement;
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const code = config.coupon?.code || 'WELCOME10';
        navigator.clipboard.writeText(code).then(() => {
          copyBtn.textContent = 'Copied!';
          copyBtn.classList.add('copied');
          
          // Render success message if not present
          if (!container.querySelector('.ep-success-message')) {
            const successMsg = document.createElement('div');
            successMsg.className = 'ep-success-message';
            successMsg.textContent = config.coupon?.successMessage || 'Discount code copied to clipboard!';
            copyBtn.parentNode?.parentNode?.insertBefore(successMsg, copyBtn.parentNode.nextSibling);
          }
          
          onConversion({ couponCode: code });
        }).catch(err => {
          console.error("Could not copy text: ", err);
        });
      });
    }

    // Newsletter submit action
    const form = container.querySelector('.ep-newsletter-form') as HTMLFormElement;
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = form.querySelector('.ep-newsletter-input') as HTMLInputElement;
        const email = input.value;
        const submitBtn = form.querySelector('.ep-newsletter-submit-btn') as HTMLButtonElement;

        submitBtn.disabled = true;
        submitBtn.textContent = 'Subscribing...';

        const runSubscribe = async () => {
          let success = true;
          if (config.newsletter?.onSubscribe) {
            try {
              success = await config.newsletter.onSubscribe(email);
            } catch (err) {
              success = false;
            }
          }
          
          if (success) {
            // Replace form with success state animation
            form.style.display = 'none';
            const successMsg = document.createElement('div');
            successMsg.className = 'ep-success-message';
            successMsg.textContent = config.newsletter?.successMessage || 'Thank you for subscribing!';
            form.parentNode?.insertBefore(successMsg, form.nextSibling);
            onConversion({ email });
          } else {
            submitBtn.disabled = false;
            submitBtn.textContent = config.newsletter?.buttonText || 'Subscribe Now';
            alert('Something went wrong. Please try again.');
          }
        };

        runSubscribe();
      });
    }

    // Cookie Consent actions
    const acceptBtn = container.querySelector('.ep-cookie-accept-all') as HTMLElement;
    if (acceptBtn) {
      acceptBtn.addEventListener('click', () => {
        localStorage.setItem('ep-cookie-consent', 'accepted');
        if (config.cookieConsent?.onConsent) {
          config.cookieConsent.onConsent(true);
        }
        onConversion({ consent: 'accepted' });
        onClose();
      });
    }

    const declineBtn = container.querySelector('.ep-cookie-decline') as HTMLElement;
    if (declineBtn) {
      declineBtn.addEventListener('click', () => {
        localStorage.setItem('ep-cookie-consent', 'declined');
        if (config.cookieConsent?.onConsent) {
          config.cookieConsent.onConsent(false);
        }
        onClose();
      });
    }

    // Callback form submit action
    const callbackForm = container.querySelector('.ep-callback-form') as HTMLFormElement;
    if (callbackForm) {
      callbackForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const nameInput = callbackForm.querySelector('.ep-callback-name-input') as HTMLInputElement;
        const phoneInput = callbackForm.querySelector('.ep-callback-phone-input') as HTMLInputElement;
        const submitBtn = callbackForm.querySelector('.ep-callback-submit-btn') as HTMLButtonElement;
        const successEl = container.querySelector('.ep-callback-success') as HTMLElement;

        const name = nameInput.value;
        const phone = phoneInput.value;

        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting...';

        const runSubmit = async () => {
          let success = true;
          if (config.callbackLead?.onSubmit) {
            try {
              success = await config.callbackLead.onSubmit(name, phone);
            } catch {
              success = false;
            }
          }
          if (success) {
            callbackForm.style.display = 'none';
            if (successEl) {
              successEl.style.display = 'block';
            }
            onConversion({ name, phone });
          } else {
            submitBtn.disabled = false;
            submitBtn.textContent = config.callbackLead?.buttonText || 'Request Call Now';
            alert('Something went wrong. Please try again.');
          }
        };

        runSubmit();
      });
    }

    // Start Live Countdown if config exists
    if (config.countdown && config.countdown.duration > 0) {
      const minBox = container.querySelector('.ep-countdown-min') as HTMLElement;
      const secBox = container.querySelector('.ep-countdown-sec') as HTMLElement;
      
      timer.startCountdown(
        config.countdown.duration,
        (remaining) => {
          const minutes = Math.floor(remaining / 60);
          const seconds = remaining % 60;
          if (minBox) minBox.textContent = String(minutes).padStart(2, '0');
          if (secBox) secBox.textContent = String(seconds).padStart(2, '0');
        },
        () => {
          // Expired state handling
          const timerEl = container.querySelector('.ep-countdown-timer') as HTMLElement;
          if (timerEl) {
            timerEl.innerHTML = `<span style="color: var(--ep-secondary); font-weight: bold;">${config.countdown?.expiredMessage || 'Offer expired!'}</span>`;
          }
        }
      );
    }
  }
}
