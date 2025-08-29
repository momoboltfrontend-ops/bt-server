import { cache } from '../../utils/cache';
import { Category } from '../../types';
import { Logger } from '../../utils/logger';

export class CategoriesCacheManagement {
  private logger = new Logger('CategoriesCacheManagement');
  private readonly TTL = 35 * 24 * 60 * 60; // 35 days
  private readonly TAGS = ['categories'];

  // Cache keys
  private readonly KEYS = {
    ALL: 'categories:all',
    BY_ID: (id: string) => `categories:id:${id}`,
    BY_NAME: (name: string) => `categories:name:${name}`,
    COUNT: 'categories:count',
    WITH_PRODUCTS: 'categories:with_products',
    PUBLIC: 'categories:public'
  };

  /**
   * Get all categories from cache
   */
  getAll(): Category[] | null {
    return cache.get<Category[]>(this.KEYS.ALL);
  }

  /**
   * Set all categories in cache
   */
  setAll(categories: Category[]): void {
    cache.set(this.KEYS.ALL, categories, {
      ttl: this.TTL,
      tags: this.TAGS
    });

    // Also cache individual categories
    // categories.forEach(category => {
    //   this.setById(category.id, category);
    //   this.setByName(category.name, category);
    // });

    this.logger.debug(`Cached ${categories.length} categories`);
  }

  /**
   * Get category by ID from cache
   */
  getById(id: string): Category | null {
    return cache.get<Category>(this.KEYS.BY_ID(id));
  }

  /**
   * Set category by ID in cache
   */
  setById(id: string, category: Category): void {
    cache.set(this.KEYS.BY_ID(id), category, {
      ttl: this.TTL,
      tags: [...this.TAGS, `category:${id}`]
    });
  }

  deleteById(id: string): void {
    cache.delete(this.KEYS.BY_ID(id));
    cache.invalidateByTag(`category:${id}`);
    this.logger.debug(`Deleted category cache: ${id}`);
  }

  /**
   * Get category by name from cache
   */
  getByName(name: string): Category | null {
    return cache.get<Category>(this.KEYS.BY_NAME(name));
  }

  /**
   * Set category by name in cache
   */
  setByName(name: string, category: Category): void {
    cache.set(this.KEYS.BY_NAME(name), category, {
      ttl: this.TTL,
      tags: [...this.TAGS, `category:${category.id}`]
    });
  }

  /**
   * Get categories count from cache
   */
  getCount(): number | null {
    return cache.get<number>(this.KEYS.COUNT);
  }

  /**
   * Set categories count in cache
   */
  setCount(count: number): void {
    cache.set(this.KEYS.COUNT, count, {
      ttl: this.TTL,
      tags: this.TAGS
    });
  }

  /**
   * Get categories with products from cache
   */
  getWithProducts(): Category[] | null {
    return cache.get<Category[]>(this.KEYS.WITH_PRODUCTS);
  }

  /**
   * Set categories with products in cache
   */
  setWithProducts(categories: Category[]): void {
    cache.set(this.KEYS.WITH_PRODUCTS, categories, {
      ttl: this.TTL,
      tags: [...this.TAGS, 'products']
    });
  }

  /**
   * Get public categories (for customers) from cache
   */
  getPublic(): Category[] | null {
    return cache.get<Category[]>(this.KEYS.PUBLIC);
  }

  /**
   * Set public categories in cache
   */
  setPublic(categories: Category[]): void {
    cache.set(this.KEYS.PUBLIC, categories, {
      ttl: this.TTL,
      tags: [...this.TAGS, 'products', 'public']
    });
  }

  /**
   * Invalidate specific category
   */
    invalidateCategory(id: string, name?: string): void {
      cache.delete(this.KEYS.BY_ID(id));
      if (name) {
        cache.delete(this.KEYS.BY_NAME(name));
      }
      cache.invalidateByTag(`category:${id}`);
      this.logger.debug(`Invalidated category cache: ${id}`);
    }


  /**
   * Invalidate category by name
   */
  invalidateCategoryByName(name: string): void {
    cache.delete(this.KEYS.BY_NAME(name));
    this.invalidateAll();
  }

  /**
   * Invalidate all categories cache
   */

  invalidateAll(): void {
    cache.invalidateByTag('categories');
    this.logger.debug('Invalidated all categories cache');
  }

  /**
   * Invalidate when products change (affects public categories)
   */
  invalidateOnProductChange(): void {
    cache.delete(this.KEYS.PUBLIC);
    cache.delete(this.KEYS.WITH_PRODUCTS);
    cache.invalidateByTag('products');
    this.logger.debug('Invalidated categories cache due to product changes');
  }

  /**
   * Warm up cache with fresh data
   */
  async warmUp(fetchFunction: () => Promise<Category[]>): Promise<void> {
    try {
      const categories = await fetchFunction();
      this.setAll(categories);
      this.setCount(categories.length);
      this.logger.info(`Cache warmed up with ${categories.length} categories`);
    } catch (error) {
      this.logger.error('Failed to warm up categories cache:', error);
    }
  }

  /**
   * Get cache statistics for categories
   */
  getStats(): {
    totalKeys: number;
    categoryKeys: string[];
    hitRate: number;
  } {
    const allKeys = cache.getKeys();
    const categoryKeys = allKeys.filter(key => key.startsWith('categories:'));
    const stats = cache.getStats();

    return {
      totalKeys: categoryKeys.length,
      categoryKeys,
      hitRate: stats.hitRate
    };
  }

  /**
   * Refresh category cache TTL
   */
  refreshTTL(id?: string): void {
    if (id) {
      cache.refresh(this.KEYS.BY_ID(id), this.TTL);
    } else {
      cache.refresh(this.KEYS.ALL, this.TTL);
      cache.refresh(this.KEYS.COUNT, this.TTL);
      cache.refresh(this.KEYS.WITH_PRODUCTS, this.TTL);
      cache.refresh(this.KEYS.PUBLIC, this.TTL);
    }
  }

  /**
   * Get or set pattern for categories
   */
  async getOrSetAll(fetchFunction: () => Promise<Category[]>): Promise<Category[]> {
    return cache.getOrSet(
      this.KEYS.ALL,
      fetchFunction,
      {
        ttl: this.TTL,
        tags: this.TAGS
      }
    );
  }

  /**
   * Get or set pattern for category by ID
   */
  async getOrSetById(
    id: string, 
    fetchFunction: () => Promise<Category | null>
  ): Promise<Category | null> {
    return cache.getOrSet(
      this.KEYS.BY_ID(id),
      fetchFunction,
      {
        ttl: this.TTL,
        tags: [...this.TAGS, `category:${id}`]
      }
    );
  }

  /**
   * Batch operations for multiple categories
   */
  getMultipleById(ids: string[]): Map<string, Category | null> {
    const keys = ids.map(id => this.KEYS.BY_ID(id));
    return cache.mget<Category>(keys);
  }

  setMultiple(categories: Category[]): void {
    const items = new Map();

    categories.forEach(category => {
      items.set(this.KEYS.BY_ID(category.id), {
        data: category,
        options: {
          ttl: this.TTL,
          tags: [...this.TAGS, `category:${category.id}`]
        }
      });
      
      items.set(this.KEYS.BY_NAME(category.name), {
        data: category,
        options: {
          ttl: this.TTL,
          tags: [...this.TAGS, `category:${category.id}`]
        }
      });
    });

    cache.mset(items);
    this.logger.debug(`Batch cached ${categories.length} categories`);
  }
}

// Singleton instance
export const categoriesCache = new CategoriesCacheManagement();