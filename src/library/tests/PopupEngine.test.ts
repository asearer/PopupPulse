import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PopupEngine } from '../PopupEngine';
import { ABTestEngine } from '../ABTestEngine';
import type { PopupConfig, ABTestConfig } from '../types';

describe('PopupPulse Core Library Tests', () => {
  let engine: PopupEngine;

  beforeEach(() => {
    // Clear storage keys before each test run
    localStorage.clear();
    sessionStorage.clear();
    
    // Clear DOM body
    document.body.innerHTML = '';
    
    // Instantiate new engine
    engine = new PopupEngine();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Frequency Capping Logic', () => {
    it('should respect "always" frequency limit rules', () => {
      const config: PopupConfig = {
        id: 'test-always',
        type: 'modal',
        frequency: 'always',
        trigger: 'immediate'
      };

      // Since registerPopup evaluates conditions, let's spy on console.log
      const logSpy = vi.spyOn(console, 'log');
      
      // Register multiple times
      engine.registerPopup(config);
      engine.registerPopup(config);
      
      // Verification: Should not be blocked due to frequency capping
      const cappedLogs = logSpy.mock.calls.filter(call => 
        call[0] && call[0].includes('Blocked popup test-always due to frequency capping')
      );
      expect(cappedLogs.length).toBe(0);
    });

    it('should respect "once-session" frequency limits', () => {
      const config: PopupConfig = {
        id: 'test-session',
        type: 'modal',
        frequency: 'once-session',
        trigger: 'immediate'
      };

      const logSpy = vi.spyOn(console, 'log');

      // 1. First trigger
      engine.registerPopup(config);
      
      // Mark it as shown in sessionStorage (simulating engine recording completion)
      sessionStorage.setItem('ep-session-shown-test-session', 'true');

      // 2. Second trigger in same session
      engine.registerPopup(config);

      const cappedLogs = logSpy.mock.calls.filter(call => 
        call[0] && call[0].includes('Blocked popup test-session due to frequency capping')
      );
      expect(cappedLogs.length).toBe(1);
    });

    it('should respect "once-user" frequency limits', () => {
      const config: PopupConfig = {
        id: 'test-user',
        type: 'modal',
        frequency: 'once-user',
        trigger: 'immediate'
      };

      const logSpy = vi.spyOn(console, 'log');

      // First run
      engine.registerPopup(config);
      
      // Mark shown
      localStorage.setItem('ep-user-shown-test-user', 'true');

      // Second run
      engine.registerPopup(config);

      const cappedLogs = logSpy.mock.calls.filter(call => 
        call[0] && call[0].includes('Blocked popup test-user due to frequency capping')
      );
      expect(cappedLogs.length).toBe(1);
    });

    it('should respect "every-x-days" frequency limits', () => {
      const config: PopupConfig = {
        id: 'test-days',
        type: 'modal',
        frequency: 'every-x-days',
        frequencyDays: 3,
        trigger: 'immediate'
      };

      const logSpy = vi.spyOn(console, 'log');

      // Shown 1 day ago (blocked since limit is 3 days)
      const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
      localStorage.setItem('ep-last-shown-test-days', oneDayAgo.toString());
      engine.registerPopup(config);

      // Shown 4 days ago (should pass check)
      const fourDaysAgo = Date.now() - (4 * 24 * 60 * 60 * 1000);
      localStorage.setItem('ep-last-shown-test-days', fourDaysAgo.toString());
      engine.registerPopup(config);

      const cappedLogs = logSpy.mock.calls.filter(call => 
        call[0] && call[0].includes('Blocked popup test-days due to frequency capping')
      );
      // Only the first one (one day ago) should be blocked
      expect(cappedLogs.length).toBe(1);
    });
  });

  describe('Advanced Targeting Rules', () => {
    it('should filter by device desktop vs mobile', () => {
      const mobileConfig: PopupConfig = {
        id: 'mobile-promo',
        type: 'modal',
        trigger: 'immediate',
        targeting: { device: 'mobile' }
      };

      const desktopConfig: PopupConfig = {
        id: 'desktop-promo',
        type: 'modal',
        trigger: 'immediate',
        targeting: { device: 'desktop' }
      };

      const logSpy = vi.spyOn(console, 'log');

      // Mock mobile viewport width
      vi.stubGlobal('innerWidth', 375);
      
      engine.registerPopup(mobileConfig);   // should pass
      engine.registerPopup(desktopConfig);  // should be blocked

      let desktopBlocked = logSpy.mock.calls.some(call => 
        call[0] && call[0].includes('Blocked popup desktop-promo due to targeting rules')
      );
      let mobileBlocked = logSpy.mock.calls.some(call => 
        call[0] && call[0].includes('Blocked popup mobile-promo due to targeting rules')
      );
      
      expect(desktopBlocked).toBe(true);
      expect(mobileBlocked).toBe(false);

      // Reset logs and mock desktop viewport width
      logSpy.mockClear();
      vi.stubGlobal('innerWidth', 1440);

      engine.registerPopup(mobileConfig);   // should be blocked
      engine.registerPopup(desktopConfig);  // should pass

      desktopBlocked = logSpy.mock.calls.some(call => 
        call[0] && call[0].includes('Blocked popup desktop-promo due to targeting rules')
      );
      mobileBlocked = logSpy.mock.calls.some(call => 
        call[0] && call[0].includes('Blocked popup mobile-promo due to targeting rules')
      );

      expect(desktopBlocked).toBe(false);
      expect(mobileBlocked).toBe(true);
    });

    it('should target by referrer pattern', () => {
      const config: PopupConfig = {
        id: 'ref-promo',
        type: 'modal',
        trigger: 'immediate',
        targeting: { referrer: 'google.com' }
      };

      const logSpy = vi.spyOn(console, 'log');

      // Mock document.referrer
      vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://www.google.com/search?q=popuppulse');
      engine.registerPopup(config); // passes

      // Mock non-matching referrer
      vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://bing.com');
      engine.registerPopup(config); // blocked

      const blockedCount = logSpy.mock.calls.filter(call => 
        call[0] && call[0].includes('Blocked popup ref-promo due to targeting rules')
      ).length;

      expect(blockedCount).toBe(1);
    });

    it('should target by UTM query parameters', () => {
      const config: PopupConfig = {
        id: 'utm-promo',
        type: 'modal',
        trigger: 'immediate',
        targeting: {
          utm: {
            utm_source: 'newsletter',
            utm_campaign: 'spring'
          }
        }
      };

      const logSpy = vi.spyOn(console, 'log');

      // 1. Mock URL query parameter matches exactly
      vi.stubGlobal('location', { search: '?utm_source=newsletter&utm_campaign=spring' });
      engine.registerPopup(config); // passes

      // 2. Mock missing parameter
      vi.stubGlobal('location', { search: '?utm_source=newsletter' });
      engine.registerPopup(config); // blocked

      // 3. Mock mismatch parameter value
      vi.stubGlobal('location', { search: '?utm_source=newsletter&utm_campaign=summer' });
      engine.registerPopup(config); // blocked

      const blockedCount = logSpy.mock.calls.filter(call => 
        call[0] && call[0].includes('Blocked popup utm-promo due to targeting rules')
      ).length;

      expect(blockedCount).toBe(2);
    });
  });

  describe('A/B Split Test Select Engine', () => {
    it('should select variant based on weighted selection and cache assignment', () => {
      const abConfig: ABTestConfig = {
        experimentId: 'test-ab-exp',
        variants: [
          { id: 'var-A', variantName: 'Variant A', type: 'modal' },
          { id: 'var-B', variantName: 'Variant B', type: 'modal' }
        ],
        weights: [100, 0] // Force Variant A
      };

      // Select variant
      const selected = ABTestEngine.selectVariant(abConfig);
      expect(selected.variantName).toBe('Variant A');
      
      // Ensure cached variant is assigned in localStorage
      const cached = localStorage.getItem('ep-variant-test-ab-exp');
      expect(cached).toBe('var-A');
      
      // Change weights to force Variant B, but since it is cached it should still resolve to Variant A
      const updatedConfig: ABTestConfig = {
        experimentId: 'test-ab-exp',
        variants: [
          { id: 'var-A', variantName: 'Variant A', type: 'modal' },
          { id: 'var-B', variantName: 'Variant B', type: 'modal' }
        ],
        weights: [0, 100] // Force Variant B
      };

      const reSelected = ABTestEngine.selectVariant(updatedConfig);
      expect(reSelected.variantName).toBe('Variant A'); // Cached!
      
      // Clear cache and select again
      ABTestEngine.clearCache('test-ab-exp');
      const freshSelected = ABTestEngine.selectVariant(updatedConfig);
      expect(freshSelected.variantName).toBe('Variant B'); // Selects fresh weight
    });
  });

  describe('GDPR & Callback Lead Features', () => {
    it('should block cookie-consent popup if choice is already cached in localStorage', () => {
      const config: PopupConfig = {
        id: 'privacy-banner',
        type: 'cookie-consent',
        trigger: 'immediate'
      };

      const logSpy = vi.spyOn(console, 'log');

      // Not consented yet
      engine.registerPopup(config);
      
      // Consented
      localStorage.setItem('ep-cookie-consent', 'accepted');
      engine.registerPopup(config);

      const blockedLogs = logSpy.mock.calls.filter(call => 
        call[0] && call[0].includes('Blocked cookie-consent popup privacy-banner as preference is already cached')
      );
      expect(blockedLogs.length).toBe(1);
    });
  });
});
