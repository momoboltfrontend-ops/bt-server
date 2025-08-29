import { cache } from '../../utils/cache';
import { Category, City } from '../../types';
import { Logger } from '../../utils/logger';

export class CitiesCacheCacheManagement {
  private logger = new Logger('CitiesCacheManagement');
  private readonly TTL = 35 * 24 * 60 * 60; // 35 days
  private readonly TAGS = ['cities'];

  // Cache keys
  private readonly KEYS = {
    ALL: 'cities:all',
  };

  /**
   * Get all categories from cache
   */
  getAll(): City[] | null {
    return cache.get<City[]>(this.KEYS.ALL);
  }

  /**
   * Set all categories in cache
   */
  setAll(cities: City[]): void {
    cache.set(this.KEYS.ALL, cities, {  
      ttl: this.TTL,
      tags: this.TAGS
    });

    this.logger.debug(`Cached ${cities.length} cities`);
  }


  /**
   * Warm up cache with fresh data
   */

}

// Singleton instance
export const citiesCache = new CitiesCacheCacheManagement();