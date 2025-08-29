import { cache } from '../../utils/cache';
import { Admin, AdminWithoutPassword, Category, City } from '../../types';
import { Logger } from '../../utils/logger';

export class AdminsCacheCacheManagement {
  private logger = new Logger('AdminsCacheManagement');
  private readonly TTL = 35 * 24 * 60 * 60; // 35 days
  private readonly TAGS = ['admins'];

  // Cache keys
  private readonly KEYS = {
    ALL: 'admins:all',
  };

  /**
   * Get all admins from cache
   */
  getAll(): AdminWithoutPassword[] | null {
    console.log("get admins from cache")
    return cache.get<AdminWithoutPassword[]>(this.KEYS.ALL);
  }

  /**
   * Set all admins in cache
   */
  setAll(admins: AdminWithoutPassword[]): void {
    console.log("set admins in cache")
    cache.set(this.KEYS.ALL, admins, {  
      ttl: this.TTL,
      tags: this.TAGS
    });

    this.logger.debug(`Cached ${admins.length} admins`);
  }

  /**
   * Invalidate all admins cache
   */
  invalidate(): void {
    cache.delete(this.KEYS.ALL);
    this.logger.debug('Invalidated all admins cache');
  }
}

// Singleton instance
export const adminsCache = new AdminsCacheCacheManagement();
