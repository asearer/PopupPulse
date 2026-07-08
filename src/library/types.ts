export type PopupType =
  | 'bar'
  | 'modal'
  | 'toast'
  | 'sidebar'
  | 'fullscreen'
  | 'card'
  | 'coupon'
  | 'newsletter'
  | 'urgency'
  | 'social-proof'
  | 'cookie-consent'
  | 'callback-lead';

export type PopupTheme =
  | 'modern'
  | 'minimal'
  | 'luxury'
  | 'dark'
  | 'light'
  | 'neon'
  | 'glassmorphism'
  | 'corporate'
  | 'holiday'
  | 'black-friday'
  | 'cyber-monday';

export type PopupAnimation =
  | 'fade'
  | 'scale'
  | 'slide'
  | 'bounce'
  | 'spring'
  | 'blur-in'
  | 'slide-up'
  | 'slide-down'
  | 'fade-zoom';

export type PopupFrequency =
  | 'always'
  | 'once-session'
  | 'once-user'
  | 'every-x-days';

export type PopupTrigger =
  | 'immediate'
  | 'scroll'
  | 'inactivity'
  | 'exit-intent'
  | 'click'
  | 'scroll-up';

export type PopupPosition =
  | 'top'
  | 'center'
  | 'bottom-right'
  | 'bottom-left'
  | 'right'
  | 'left';

export interface ActionConfig {
  text: string;
  url?: string;
  action?: () => void;
}

export interface CouponConfig {
  code: string;
  successMessage?: string;
}

export interface NewsletterConfig {
  placeholder?: string;
  buttonText?: string;
  successMessage?: string;
  onSubscribe?: (email: string) => Promise<boolean> | boolean;
}

export interface CountdownConfig {
  duration: number; // in seconds
  label?: string;
  expiredMessage?: string;
}

export interface SocialProofEvent {
  user: string;
  location: string;
  action: string;
  timeAgo: string;
  avatarUrl?: string;
}

export interface TestimonialConfig {
  quote: string;
  author: string;
  role: string;
  avatarUrl?: string;
}

export interface CallbackLeadConfig {
  placeholderName?: string;
  placeholderPhone?: string;
  buttonText?: string;
  successMessage?: string;
  onSubmit?: (name: string, phone: string, service?: string) => Promise<boolean> | boolean;
}

export interface CookieConsentConfig {
  policyUrl?: string;
  buttonAcceptText?: string;
  buttonDeclineText?: string;
  onConsent?: (granted: boolean) => void;
}

export interface TargetingRules {
  loggedInOnly?: boolean;
  guestOnly?: boolean;
  roles?: string[];
  pagePath?: string | RegExp;
  customCheck?: () => boolean;
  device?: 'all' | 'mobile' | 'desktop';
  referrer?: string;
  utm?: Record<string, string>;
}

export interface PopupColors {
  primary?: string;
  secondary?: string;
  text?: string;
  background?: string;
  overlay?: string;
  accent?: string;
}

export interface PopupConfig {
  id: string;
  type: PopupType;
  title?: string;
  subtitle?: string;
  image?: string;
  icon?: string;
  badge?: string;
  cta?: ActionConfig;
  secondaryAction?: ActionConfig;
  autoShowDelay?: number; // seconds to wait before trigger/show
  autoCloseDelay?: number; // seconds to auto-close once visible
  closeButtonDelay?: number; // seconds before close button appears
  countdown?: CountdownConfig;
  coupon?: CouponConfig;
  newsletter?: NewsletterConfig;
  socialProof?: SocialProofEvent;
  testimonial?: TestimonialConfig;
  callbackLead?: CallbackLeadConfig;
  cookieConsent?: CookieConsentConfig;
  
  // Scarcity & Marketing Features
  stockLimit?: number;
  stockCount?: number;
  freeShippingThreshold?: number;
  ratings?: { count: number; value: number }; // e.g. value out of 5

  // Style and Layout
  colors?: PopupColors;
  theme?: PopupTheme;
  animation?: PopupAnimation;
  position?: PopupPosition;
  width?: string;
  height?: string;
  overlay?: boolean;
  dismissBehavior?: 'esc' | 'click-outside' | 'none' | 'all'; // ESC, click-outside, or both
  
  // Display Rules
  frequency?: PopupFrequency;
  frequencyDays?: number; // used if frequency is 'every-x-days'
  trigger?: PopupTrigger;
  triggerValue?: number | string; // scroll percent, inactivity seconds, css selector for click
  targeting?: TargetingRules;

  // Variant details for A/B testing
  variantName?: string;
  weight?: number;
}

export interface ABTestConfig {
  experimentId: string;
  variants: PopupConfig[];
  weights?: number[]; // matching indices, sum to 1 or proportional
}

export interface AnalyticsEvent {
  experimentId?: string;
  popupId: string;
  variantName?: string;
  type: 'view' | 'click_cta' | 'click_secondary' | 'close' | 'convert';
  timestamp: number;
}

export interface AnalyticsSummary {
  popupId: string;
  views: number;
  clicks: number;
  conversions: number;
  dismissals: number;
  ctr: number;
  conversionRate: number;
}
