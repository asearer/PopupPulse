import './style.css';
import './library/themes.css';

import { PopupEngine } from './library/PopupEngine';
import type { PopupConfig, ABTestConfig } from './library/types';
import { Analytics } from './library/Analytics';

// Initialize core PopupEngine
const engine = new PopupEngine();

// UI State & Unread logs tracker
let unreadLogsCount = 0;
let isConsoleOpen = false;

// Custom System logger
function logSystem(message: string, type: 'system' | 'trigger' | 'analytics' | 'queue' | 'error' = 'system') {
  const logList = document.getElementById('console-logs-list');
  if (!logList) return;

  const item = document.createElement('div');
  item.className = `log-item ${type}`;
  const timestamp = new Date().toLocaleTimeString();
  item.textContent = `[${timestamp}] ${message}`;
  
  logList.appendChild(item);
  logList.scrollTop = logList.scrollHeight;

  if (!isConsoleOpen) {
    unreadLogsCount++;
    const unreadEl = document.getElementById('unread-logs');
    if (unreadEl) unreadEl.textContent = String(unreadLogsCount);
  }
}

// Map Console Log callbacks
const originalLog = console.log;
console.log = (...args: any[]) => {
  originalLog.apply(console, args);
  const msg = args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : arg).join(' ');
  if (msg.includes('[PopupEngine]')) {
    logSystem(msg, 'system');
  }
};

// Register analytics hook to capture events on the console and stats updates
Analytics.registerHook((event) => {
  logSystem(`[Analytics] Event recorded: '${event.type}' for popup ID: '${event.popupId}' ${event.variantName ? `(variant: ${event.variantName})` : ''}`, 'analytics');
  updateAnalyticsDashboard();
});

// Default Presets config mappings
const presets: Record<string, PopupConfig> = {
  'minimal-bar': {
    id: 'spring-banner',
    type: 'bar',
    theme: 'modern',
    title: 'Spring Special Sale is Live!',
    subtitle: 'Use code SPRING25 at checkout for 25% off everything.',
    cta: { text: 'Shop Now', url: 'https://example.com/shop' },
    animation: 'slide',
    position: 'top',
    frequency: 'always',
    dismissBehavior: 'all',
    closeButtonDelay: 2
  },
  'newsletter-modal': {
    id: 'newsletter-popup',
    type: 'newsletter',
    theme: 'dark',
    title: 'Join Our Premium Developer Club',
    subtitle: 'Receive exclusive guides, early component releases, and actionable design inspiration every Tuesday.',
    badge: 'Weekly Release',
    image: 'https://images.unsplash.com/photo-1542831371-29b0f74f9713?auto=format&fit=crop&w=600&h=300&q=80',
    newsletter: {
      placeholder: 'Enter your work email address',
      buttonText: 'Get Free Access',
      successMessage: 'Welcome to the club! Check your inbox for details.',
      onSubscribe: (_email) => {
        return new Promise((resolve) => setTimeout(() => resolve(true), 1200));
      }
    },
    testimonial: {
      quote: 'The weekly templates saved our startup over 20 hours of design and frontend coding.',
      author: 'David Chen',
      role: 'Founder, SaaSify'
    },
    autoCloseDelay: 15,
    animation: 'spring',
    position: 'center',
    overlay: true,
    dismissBehavior: 'all'
  },
  'coupon-center': {
    id: 'coupon-popup',
    type: 'coupon',
    theme: 'glassmorphism',
    title: 'Unlock $15 Starter Credit',
    subtitle: 'Welcome to PopupPulse! Claim your starter credit code below and use it on any team plan.',
    badge: 'Exclusive Code',
    coupon: {
      code: 'POPUPPULSE15',
      successMessage: 'Promo code successfully copied!'
    },
    cta: { text: 'Redeem Now', url: 'https://example.com/pricing' },
    countdown: {
      duration: 180,
      label: 'Offer expires in:'
    },
    animation: 'blur-in',
    position: 'center',
    overlay: true,
    dismissBehavior: 'all',
    closeButtonDelay: 3
  },
  'urgency-timer': {
    id: 'urgency-popup',
    type: 'urgency',
    theme: 'neon',
    title: 'Flash Sale: 60% Off Lifelong Plan',
    subtitle: 'Only a few memberships remaining at this price. Expires shortly!',
    badge: 'Flash Sale',
    stockLimit: 60,
    stockCount: 6,
    countdown: {
      duration: 59,
      label: 'Sale ends in:'
    },
    cta: { text: 'Claim Membership', url: 'https://example.com/checkout' },
    animation: 'bounce',
    position: 'center',
    overlay: true,
    dismissBehavior: 'esc'
  },
  'social-proof-toast': {
    id: 'social-proof-popup',
    type: 'social-proof',
    theme: 'minimal',
    socialProof: {
      user: 'Sarah M.',
      location: 'Berlin, DE',
      action: 'just upgraded to Enterprise Unlimited',
      timeAgo: '45 seconds ago',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&h=100&q=80'
    },
    autoCloseDelay: 5,
    animation: 'slide-up',
    position: 'bottom-right',
    dismissBehavior: 'none'
  },
  'cookie-consent': {
    id: 'gdpr-cookie-consent',
    type: 'cookie-consent',
    theme: 'modern',
    title: 'Cookie Preferences & Consent',
    subtitle: 'We use cookies to improve your browsing experience, analyze site traffic, and personalize marketing.',
    position: 'bottom-left',
    frequency: 'always',
    dismissBehavior: 'none',
    cookieConsent: {
      buttonAcceptText: 'Accept All',
      buttonDeclineText: 'Decline',
      onConsent: (granted) => {
        console.log('[Preset Check] User consent choice: ', granted);
      }
    }
  },
  'callback-lead': {
    id: 'callback-lead-request',
    type: 'callback-lead',
    theme: 'luxury',
    title: 'Request a Free Callback',
    subtitle: 'Enter your details and our agency support team will call you back within 10 minutes.',
    position: 'right',
    frequency: 'always',
    dismissBehavior: 'all',
    overlay: true,
    callbackLead: {
      placeholderName: 'Your Full Name',
      placeholderPhone: 'Your Direct Phone',
      buttonText: 'Request Call Now',
      successMessage: 'Callback request submitted! We will call you shortly.',
      onSubmit: (name, phone) => {
        console.log(`[Preset Callback Form] Received callback lead - Name: ${name}, Phone: ${phone}`);
        return new Promise((resolve) => setTimeout(() => resolve(true), 1000));
      }
    }
  }
};

