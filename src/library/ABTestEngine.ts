import type { PopupConfig, ABTestConfig } from './types';

export class ABTestEngine {
  /**
   * Determine which variant of an experiment to show a user.
   * Variant choices are cached in localStorage to ensure user consistency.
   */
  public static selectVariant(config: ABTestConfig): PopupConfig {
    const storageKey = `ep-variant-${config.experimentId}`;
    const cachedVariantId = localStorage.getItem(storageKey);

    if (cachedVariantId) {
      const cachedVariant = config.variants.find(v => v.id === cachedVariantId);
      if (cachedVariant) {
        return {
          ...cachedVariant,
          id: config.experimentId, // Map back to experimentId as the active popup ID
          variantName: cachedVariant.variantName || cachedVariant.id
        };
      }
    }

    // Select variant using weighted distribution
    const selected = this.getRandomWeightedVariant(config.variants, config.weights);
    localStorage.setItem(storageKey, selected.id);
    
    return {
      ...selected,
      id: config.experimentId, // Map back to experimentId as the active popup ID
      variantName: selected.variantName || selected.id
    };
  }

  private static getRandomWeightedVariant(variants: PopupConfig[], weights?: number[]): PopupConfig {
    if (variants.length === 0) {
      throw new Error("Cannot select variant from empty list");
    }

    // Default to equal weights if none provided or length mismatch
    const w = (weights && weights.length === variants.length) 
      ? weights 
      : variants.map(() => 1);

    const sum = w.reduce((a, b) => a + b, 0);
    const rand = Math.random() * sum;

    let cumulativeWeight = 0;
    for (let i = 0; i < variants.length; i++) {
      cumulativeWeight += w[i];
      if (rand <= cumulativeWeight) {
        return variants[i];
      }
    }

    return variants[variants.length - 1];
  }

  /**
   * Clear the cached variant selection for testing
   */
  public static clearCache(experimentId: string) {
    localStorage.removeItem(`ep-variant-${experimentId}`);
  }
}
