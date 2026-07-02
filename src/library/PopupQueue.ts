import type { PopupConfig } from './types';

export class PopupQueue {
  private queue: { config: PopupConfig; triggerFn: () => void }[] = [];
  private activePopup: PopupConfig | null = null;
  private onActiveChanged?: (active: PopupConfig | null) => void;

  constructor(onActiveChanged?: (active: PopupConfig | null) => void) {
    this.onActiveChanged = onActiveChanged;
  }

  /**
   * Enqueue a popup to be shown. If no popup is active, it triggers immediately.
   */
  public enqueue(config: PopupConfig, triggerFn: () => void) {
    // If it's already active, don't enqueue it again
    if (this.activePopup && this.activePopup.id === config.id) return;
    
    // If already in queue, don't duplicate
    if (this.queue.some(item => item.config.id === config.id)) return;

    this.queue.push({ config, triggerFn });
    this.processQueue();
  }

  /**
   * Set active popup. When set to null, it automatically triggers the next popup in queue.
   */
  public setActive(config: PopupConfig | null) {
    this.activePopup = config;
    if (this.onActiveChanged) {
      this.onActiveChanged(config);
    }
    if (config === null) {
      this.processQueue();
    }
  }

  /**
   * Get the currently active popup config.
   */
  public getActive(): PopupConfig | null {
    return this.activePopup;
  }

  /**
   * Get list of configs currently in the queue.
   */
  public getQueue(): PopupConfig[] {
    return this.queue.map(item => item.config);
  }

  /**
   * Remove a popup from the queue.
   */
  public remove(id: string) {
    this.queue = this.queue.filter(item => item.config.id !== id);
  }

  /**
   * Clear the entire queue and clear active popup.
   */
  public clear() {
    this.queue = [];
    this.setActive(null);
  }

  private processQueue() {
    if (this.activePopup) return; // Wait until current popup closes
    if (this.queue.length === 0) return;

    const next = this.queue.shift();
    if (next) {
      this.setActive(next.config);
      next.triggerFn();
    }
  }
}