// UI Elements caching
const navItems = document.querySelectorAll('.nav-item');
const tabPanels = document.querySelectorAll('.tab-panel');
const currentSecTitle = document.getElementById('current-section-title');
const currentSecDesc = document.getElementById('current-section-desc');

// Tab Switcher Router
navItems.forEach(item => {
  item.addEventListener('click', () => {
    const tabName = item.getAttribute('data-tab');
    if (!tabName) return;

    // Remove active
    navItems.forEach(n => n.classList.remove('active'));
    tabPanels.forEach(p => p.classList.remove('active'));

    // Set active
    item.classList.add('active');
    const targetPanel = document.getElementById(`view-${tabName}`);
    if (targetPanel) targetPanel.classList.add('active');

    // Update title description
    switch (tabName) {
      case 'dashboard':
        if (currentSecTitle) currentSecTitle.textContent = 'Dashboard & Analytics';
        if (currentSecDesc) currentSecDesc.textContent = 'Real-time performance and conversion metrics for active campaigns.';
        updateAnalyticsDashboard();
        break;
      case 'templates':
        if (currentSecTitle) currentSecTitle.textContent = 'Template Gallery';
        if (currentSecDesc) currentSecDesc.textContent = 'Instantly load professionally designed layouts tailored for conversion.';
        break;
      case 'customizer':
        if (currentSecTitle) currentSecTitle.textContent = 'Visual Customizer';
        if (currentSecDesc) currentSecDesc.textContent = 'Design, modify colors, triggers, frequency rules and preview configurations.';
        syncCustomizerJSONPreview();
        break;
      case 'json-editor':
        if (currentSecTitle) currentSecTitle.textContent = 'JSON Config Editor';
        if (currentSecDesc) currentSecDesc.textContent = 'Write, edit and import raw configurations directly into the engine.';
        loadJsonFromCustomizer();
        break;
      case 'ab-testing':
        if (currentSecTitle) currentSecTitle.textContent = 'A/B Split Testing';
        if (currentSecDesc) currentSecDesc.textContent = 'Configure variant distributions, run split tests and compare conversions.';
        updateABResultsTable();
        break;
      case 'documentation':
        if (currentSecTitle) currentSecTitle.textContent = 'API Reference Guide';
        if (currentSecDesc) currentSecDesc.textContent = 'Review functions, options, config schemas, and integration details.';
        break;
    }
  });
});

// --- CORE SYSTEM SIMULATORS (EXIT INTENT, SCROLL, INACTIVITY) ---

document.getElementById('sim-exit-intent')?.addEventListener('click', () => {
  logSystem('[Sandbox] Simulating exit intent event...', 'trigger');
  // Dispatch custom exit-intent mouse leave event
  const event = new MouseEvent('mouseleave', {
    clientY: 10,
    bubbles: true
  });
  document.dispatchEvent(event);
});

document.getElementById('sim-scroll-30')?.addEventListener('click', () => {
  logSystem('[Sandbox] Simulating 30% scroll depth...', 'trigger');
  // Dispatch scroll trigger by bypassing window check or firing event
  // Let's trigger scroll engine directly by overriding window properties
  // For safety, we trigger current scroll registration. We mock scroll event:
  const event = new Event('scroll');
  // Force document scroll height simulation (Vite sandbox mock)
  Object.defineProperty(window, 'scrollY', { value: 500, writable: true });
  Object.defineProperty(document.documentElement, 'scrollTop', { value: 500, writable: true });
  window.dispatchEvent(event);
});

document.getElementById('sim-scroll-up')?.addEventListener('click', () => {
  logSystem('[Sandbox] Simulating scroll up event...', 'trigger');
  // First mock scroll down to 300px
  Object.defineProperty(window, 'scrollY', { value: 300, writable: true });
  Object.defineProperty(document.documentElement, 'scrollTop', { value: 300, writable: true });
  window.dispatchEvent(new Event('scroll'));
  
  // Then scroll up to 100px after 200ms
  setTimeout(() => {
    Object.defineProperty(window, 'scrollY', { value: 100, writable: true });
    Object.defineProperty(document.documentElement, 'scrollTop', { value: 100, writable: true });
    window.dispatchEvent(new Event('scroll'));
  }, 200);
});

