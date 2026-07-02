# ⚡ PopupPulse — Reusable Promotional Banner & Popup System

A complete, production-ready, framework-agnostic promotional banner and popup library built to run anywhere. PopupPulse enables developers to register, queue, target, and split-test marketing placements through plain JSON configs, backed by a premium visual sandbox dashboard.

![PopupPulse Templates Showcase](./public/screenshots/templates.png)

---

## ✨ Features

* **🎨 10 Conversion-Optimized Templates**
  * **Minimal Announcement Bar**: Site-wide top banner with delayed dismiss.
  * **Centered Modal Offer**: Standard lightbox offer with badges and countdowns.
  * **Bottom Right Toast**: Slide-up overlay for announcements or secondary actions.
  * **Slide-In Sidebar**: Full-height drawer for lists and forms.
  * **Fullscreen Promotion**: Takeover layout with hero images.
  * **Floating Glass Card**: Drifts gently with glassmorphic blur and drift keyframes.
  * **Coupon Box Dialog**: Dashed coupon borders with a one-click copy helper.
  * **Newsletter Form**: Field validations, privacy notices, and subscription states.
  * **Urgency stock Warning**: Urgency stock progress indicators and pulsing badges.
  * **Social Proof Toast**: Drifts purchases logs with animated avatar templates.
* **⚙️ Rule-Based Trigger System**
  * **Immediate**: Fires instantly or after page delays.
  * **Scroll depth**: Triggers once a user scrolls past a set percentage of the document.
  * **Inactivity timeout**: Triggers after a configured delay of no keyboard/mouse events.
  * **Exit Intent**: Automatically triggers if the pointer exits the top page boundaries.
  * **Element click hooks**: Attaches triggers to specific class or ID selectors.
* **🛡️ Smart Frequency Capping**
  * Display limits: Show once per session, once per user, or every X days.
  * Targeting limits: Filter by guest status, logged-in user role, page URL matching, or custom JavaScript check callbacks.
* **🧪 A/B Testing Engine**
  * Split testing: Define multiple variants with custom weighted distributions.
  * Assignment sticky: Caches selected variations in local storage for session consistency.
  * Performance charts: Logs CTR and conversion rates automatically.
* **🔒 Accessibility & UI Polish**
  * Fully ARIA compliant: Handles `role="dialog"`, `aria-modal="true"`, focus-trapping inside modals, and background scroll locking.
  * Keyboard support: Binds `Escape` key closes.
  * GPU Accelerated animations: Spring, slide-up, slide-down, bounce, and scale entries.
  * Close delays: Delay close button visibility to ensure readability before dismissal.

---

## 🖥️ visual sandbox dashboard

The system contains an interactive dashboard playground that matches premium SaaS layouts. It lets developers adjust configurations in real time, view stats, simulate scroll/exit intent triggers, configure split testing weights, edit JSON, and review runtime engine logs.

![PopupPulse Dashboard Playground](./public/screenshots/dashboard.png)

---

## 📁 Repository Structure

```text
├── index.html              # visual sandbox dashboard page
├── package.json            # Vite configuration and script details
├── tsconfig.json           # strict TypeScript environment settings
├── vite.config.ts          # bundler rules
├── screenshots/            # markdown screenshot assets
├── src/
│   ├── main.ts             # dashboard visual controller
│   ├── style.css           # dashboard layout and styling
│   └── library/            # Reusable Core Popup Library (0 dependencies)
│       ├── types.ts        # TypeScript schemas and data models
│       ├── PopupEngine.ts  # central rules orchestrator
│       ├── PopupRenderer.ts# HTML layout generator
│       ├── PopupTimer.ts   # ticker and auto-close scheduler
│       ├── PopupQueue.ts   # popup scheduler (prevents overlaps)
│       ├── ABTestEngine.ts # variant distribution engine
│       ├── Analytics.ts    # event tracker & database helper
│       └── themes.css      # 11 themes (Neon, Luxury, Glassmorphic, Black Friday, etc.)
```

---

## 🚀 Quick Start

### 1. Installation
Install project dependencies:
```bash
npm install
```

### 2. Start Local Sandbox
Launch the Vite development server:
```bash
npm run dev
```
Open **[http://localhost:5173/](http://localhost:5173/)** to preview template customizers and simulators.

### 3. Compile for Production
Compile the reusable library and dashboard into optimized distribution assets:
```bash
npm run build
```
This generates static files inside the `dist/` directory.

---

## 📖 Developer API Usage

```typescript
import { PopupEngine } from './library/PopupEngine';

const engine = new PopupEngine();

// 1. Register a standard scroll-triggered coupon code dialog
engine.registerPopup({
  id: 'spring-offer-2026',
  type: 'coupon',
  theme: 'glassmorphism',
  title: 'Unlock Your $20 Welcome Credit',
  subtitle: 'Copy the discount code and use it on any developer plan.',
  coupon: {
    code: 'PULSE20',
    successMessage: 'Welcome coupon copied to clipboard!'
  },
  countdown: {
    duration: 180,
    label: 'Deal expires in:'
  },
  trigger: 'scroll',
  triggerValue: 30, // Show once they scroll down 30%
  frequency: 'once-session',
  dismissBehavior: 'all'
});

// 2. Register an A/B Split Test Campaign
engine.registerABTest({
  experimentId: 'headline-test',
  variants: [
    {
      id: 'var-A',
      variantName: 'Variant A',
      type: 'modal',
      theme: 'modern',
      title: 'Get Started for Free Today!',
      cta: { text: 'Create Free Account', url: '/signup' }
    },
    {
      id: 'var-B',
      variantName: 'Variant B',
      type: 'modal',
      theme: 'luxury',
      title: 'Unlock Premium SaaS Features',
      cta: { text: 'Upgrade Now', url: '/pricing' }
    }
  ],
  weights: [50, 50] // Equal 50/50 probability distribution
});
```

---

## 🛠️ Complete JSON Configuration Reference

Every popup is managed through a clean configuration schema:

| Attribute | Data Type | Default Value | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | **Required** | Unique identifier for frequency tracking and analytics. |
| `type` | `'bar' \| 'modal' \| 'toast' \| ...` | **Required** | Visual layout template (10 available options). |
| `theme` | `'modern' \| 'minimal' \| 'luxury' \| ...` | `'modern'` | Visual color themes (11 options). |
| `animation` | `'scale' \| 'slide' \| 'bounce' \| ...` | `'fade'` | Entrance animation behavior. |
| `autoShowDelay` | `number` | `0` | Delay in seconds before triggering after rules are met. |
| `autoCloseDelay` | `number` | `undefined` | Auto-dismisses the popup after X seconds (shows progress bar). |
| `closeButtonDelay`| `number` | `0` | Delay close button visibility for X seconds to ensure readability. |
| `trigger` | `'immediate' \| 'scroll' \| 'exit-intent' \| ...`| `'immediate'` | Trigger type rule. |
| `triggerValue` | `number \| string` | `undefined` | Associated value (e.g. scroll percent, inactivity seconds). |
| `frequency` | `'always' \| 'once-session' \| 'once-user' \| ...`| `'always'` | Capping limit constraint. |
| `overlay` | `boolean` | `false` | Shows a semi-transparent background backdrop overlay. |
| `dismissBehavior` | `'esc' \| 'click-outside' \| 'all' \| 'none'`| `'all'` | Controls overlay click/Escape keyboard dismissal rules. |
