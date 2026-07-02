import type { AnalyticsEvent, AnalyticsSummary } from './types';

export type AnalyticsHook = (event: AnalyticsEvent) => void;

export class Analytics {
  private static STORAGE_KEY = 'ep-analytics-events';
  private static hooks: Set<AnalyticsHook> = new Set();

  /**
   * Register a callback hook for analytics events.
   */
  public static registerHook(hook: AnalyticsHook) {
    this.hooks.add(hook);
  }

  /**
   * Unregister a callback hook.
   */
  public static unregisterHook(hook: AnalyticsHook) {
    this.hooks.delete(hook);
  }

  /**
   * Record a new event.
   */
  public static record(
    popupId: string,
    type: AnalyticsEvent['type'],
    variantName?: string,
    experimentId?: string
  ) {
    const event: AnalyticsEvent = {
      popupId,
      type,
      variantName,
      experimentId,
      timestamp: Date.now()
    };

    const events = this.getAllEvents();
    events.push(event);
    
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(events));
    } catch (e) {
      console.warn("Storage quota exceeded or storage unavailable for analytics", e);
    }

    // Fire hooks
    this.hooks.forEach(hook => {
      try {
        hook(event);
      } catch (err) {
        console.error("Error in analytics hook:", err);
      }
    });
  }

  /**
   * Get all recorded events.
   */
  public static getAllEvents(): AnalyticsEvent[] {
    const raw = localStorage.getItem(this.STORAGE_KEY);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }

  /**
   * Clear all recorded events.
   */
  public static clearEvents() {
    localStorage.removeItem(this.STORAGE_KEY);
  }

  /**
   * Get summary statistics for all popups or a specific popup.
   */
  public static getSummary(popupId?: string): AnalyticsSummary[] {
    const events = this.getAllEvents();
    const groups: { [id: string]: AnalyticsEvent[] } = {};

    // Group events by popupId
    events.forEach(evt => {
      const id = evt.popupId;
      if (!groups[id]) groups[id] = [];
      groups[id].push(evt);
    });

    const summaries: AnalyticsSummary[] = [];

    const idsToSummarize = popupId ? [popupId] : Object.keys(groups);

    idsToSummarize.forEach(id => {
      const pEvents = groups[id] || [];
      let views = 0;
      let clicks = 0;
      let conversions = 0;
      let dismissals = 0;

      pEvents.forEach(evt => {
        if (evt.type === 'view') views++;
        else if (evt.type === 'click_cta' || evt.type === 'click_secondary') clicks++;
        else if (evt.type === 'convert') conversions++;
        else if (evt.type === 'close') dismissals++;
      });

      const ctr = views > 0 ? (clicks / views) * 100 : 0;
      const conversionRate = views > 0 ? (conversions / views) * 100 : 0;

      summaries.push({
        popupId: id,
        views,
        clicks,
        conversions,
        dismissals,
        ctr: parseFloat(ctr.toFixed(1)),
        conversionRate: parseFloat(conversionRate.toFixed(1))
      });
    });

    return summaries;
  }
}