document.getElementById('sim-inactivity-5')?.addEventListener('click', () => {
  logSystem('[Sandbox] Simulating 5 seconds inactivity timeout...', 'trigger');
  // For inactivity, we wait 5 seconds without firing movements.
  // We can accelerate this in our simulation by dispatching inactivity timeout immediately.
  // Since we want to test it realistically, we can run inactivity timeout check
  // trigger registered inactivity directly.
  // Let's print guidance log
  logSystem('[Sandbox] Stop moving mouse for 5 seconds to test inactivity trigger...', 'system');
});

document.getElementById('sim-clear-frequency')?.addEventListener('click', () => {
  logSystem('[Sandbox] Cleared local frequency restrictions & localStorage cookies.', 'system');
  // Clear frequency sessionStorage / localStorage
  const keys = Object.keys(sessionStorage).concat(Object.keys(localStorage));
  keys.forEach(k => {
    if (k.startsWith('ep-') || k.startsWith('popup-')) {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    }
  });
  engine.cleanupTriggers();
  logSystem('[Sandbox] Active triggers cleared. Ready for re-registration.', 'system');
});

// Simulated User Profile triggers
const userLoggedInCheck = document.getElementById('user-logged-in') as HTMLInputElement;
const userRoleSelect = document.getElementById('user-role-select') as HTMLSelectElement;

const updateUserSimulatorState = () => {
  const loggedIn = userLoggedInCheck?.checked || false;
  const role = userRoleSelect?.value || 'guest';
  engine.setUserState({ loggedIn, role });
  logSystem(`[Sandbox] User profile updated: LoggedIn=${loggedIn}, Role=${role}`, 'system');
};

userLoggedInCheck?.addEventListener('change', updateUserSimulatorState);
userRoleSelect?.addEventListener('change', updateUserSimulatorState);

// Initialize with default state
updateUserSimulatorState();


// --- QUICK ACTION TRIGGER PRESETS ---
const quickButtons = document.querySelectorAll('.quick-trigger-btn');
quickButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const presetName = btn.getAttribute('data-preset');
    if (presetName && presets[presetName]) {
      logSystem(`[Sandbox] Quick triggering preset: '${presetName}'`, 'queue');
      engine.showPopup(presets[presetName]);
      updateQueueDisplay();
    }
  });
});

// --- TEMPLATE GALLERY PAGE DIRECT LOADING ---
const templateCards = document.querySelectorAll('.template-card');
templateCards.forEach(card => {
  const loadBtn = card.querySelector('.load-template-btn');
  const type = card.getAttribute('data-template');
  
  loadBtn?.addEventListener('click', () => {
    if (!type) return;
    
    // Find matching preset or generate default config
    let config: PopupConfig = {
      id: `gallery-${type}`,
      type: type as any,
      title: `Special Gallery Promotion`,
      subtitle: `This popup demonstrates the layout and structure of template: ${type}.`,
      cta: { text: 'Get Started', url: 'https://example.com' },
      frequency: 'always',
      animation: 'scale',
      position: type === 'bar' ? 'top' : (type === 'toast' || type === 'social-proof' || type === 'cookie-consent' ? 'bottom-right' : 'center')
    };

    // Enrich specific templates
    if (type === 'coupon') {
      config.coupon = { code: 'VIP20', successMessage: 'Copied your VIP code!' };
      config.countdown = { duration: 120, label: 'Claims remaining:' };
    } else if (type === 'newsletter') {
      config.newsletter = { placeholder: 'Enter email to claim benefits', buttonText: 'Join' };
    } else if (type === 'urgency') {
      config.stockLimit = 40;
      config.stockCount = 4;
      config.countdown = { duration: 45 };
    } else if (type === 'social-proof') {
      config.socialProof = {
        user: 'Marcus K.',
        location: 'New York, US',
        action: 'claimed premium lifetime coupon',
        timeAgo: '12 seconds ago',
        avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&h=100&q=80'
      };
      config.autoCloseDelay = 4;
    } else if (type === 'cookie-consent') {
      config.cookieConsent = {
        buttonAcceptText: 'Accept All',
        buttonDeclineText: 'Decline',
        onConsent: (granted) => console.log('Cookie consent from gallery: ', granted)
      };
      config.position = 'bottom-left';
    } else if (type === 'callback-lead') {
      config.callbackLead = {
        placeholderName: 'Your Full Name',
        placeholderPhone: 'Your Phone Number',
        buttonText: 'Request Call Now',
        successMessage: 'Callback request submitted! We will call you shortly.',
        onSubmit: (name, phone) => {
          console.log(`Callback request from gallery: Name=${name}, Phone=${phone}`);
          return true;
        }
      };
      config.position = 'right';
      config.overlay = true;
    }

    // Set customizer inputs to values
    loadConfigIntoCustomizer(config);
    
    // Switch to visual customizer
    const customizerNav = document.querySelector('[data-tab="customizer"]') as HTMLButtonElement;
    customizerNav?.click();

    // Trigger Popup
    engine.showPopup(config);
    updateQueueDisplay();
  });
});

// --- TEMPLATE GALLERY INDUSTRY TAB FILTERS ---
const filterTabs = document.querySelectorAll('.filter-tab');
filterTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    // Remove active state from all tabs
    filterTabs.forEach(t => {
      (t as HTMLElement).style.background = 'transparent';
      (t as HTMLElement).style.borderColor = 'var(--border-color)';
      (t as HTMLElement).style.color = 'var(--text-muted)';
      t.classList.remove('active');
    });
    
    // Add active state to clicked tab
    (tab as HTMLElement).style.background = 'var(--primary-glow)';
    (tab as HTMLElement).style.borderColor = 'var(--primary)';
    (tab as HTMLElement).style.color = 'var(--primary)';
    tab.classList.add('active');
    
    const filter = tab.getAttribute('data-filter');
    const cards = document.querySelectorAll('.template-card');
    cards.forEach(card => {
      const industry = card.getAttribute('data-industry');
      if (filter === 'all' || industry === filter) {
        (card as HTMLElement).style.display = 'block';
      } else {
        (card as HTMLElement).style.display = 'none';
      }
    });
  });
});


// --- VISUAL CUSTOMIZER CONTROLS HANDLERS ---
const customizerForm = document.getElementById('customizer-form') as HTMLFormElement;
const customizerInputs = {
  type: document.getElementById('cust-type') as HTMLSelectElement,
  theme: document.getElementById('cust-theme') as HTMLSelectElement,
  animation: document.getElementById('cust-animation') as HTMLSelectElement,
  position: document.getElementById('cust-position') as HTMLSelectElement,
  title: document.getElementById('cust-title') as HTMLInputElement,
  subtitle: document.getElementById('cust-subtitle') as HTMLTextAreaElement,
  badge: document.getElementById('cust-badge') as HTMLInputElement,
  width: document.getElementById('cust-width') as HTMLInputElement,
  autoShow: document.getElementById('cust-auto-show') as HTMLInputElement,
  autoClose: document.getElementById('cust-auto-close') as HTMLInputElement,
  closeDelay: document.getElementById('cust-close-delay') as HTMLInputElement,
  trigger: document.getElementById('cust-trigger') as HTMLSelectElement,
  triggerVal: document.getElementById('cust-trigger-val') as HTMLInputElement,
  frequency: document.getElementById('cust-frequency') as HTMLSelectElement,
  frequencyDays: document.getElementById('cust-frequency-days') as HTMLInputElement,
  
  colPrimary: document.getElementById('col-primary') as HTMLInputElement,
  colSecondary: document.getElementById('col-secondary') as HTMLInputElement,
  colBg: document.getElementById('col-bg') as HTMLInputElement,
  colText: document.getElementById('col-text') as HTMLInputElement,

  // New targeting inputs
  targetDevice: document.getElementById('cust-target-device') as HTMLSelectElement,
  targetReferrer: document.getElementById('cust-target-referrer') as HTMLInputElement,
  targetUtm: document.getElementById('cust-target-utm') as HTMLInputElement
};

// Auto update json preview on field changes
Object.values(customizerInputs).forEach(input => {
  input?.addEventListener('change', syncCustomizerJSONPreview);
  input?.addEventListener('input', syncCustomizerJSONPreview);
});

customizerInputs.trigger?.addEventListener('change', () => {
  const triggerVal = customizerInputs.trigger.value;
  const label = document.querySelector('label[for="cust-trigger-val"]');
  if (label) {
    switch (triggerVal) {
      case 'immediate':
        label.textContent = 'Trigger Value (Not Used)';
        customizerInputs.triggerVal.value = '0';
        break;
      case 'scroll':
        label.textContent = 'Trigger Value (Scroll Depth % - e.g. 30)';
        customizerInputs.triggerVal.value = '30';
        break;
      case 'scroll-up':
        label.textContent = 'Trigger Value (Min Scroll down in px - e.g. 150)';
        customizerInputs.triggerVal.value = '150';
        break;
      case 'inactivity':
        label.textContent = 'Trigger Value (Inactivity Delay in seconds - e.g. 5)';
        customizerInputs.triggerVal.value = '5';
        break;
      case 'exit-intent':
        label.textContent = 'Trigger Value (Not Used)';
        customizerInputs.triggerVal.value = '0';
        break;
      case 'click':
        label.textContent = 'Trigger Value (Selector - e.g. .btn-trigger)';
        customizerInputs.triggerVal.value = '.trigger-popup-btn';
        break;
    }
  }
});

function getCustomizerConfig(): PopupConfig {
  const c = customizerInputs;
  const config: PopupConfig = {
    id: 'custom-popup-builder',
    type: c.type.value as any,
    theme: c.theme.value as any,
    animation: c.animation.value as any,
    position: c.position.value as any,
    title: c.title.value || undefined,
    subtitle: c.subtitle.value || undefined,
    badge: c.badge.value || undefined,
    width: c.width.value || undefined,
    autoShowDelay: parseInt(c.autoShow.value, 10) || 0,
    autoCloseDelay: parseInt(c.autoClose.value, 10) || undefined,
    closeButtonDelay: parseInt(c.closeDelay.value, 10) || undefined,
    trigger: c.trigger.value as any,
    triggerValue: c.trigger.value === 'scroll' || c.trigger.value === 'inactivity' || c.trigger.value === 'scroll-up'
      ? parseInt(c.triggerVal.value, 10) || undefined 
      : c.triggerVal.value || undefined,
    frequency: c.frequency.value as any,
    frequencyDays: c.frequency.value === 'every-x-days' ? parseInt(c.frequencyDays.value, 10) || 1 : undefined,
    cta: { text: 'Action Click', url: 'https://example.com' },
    colors: {
      primary: c.colPrimary.value,
      secondary: c.colSecondary.value,
      background: c.colBg.value,
      text: c.colText.value
    }
  };

  // Construct advanced targeting rules
  const targeting: any = {};
  if (c.targetDevice.value && c.targetDevice.value !== 'all') {
    targeting.device = c.targetDevice.value;
  }
  if (c.targetReferrer.value.trim()) {
    targeting.referrer = c.targetReferrer.value.trim();
  }
  
  let utmRecord: Record<string, string> | undefined = undefined;
  const utmStr = c.targetUtm.value.trim();
  if (utmStr) {
    utmRecord = {};
    const pairs = utmStr.split('&');
    pairs.forEach(pair => {
      const parts = pair.split('=');
      if (parts.length === 2) {
        utmRecord![parts[0].trim()] = parts[1].trim();
      }
    });
    targeting.utm = utmRecord;
  }

  if (Object.keys(targeting).length > 0) {
    config.targeting = targeting;
  }

  // Add sub-objects based on templates
  if (config.type === 'coupon') {
    config.coupon = { code: 'BUILDER20', successMessage: 'Copied discount!' };
    config.countdown = { duration: 90, label: 'Remaining claims:' };
  } else if (config.type === 'newsletter') {
    config.newsletter = { placeholder: 'Join developer list', buttonText: 'Sign Up' };
  } else if (config.type === 'urgency') {
    config.stockLimit = 100;
    config.stockCount = 12;
    config.countdown = { duration: 60 };
  } else if (config.type === 'social-proof') {
    config.socialProof = {
      user: 'Alex R.',
      location: 'London, UK',
      action: 'purchased starter kit',
      timeAgo: 'Just now',
      avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=100&h=100&q=80'
    };
    config.autoCloseDelay = 4;
  } else if (config.type === 'cookie-consent') {
    config.cookieConsent = {
      buttonAcceptText: 'Accept All',
      buttonDeclineText: 'Decline',
      onConsent: (granted) => console.log('Cookie consented: ', granted)
    };
  } else if (config.type === 'callback-lead') {
    config.callbackLead = {
      placeholderName: 'Your Full Name',
      placeholderPhone: 'Your Phone Number',
      buttonText: 'Request Call Now',
      successMessage: 'Callback request submitted! We will call you shortly.',
      onSubmit: (name, phone) => {
        console.log(`Callback request submitted: Name=${name}, Phone=${phone}`);
        return true;
      }
    };
  }

  // Handle overlay defaults based on types
  if (config.type === 'modal' || config.type === 'fullscreen' || config.type === 'coupon' || config.type === 'newsletter' || config.type === 'urgency' || config.type === 'callback-lead') {
    config.overlay = true;
  } else {
    config.overlay = false;
  }

  return config;
}

function syncCustomizerJSONPreview() {
  const config = getCustomizerConfig();
  const box = document.getElementById('config-live-json');
  if (box) {
    box.textContent = JSON.stringify(config, null, 2);
  }
}

function loadConfigIntoCustomizer(config: PopupConfig) {
  const c = customizerInputs;
  if (config.type) c.type.value = config.type;
  if (config.theme) c.theme.value = config.theme;
  if (config.animation) c.animation.value = config.animation;
  if (config.position) c.position.value = config.position;
  if (config.title) c.title.value = config.title;
  if (config.subtitle) c.subtitle.value = config.subtitle;
  if (config.badge) c.badge.value = config.badge;
  if (config.width) c.width.value = config.width;
  if (config.autoShowDelay !== undefined) c.autoShow.value = String(config.autoShowDelay);
  if (config.autoCloseDelay !== undefined) c.autoClose.value = String(config.autoCloseDelay);
  if (config.closeButtonDelay !== undefined) c.closeDelay.value = String(config.closeButtonDelay);
  if (config.trigger) c.trigger.value = config.trigger;
  if (config.triggerValue !== undefined) c.triggerVal.value = String(config.triggerValue);
  if (config.frequency) c.frequency.value = config.frequency;
  if (config.frequencyDays !== undefined) c.frequencyDays.value = String(config.frequencyDays);
  
  if (config.colors?.primary) c.colPrimary.value = config.colors.primary;
  if (config.colors?.secondary) c.colSecondary.value = config.colors.secondary;
  if (config.colors?.background) c.colBg.value = config.colors.background;
  if (config.colors?.text) c.colText.value = config.colors.text;

  // Load new targeting values
  if (config.targeting?.device) {
    c.targetDevice.value = config.targeting.device;
  } else {
    c.targetDevice.value = 'all';
  }
  c.targetReferrer.value = config.targeting?.referrer || '';
  if (config.targeting?.utm) {
    c.targetUtm.value = Object.entries(config.targeting.utm)
      .map(([k, v]) => `${k}=${v}`)
      .join('&');
  } else {
    c.targetUtm.value = '';
  }

  syncCustomizerJSONPreview();
}

customizerForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const config = getCustomizerConfig();
  logSystem(`[Customizer] Registering & Launching popup '${config.id}'...`, 'queue');
  
  // Register popup to bind scroll, inactivity or immediately show
  engine.cleanupTriggers();
  
  if (config.trigger === 'immediate') {
    engine.showPopup(config);
  } else {
    engine.registerPopup(config);
    logSystem(`[PopupEngine] Bound trigger: '${config.trigger}' (value: ${config.triggerValue}). Waiting for trigger event...`, 'trigger');
  }
  
  updateQueueDisplay();
});

document.getElementById('reset-customizer-btn')?.addEventListener('click', () => {
  customizerForm.reset();
  syncCustomizerJSONPreview();
  logSystem('[Customizer] Reset visual configuration to defaults.', 'system');
});


// --- JSON CODE EDITOR ---
const jsonTextarea = document.getElementById('raw-json-textarea') as HTMLTextAreaElement;
const applyJsonBtn = document.getElementById('apply-json-btn');
const formatJsonBtn = document.getElementById('format-json-btn');
const presetJsonSelect = document.getElementById('preset-json-select') as HTMLSelectElement;
const jsonErrorEl = document.getElementById('json-error-msg');

function loadJsonFromCustomizer() {
  if (jsonTextarea) {
    const config = getCustomizerConfig();
    jsonTextarea.value = JSON.stringify(config, null, 2);
  }
}

formatJsonBtn?.addEventListener('click', () => {
  if (!jsonTextarea) return;
  try {
    const parsed = JSON.parse(jsonTextarea.value);
    jsonTextarea.value = JSON.stringify(parsed, null, 2);
    if (jsonErrorEl) jsonErrorEl.textContent = '';
  } catch (err: any) {
    if (jsonErrorEl) jsonErrorEl.textContent = `Invalid JSON: ${err.message}`;
  }
});

presetJsonSelect?.addEventListener('change', () => {
  const val = presetJsonSelect.value;
  if (val && presets[val]) {
    jsonTextarea.value = JSON.stringify(presets[val], null, 2);
    if (jsonErrorEl) jsonErrorEl.textContent = '';
  }
});

applyJsonBtn?.addEventListener('click', () => {
  if (!jsonTextarea) return;
  try {
    const config = JSON.parse(jsonTextarea.value);
    if (jsonErrorEl) jsonErrorEl.textContent = '';
    
    logSystem(`[JSON Editor] Parsing and registering popup '${config.id || 'json-popup'}'`, 'queue');
    engine.cleanupTriggers();
    
    if (!config.trigger || config.trigger === 'immediate') {
      engine.showPopup(config);
    } else {
      engine.registerPopup(config);
      logSystem(`[PopupEngine] Registered trigger: '${config.trigger}' from JSON config.`, 'trigger');
    }
    updateQueueDisplay();
  } catch (err: any) {
    if (jsonErrorEl) jsonErrorEl.textContent = `Invalid JSON: ${err.message}`;
  }
});


// --- A/B SPLIT TESTING PAGE HANDLERS ---
const abForm = document.getElementById('ab-test-form') as HTMLFormElement;

abForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const expId = (document.getElementById('ab-exp-id') as HTMLInputElement).value || 'test-experiment';
  
  // Variant A config
  const vAtheme = (document.getElementById('ab-vA-theme') as HTMLSelectElement).value;
  const vAtitle = (document.getElementById('ab-vA-title') as HTMLInputElement).value;
  const vAweight = parseInt((document.getElementById('ab-vA-weight') as HTMLInputElement).value, 10) || 50;

  // Variant B config
  const vBtheme = (document.getElementById('ab-vB-theme') as HTMLSelectElement).value;
  const vBtitle = (document.getElementById('ab-vB-title') as HTMLInputElement).value;
  const vBweight = parseInt((document.getElementById('ab-vB-weight') as HTMLInputElement).value, 10) || 50;

  const abConfig: ABTestConfig = {
    experimentId: expId,
    variants: [
      {
        id: `${expId}-varA`,
        variantName: 'Variant A',
        type: 'modal',
        theme: vAtheme as any,
        title: vAtitle,
        subtitle: 'You are viewing experimental Variant A.',
        cta: { text: 'Learn More', url: 'https://example.com/A' },
        overlay: true,
        frequency: 'always'
      },
      {
        id: `${expId}-varB`,
        variantName: 'Variant B',
        type: 'modal',
        theme: vBtheme as any,
        title: vBtitle,
        subtitle: 'You are viewing experimental Variant B.',
        cta: { text: 'Unlock Deal', url: 'https://example.com/B' },
        overlay: true,
        frequency: 'always'
      }
    ],
    weights: [vAweight, vBweight]
  };

  logSystem(`[A/B Test] Launching split campaign '${expId}' with weights [${vAweight}%, ${vBweight}%]`, 'system');
  engine.cleanupTriggers();
  engine.registerABTest(abConfig);
  updateQueueDisplay();
  updateABResultsTable();
});

document.getElementById('clear-ab-cache-btn')?.addEventListener('click', () => {
  const expId = (document.getElementById('ab-exp-id') as HTMLInputElement).value || 'test-experiment';
  localStorage.removeItem(`ep-variant-${expId}`);
  logSystem(`[A/B Test] Cleared cached variant assignment for '${expId}'. Next load will redistribute.`, 'system');
  updateABResultsTable();
});

function updateABResultsTable() {
  const body = document.getElementById('ab-results-body');
  if (!body) return;

  const events = Analytics.getAllEvents();
  const expId = (document.getElementById('ab-exp-id') as HTMLInputElement).value || 'test-experiment';

  // Filter events for this experiment id (stored in analytics experimentId field, or mapping variant IDs)
  // Our A/B selective maps variantName. Let's group by variantName.
  const groups: Record<string, { views: 0; converts: 0 }> = {
    'Variant A': { views: 0, converts: 0 },
    'Variant B': { views: 0, converts: 0 }
  };

  events.forEach(evt => {
    // If the event popupId matches experimentId
    if (evt.popupId === expId && evt.variantName) {
      const vName = evt.variantName;
      if (!groups[vName]) {
        groups[vName] = { views: 0, converts: 0 };
      }
      if (evt.type === 'view') {
        groups[vName].views++;
      } else if (evt.type === 'convert') {
        groups[vName].converts++;
      }
    }
  });

  let hasData = false;
  let html = '';
  Object.keys(groups).forEach(vName => {
    const data = groups[vName];
    if (data.views > 0) hasData = true;
    const cr = data.views > 0 ? (data.converts / data.views) * 100 : 0;
    html += `
      <tr>
        <td style="font-weight: 600;">${vName}</td>
        <td>${data.views}</td>
        <td>${data.converts}</td>
        <td style="color: var(--accent); font-weight: 700;">${cr.toFixed(1)}%</td>
      </tr>
    `;
  });

  if (!hasData) {
    body.innerHTML = `
      <tr>
        <td colspan="4" style="text-align: center; color: var(--text-muted); padding: 20px;">No metrics recorded yet. Fire the test below to simulate A/B trials.</td>
      </tr>
    `;
  } else {
    body.innerHTML = html;
  }
}


// --- ANALYTICS DASHBOARD CARD LOADER ---
function updateDashboardCampaignsTable() {
  const body = document.getElementById('dashboard-campaigns-body');
  if (!body) return;

  const events = Analytics.getAllEvents();
  if (events.length === 0) {
    body.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 16px;">No analytics recorded yet.</td>
      </tr>
    `;
    return;
  }

  // Group events by campaignId/popupId and variantName (if A/B test)
  const campaigns: Record<string, { views: number; clicks: number; converts: number }> = {};
  
  events.forEach(evt => {
    const key = evt.variantName ? `${evt.popupId} (${evt.variantName})` : evt.popupId;
    if (!campaigns[key]) {
      campaigns[key] = { views: 0, clicks: 0, converts: 0 };
    }
    
    if (evt.type === 'view') {
      campaigns[key].views++;
    } else if (evt.type === 'click_cta' || evt.type === 'click_secondary') {
      campaigns[key].clicks++;
    } else if (evt.type === 'convert') {
      campaigns[key].converts++;
    }
  });

  let html = '';
  Object.keys(campaigns).forEach(key => {
    const data = campaigns[key];
    const ctr = data.views > 0 ? (data.clicks / data.views) * 100 : 0;
    const cr = data.views > 0 ? (data.converts / data.views) * 100 : 0;
    
    html += `
      <tr>
        <td style="font-weight: 600; color: var(--text-highlight);">${key}</td>
        <td>${data.views}</td>
        <td>${data.converts}</td>
        <td style="color: var(--secondary); font-weight: 600;">${ctr.toFixed(1)}%</td>
        <td style="color: var(--accent); font-weight: 700;">${cr.toFixed(1)}%</td>
      </tr>
    `;
  });

  body.innerHTML = html;
}

function updateAnalyticsDashboard() {
  const summaries = Analytics.getSummary();
  
  let totalViews = 0;
  let totalClicks = 0;
  let totalConversions = 0;

  summaries.forEach(s => {
    totalViews += s.views;
    totalClicks += s.clicks;
    totalConversions += s.conversions;
  });

  // Calculate overall metrics
  const crVal = totalViews > 0 ? (totalConversions / totalViews) * 100 : 0;

  const viewsEl = document.getElementById('stat-views');
  const clicksEl = document.getElementById('stat-clicks');
  const convEl = document.getElementById('stat-conversions');
  const crEl = document.getElementById('stat-cr');

  if (viewsEl) viewsEl.textContent = String(totalViews);
  if (clicksEl) clicksEl.textContent = String(totalClicks);
  if (convEl) convEl.textContent = String(totalConversions);
  if (crEl) crEl.textContent = `${crVal.toFixed(1)}%`;

  // Draw funnel bars
  const funnelChart = document.getElementById('funnel-chart');
  if (funnelChart) {
    if (totalViews === 0) {
      funnelChart.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 40px;">No analytics recorded yet. Select templates to begin tracking.</div>`;
    } else {
      const clickPct = totalViews > 0 ? (totalClicks / totalViews) * 100 : 0;
      const convPct = totalViews > 0 ? (totalConversions / totalViews) * 100 : 0;

      funnelChart.innerHTML = `
        <div class="funnel-bar-wrap">
          <span class="funnel-label">Impressions</span>
          <div class="funnel-bar-bg">
            <div class="funnel-bar-fill" style="width: 100%">100%</div>
          </div>
          <span class="funnel-count">${totalViews}</span>
        </div>

        <div class="funnel-bar-wrap">
          <span class="funnel-label">CTA Clicks</span>
          <div class="funnel-bar-bg">
            <div class="funnel-bar-fill secondary" style="width: ${Math.max(8, clickPct)}%">${clickPct.toFixed(1)}%</div>
          </div>
          <span class="funnel-count">${totalClicks}</span>
        </div>

        <div class="funnel-bar-wrap">
          <span class="funnel-label">Conversions</span>
          <div class="funnel-bar-bg">
            <div class="funnel-bar-fill" style="width: ${Math.max(8, convPct)}%; background: linear-gradient(90deg, var(--accent), #6ee7b7);">${convPct.toFixed(1)}%</div>
          </div>
          <span class="funnel-count">${totalConversions}</span>
        </div>
      `;
    }
  }

  // Update status labels
  const activeOverlay = document.getElementById('status-active-overlay');
  const activeConfig = engine.getActiveConfig();
  if (activeOverlay) {
    activeOverlay.textContent = activeConfig ? `${activeConfig.type.toUpperCase()} (${activeConfig.id})` : 'None';
  }

  updateQueueDisplay();
  updateDashboardCampaignsTable();
}

function updateQueueDisplay() {
  const countEl = document.getElementById('queue-count');
  if (countEl) {
    countEl.textContent = String(engine.getQueueConfigs().length);
  }
}

// Intercept timer tick event loops to report queue state
setInterval(() => {
  updateQueueDisplay();
  const activeOverlay = document.getElementById('status-active-overlay');
  const activeConfig = engine.getActiveConfig();
  if (activeOverlay) {
    activeOverlay.textContent = activeConfig ? `${activeConfig.type.toUpperCase()} (${activeConfig.id})` : 'None';
  }
}, 1000);


// --- SYSTEM CONSOLE TOGGLES ---
const toggleConsoleBtn = document.getElementById('toggle-console-btn');
const closeConsoleBtn = document.getElementById('close-console-btn');
const systemConsole = document.getElementById('system-console');
const clearLogsBtn = document.getElementById('clear-logs-btn');

const toggleConsole = () => {
  if (!systemConsole) return;
  isConsoleOpen = !isConsoleOpen;
  
  if (isConsoleOpen) {
    systemConsole.classList.add('active');
    unreadLogsCount = 0;
    const unreadEl = document.getElementById('unread-logs');
    if (unreadEl) unreadEl.textContent = '0';
  } else {
    systemConsole.classList.remove('active');
  }
};

toggleConsoleBtn?.addEventListener('click', toggleConsole);
closeConsoleBtn?.addEventListener('click', toggleConsole);

clearLogsBtn?.addEventListener('click', () => {
  const logList = document.getElementById('console-logs-list');
  if (logList) {
    logList.innerHTML = `<div class="log-item system">[System] Logs cleared. Console ready.</div>`;
  }
});

// --- EXPORT CONFIG TO JSON FILE ---
document.getElementById('btn-export-config')?.addEventListener('click', () => {
  const config = getCustomizerConfig();
  const filename = `popuppulse-config-${config.id || 'popup'}.json`;
  const jsonStr = JSON.stringify(config, null, 2);
  
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  logSystem(`[Customizer] Exported configuration JSON file: ${filename}`, 'system');
});

// --- GENERATE & TOGGLE EMBED MODAL ---
document.getElementById('btn-generate-embed')?.addEventListener('click', () => {
  const config = getCustomizerConfig();
  
  const embedCode = `<!-- PopupPulse Stylesheet & Core Bundle -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/popuppulse@1.0.0/dist/assets/index.css">
<script type="module">
  import { PopupEngine } from 'https://cdn.jsdelivr.net/npm/popuppulse@1.0.0/dist/assets/index.js';

  const engine = new PopupEngine();
  engine.registerPopup(${JSON.stringify(config, null, 4)});
</script>`;

  const textarea = document.getElementById('embed-code-textarea') as HTMLTextAreaElement;
  if (textarea) {
    textarea.value = embedCode;
  }
  
  const modal = document.getElementById('embed-code-modal');
  if (modal) {
    modal.style.display = 'flex';
  }
});

document.getElementById('close-embed-modal')?.addEventListener('click', () => {
  const modal = document.getElementById('embed-code-modal');
  if (modal) {
    modal.style.display = 'none';
  }
  const msg = document.getElementById('copy-success-msg');
  if (msg) msg.style.display = 'none';
});

document.getElementById('embed-code-modal')?.addEventListener('click', (e) => {
  if (e.target === e.currentTarget) {
    const modal = document.getElementById('embed-code-modal');
    if (modal) {
      modal.style.display = 'none';
    }
    const msg = document.getElementById('copy-success-msg');
    if (msg) msg.style.display = 'none';
  }
});

document.getElementById('copy-embed-btn')?.addEventListener('click', () => {
  const textarea = document.getElementById('embed-code-textarea') as HTMLTextAreaElement;
  if (textarea) {
    textarea.select();
    navigator.clipboard.writeText(textarea.value).then(() => {
      const msg = document.getElementById('copy-success-msg');
      if (msg) {
        msg.style.display = 'block';
        setTimeout(() => {
          msg.style.display = 'none';
        }, 2000);
      }
    }).catch(err => {
      console.error("Failed to copy embed code: ", err);
    });
  }
});

// --- RESET ALL ANALYTICS ---
document.getElementById('reset-analytics-btn')?.addEventListener('click', () => {
  Analytics.clearEvents();
  logSystem('[Analytics] Cleared all recorded events from local storage.', 'analytics');
  updateAnalyticsDashboard();
  updateABResultsTable();
});

// Load default customizer values
loadConfigIntoCustomizer(presets['newsletter-modal']);

// Initial stats load
updateAnalyticsDashboard();
logSystem('[System] Popup component engine sandbox successfully compiled & initialized.', 'system');
