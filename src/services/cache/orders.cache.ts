import { cache } from '../../utils/cache';
import { Order } from '../../types';
import { Logger } from '../../utils/logger';

// نموذج خفيف للطلبية (للقوائم)
interface OrderSummary {
  id: string;
  customer_name: string;
  city_id: string;
  products_price: string;
  delivery_fee: string;
  status: string;
  phone_primary: string;
  phone_secondary?: string;
  created_at: string;
  delivered_at?: string;
  cancelled_at?: string;
  products_count: number; // عدد المنتجات في الطلبية
  city_name?: string; // اسم المدينة (من join)
}

// نموذج كامل للطلبية (للتفاصيل)
interface OrderDetails extends OrderSummary {
  order_items: Array<{
    id: string;
    product_id: string;
    name: string;
    description?: string;
    quantity: number;
    price: string;
    unit_price?: string;
    mainImage?: string;
  }>;
}

export class ordersCacheManagement {
  private logger = new Logger('ordersCacheManagement');
  private readonly TTL = {
    SUMMARY: 15 * 60 * 1000,    // 15 دقيقة للقوائم (بالميلي ثانية)
    DETAILS: 30 * 60 * 1000,    // 30 دقيقة للتفاصيل
    LISTS: 10 * 60 * 1000,      // 10 دقائق للقوائم المحسوبة مسبقاً
  };
  private readonly TAGS = ['orders'];

  // مؤشرات الأداء المحلية
  private performanceMetrics = {
    smartUpdates: 0,
    smartAdds: 0,
    smartDeletes: 0,
    cacheHits: 0,
    cacheMisses: 0,
    preloadOperations: 0,
    lastPreloadTime: 0,
    operationTimes: [] as number[],
  };
  
  /**
   * تسجيل عملية cache hit
   */
  private recordCacheHit(): void {
    this.performanceMetrics.cacheHits++;
  }
  
  /**
   * تسجيل عملية cache miss
   */
  private recordCacheMiss(): void {
    this.performanceMetrics.cacheMisses++;
  }
  
  /**
   * قياس وقت العملية
   */
  private measureOperation<T>(operation: () => T, operationType: string): T {
    const startTime = Date.now();
    try {
      const result = operation();
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      this.performanceMetrics.operationTimes.push(duration);
      // الاحتفاظ بآخر 100 عملية فقط
      if (this.performanceMetrics.operationTimes.length > 100) {
        this.performanceMetrics.operationTimes = this.performanceMetrics.operationTimes.slice(-100);
      }
      
      if (duration > 50) { // تحذير إذا كانت العملية أبطأ من 50ms
        this.logger.warn(`Slow cache operation: ${operationType} took ${duration}ms`);
      }
      
      return result;
    } catch (error) {
      const endTime = Date.now();
      this.logger.error(`Cache operation failed: ${operationType} in ${endTime - startTime}ms`, error);
      throw error;
    }
  }

  // Cache keys محسنة
  private readonly KEYS = {
    // الطلبيات الكاملة (مع التفاصيل)
    DETAILS: (id: string) => `order:details:${id}`,
    
    // الطلبيات الخفيفة (للقوائم)
    SUMMARY: (id: string) => `order:summary:${id}`,
    
    // قوائم IDs حسب الحالة مع البيانات الأساسية
    BY_STATUS: (status: string) => `orders:list:status:${status}`,
    
    // قوائم IDs حسب المدينة
    BY_CITY: (cityId: string) => `orders:list:city:${cityId}`,
    
    // قوائم IDs حسب المنتج
    BY_PRODUCT: (productId: string) => `orders:list:product:${productId}`,
    
    // إحصائيات سريعة
    STATS: (status: string) => `orders:stats:${status}`,
    
    // الطلبيات الأحدث
    RECENT: 'recent_orders',
  
  // البحث في الطلبيات
  SEARCH: (query: string) => `orders:search:${Buffer.from(query).toString('base64')}`,
  
  // الطلبيات الشائعة (الأكثر طلباً)
  POPULAR: 'orders:popular',
  
  // إحصائيات سريعة شاملة
  QUICK_STATS: 'orders:quick_stats',
};

  // ========== SMART CACHE MANAGEMENT ==========
  
  /**
   * تحديث ذكي للـ cache بدلاً من الحذف الشامل
   */
  smartUpdate(orderId: string, newData: OrderSummary, oldData?: OrderSummary): void {
    this.measureOperation(() => {
      // تحديث الملخص
      this.setOrderSummary(newData);
      
      // إذا تغيرت الحالة، نحدث قوائم الحالات
      if (oldData && oldData.status !== newData.status) {
        this.updateStatusLists(oldData.status, newData.status, newData);
      }
      
      // إذا تغيرت المدينة، نحدث قوائم المدن
      if (oldData && oldData.city_id !== newData.city_id) {
        this.updateCityLists(oldData.city_id, newData.city_id, newData);
      }
      
      // تحديث الإحصائيات السريعة
      this.updateQuickStats(newData, oldData);
      
      this.performanceMetrics.smartUpdates++;
      this.logger.debug(`Smart cache update completed for order: ${orderId}`);
    }, 'smartUpdate');
  }
  
  /**
   * إضافة طلبية جديدة للـ cache بشكل ذكي
   */
  smartAdd(orderData: OrderSummary): void {
    this.measureOperation(() => {
      // إضافة الملخص
      this.setOrderSummary(orderData);
      
      // إضافة للقوائم المناسبة
      this.addToStatusList(orderData.status, orderData);
      this.addToCityList(orderData.city_id, orderData);
      
      // تحديث الطلبيات الحديثة
      this.addToRecentOrders(orderData);
      
      // تحديث الإحصائيات
      this.incrementStats(orderData.status, parseFloat(orderData.products_price) + parseFloat(orderData.delivery_fee));
      
      this.performanceMetrics.smartAdds++;
      this.logger.debug(`Smart cache add completed for order: ${orderData.id}`);
    }, 'smartAdd');
  }
  
  /**
   * حذف ذكي للطلبية من الـ cache
   */
  smartDelete(orderId: string, orderData: OrderSummary): void {
    this.measureOperation(() => {
      // حذف من جميع الكاشات الفردية
      this.deleteOrder(orderId);
      
      // حذف من القوائم
      this.removeFromStatusList(orderData.status, orderId);
      this.removeFromCityList(orderData.city_id, orderId);
      
      // حذف من الطلبيات الحديثة
      this.removeFromRecentOrders(orderId);
      
      // تحديث الإحصائيات
      this.decrementStats(orderData.status, parseFloat(orderData.products_price) + parseFloat(orderData.delivery_fee));
      
      this.performanceMetrics.smartDeletes++;
      this.logger.debug(`Smart cache delete completed for order: ${orderId}`);
    }, 'smartDelete');
  }

  // ========== SUMMARY CACHE (للقوائم - فائق السرعة) ==========
  
  /**
   * جلب ملخص الطلبية (للقوائم)
   */
  getOrderSummary(id: string): OrderSummary | null {
    const summary = cache.get<OrderSummary>(this.KEYS.SUMMARY(id));
    if (summary) {
      this.recordCacheHit();
      this.logger.debug(`Summary cache hit for order: ${id}`);
    } else {
      this.recordCacheMiss();
    }
    return summary;
  }

    

  /**
   * حفظ ملخص الطلبية
   */
  setOrderSummary(summary: OrderSummary): void {
    cache.set(this.KEYS.SUMMARY(summary.id), summary, {
      ttl: this.TTL.SUMMARY,
      tags: [...this.TAGS, `order:${summary.id}`, 'summary', `status:${summary.status}`],
    });
    this.logger.debug(`Cached summary for order: ${summary.id}`);
  }

  /**
   * جلب عدة ملخصات للطلبيات
   */
  getOrdersSummaries(ids: string[]): (OrderSummary | null)[] {
    return ids.map(id => this.getOrderSummary(id));
  }

  /**
   * حفظ عدة ملخصات
   */
  setOrdersSummaries(summaries: OrderSummary[]): void {
    summaries.forEach(summary => this.setOrderSummary(summary));
    this.logger.debug(`Cached ${summaries.length} order summaries`);
  }

  // ========== DETAILS CACHE (للتفاصيل الكاملة) ==========
  
  /**
   * جلب تفاصيل الطلبية الكاملة
   */
  getOrderDetails(id: string): OrderDetails | null {
    const details = cache.get<OrderDetails>(this.KEYS.DETAILS(id));
    if (details) {
      this.logger.debug(`Details cache hit for order: ${id}`);
    }
    return details;
  }

  /**
   * حفظ تفاصيل الطلبية الكاملة
   */
  setOrderDetails(details: OrderDetails): void {
    cache.set(this.KEYS.DETAILS(details.id), details, {
      ttl: this.TTL.DETAILS,
      tags: [...this.TAGS, `order:${details.id}`, 'details', `status:${details.status}`],
    });
    this.logger.debug(`Cached details for order: ${details.id}`);
  }

  /**
   * حذف طلبية من جميع أنواع الكاش
   */
  deleteOrder(id: string): void {
    cache.delete(this.KEYS.SUMMARY(id));
    cache.delete(this.KEYS.DETAILS(id));
    this.logger.debug(`Deleted all cache for order: ${id}`);
  }

  // ========== LISTS CACHE (قوائم محسوبة مسبقاً) ==========
  
  /**
   * جلب قائمة الطلبيات حسب الحالة (مع الملخصات)
   */
  getOrdersByStatus(status: string): OrderSummary[] | null {
    const orders = cache.get<OrderSummary[]>(this.KEYS.BY_STATUS(status));
    if (orders) {
      this.recordCacheHit();
      this.logger.debug(`Status list cache hit for: ${status} (${orders.length} orders)`);
    } else {
      this.recordCacheMiss();
    }
    return orders;
  }

  /**
   * حفظ قائمة الطلبيات حسب الحالة
   */
  setOrdersByStatus(status: string, orders: OrderSummary[]): void {
    cache.set(this.KEYS.BY_STATUS(status), orders, {
      ttl: this.TTL.LISTS,
      tags: [...this.TAGS, 'list', `status:${status}`],
    });
    this.logger.debug(`Cached ${orders.length} orders for status: ${status}`);
  }

  /**
   * جلب قائمة الطلبيات حسب المدينة
   */
  getOrdersByCity(cityId: string): OrderSummary[] | null {
    const orders = cache.get<OrderSummary[]>(this.KEYS.BY_CITY(cityId));
    if (orders) {
      this.logger.debug(`City list cache hit for: ${cityId} (${orders.length} orders)`);
    }
    return orders;
  }

  /**
   * حفظ قائمة الطلبيات حسب المدينة
   */
  setOrdersByCity(cityId: string, orders: OrderSummary[]): void {
    cache.set(this.KEYS.BY_CITY(cityId), orders, {
      ttl: this.TTL.LISTS,
      tags: [...this.TAGS, 'list', `city:${cityId}`],
    });
    this.logger.debug(`Cached ${orders.length} orders for city: ${cityId}`);
  }

  /**
   * جلب قائمة الطلبيات حسب المنتج
   */
  getOrdersByProduct(productId: string): OrderSummary[] | null {
    const orders = cache.get<OrderSummary[]>(this.KEYS.BY_PRODUCT(productId));
    if (orders) {
      this.logger.debug(`Product list cache hit for: ${productId} (${orders.length} orders)`);
    }
    return orders;
  }

  /**
   * حفظ قائمة الطلبيات حسب المنتج
   */
  setOrdersByProduct(productId: string, orders: OrderSummary[]): void {
    cache.set(this.KEYS.BY_PRODUCT(productId), orders, {
      ttl: this.TTL.LISTS,
      tags: [...this.TAGS, 'list', `product:${productId}`],
    });
    this.logger.debug(`Cached ${orders.length} orders for product: ${productId}`);
  }

  // ========== STATS CACHE ==========
  
  /**
   * جلب إحصائيات سريعة للحالة
   */
  getStatusStats(status: string): { count: number; total_amount: number } | null {
    return cache.get<{ count: number; total_amount: number }>(this.KEYS.STATS(status));
  }

  /**
   * حفظ إحصائيات الحالة
   */
  setStatusStats(status: string, stats: { count: number; total_amount: number }): void {
    cache.set(this.KEYS.STATS(status), stats, {
      ttl: this.TTL.LISTS,
      tags: [...this.TAGS, 'stats', `status:${status}`],
    });
  }

  // ========== INVALIDATION METHODS ==========
  
  /**
   * إلغاء كاش حالة معينة
   */
  invalidateByStatus(status: string): void {
    cache.invalidateByTag(`status:${status}`);
    this.logger.debug(`Invalidated all cache for status: ${status}`);
  }

  /**
   * إلغاء كاش مدينة معينة
   */
  invalidateByCity(cityId: string): void {
    cache.invalidateByTag(`city:${cityId}`);
    this.logger.debug(`Invalidated all cache for city: ${cityId}`);
  }

  /**
   * إلغاء كاش منتج معين
   */
  invalidateByProduct(productId: string): void {
    cache.invalidateByTag(`product:${productId}`);
    this.logger.debug(`Invalidated all cache for product: ${productId}`);
  }


  /**
   * إلغاء كاش البحث
   */
  invalidateSearch(): void {
    cache.invalidateByPattern(/^orders:search:/);
    this.logger.debug('Invalidated search cache');
  }

  /**
   * إلغاء جميع كاش الطلبيات
   */
  invalidateAll(): void {
    cache.invalidateByTag('orders');
    this.logger.debug('Invalidated all orders cache');
  }

  // ========== UTILITY METHODS ==========
  
  /**
   * الحصول على إحصائيات الكاش المحسنة
   */
  getCacheStats(): {
    summaries: number;
    details: number;
    lists: number;
    search: number;
    stats: number;
    hitRate: number;
    performance: {
      localHitRate: number;
      smartUpdates: number;
      smartAdds: number;
      smartDeletes: number;
      avgOperationTime: number;
      preloadOperations: number;
      lastPreloadTime: number;
    };
  } {
    const allKeys = cache.getKeys();
    const cacheStats = cache.getStats();
    
    // حساب متوسط وقت العمليات
    const avgOperationTime = this.performanceMetrics.operationTimes.length > 0
      ? this.performanceMetrics.operationTimes.reduce((a, b) => a + b, 0) / this.performanceMetrics.operationTimes.length
      : 0;
    
    // حساب معدل الإصابة المحلي
    const totalLocalRequests = this.performanceMetrics.cacheHits + this.performanceMetrics.cacheMisses;
    const localHitRate = totalLocalRequests > 0 
      ? (this.performanceMetrics.cacheHits / totalLocalRequests) * 100 
      : 0;
    
    return {
      summaries: allKeys.filter(key => key.includes(':summary:')).length,
      details: allKeys.filter(key => key.includes(':details:')).length,
      lists: allKeys.filter(key => key.includes(':list:')).length,
      search: allKeys.filter(key => key.includes(':search:')).length,
      stats: allKeys.filter(key => key.includes(':stats:')).length,
      hitRate: cacheStats.hitRate,
      performance: {
        localHitRate: Math.round(localHitRate * 100) / 100,
        smartUpdates: this.performanceMetrics.smartUpdates,
        smartAdds: this.performanceMetrics.smartAdds,
        smartDeletes: this.performanceMetrics.smartDeletes,
        avgOperationTime: Math.round(avgOperationTime * 100) / 100,
        preloadOperations: this.performanceMetrics.preloadOperations,
        lastPreloadTime: this.performanceMetrics.lastPreloadTime,
      }
    };
  }

  // ========== SEARCH CACHE ==========
  
  /**
   * جلب نتائج البحث من الكاش
   */
  getSearchResults(query: string): OrderSummary[] | null {
    const results = cache.get<OrderSummary[]>(this.KEYS.SEARCH(query));
    if (results) {
      this.logger.debug(`Search cache hit for query: ${query} (${results.length} results)`);
    }
    return results;
  }
  
  /**
   * حفظ نتائج البحث في الكاش
   */
  setSearchResults(query: string, results: OrderSummary[]): void {
    cache.set(this.KEYS.SEARCH(query), results, {
      ttl: this.TTL.LISTS, // 10 دقائق للبحث
      tags: [...this.TAGS, 'search'],
    });
    this.logger.debug(`Cached search results for query: ${query} (${results.length} results)`);
  }
  
  // ========== RECENT ORDERS CACHE ==========
  
  /**
   * جلب الطلبيات الحديثة
   */
  getRecentOrders(): OrderSummary[] | null {
    const recent = cache.get<OrderSummary[]>(this.KEYS.RECENT);
    if (recent) {
      this.logger.debug(`Recent orders cache hit (${recent.length} orders)`);
    }
    return recent;
  }

  /**
   * حفظ الطلبيات الحديثة
   */
  setRecentOrders(orders: OrderSummary[]): void {
    cache.set(this.KEYS.RECENT, orders, {
      ttl: this.TTL.LISTS,
      tags: [...this.TAGS, 'recent'],
    });
    this.logger.debug(`Cached ${orders.length} recent orders`);
  }
  
  /**
   * إضافة طلبية للطلبيات الحديثة
   */
  addToRecentOrders(order: OrderSummary): void {
    const current = this.getRecentOrders() || [];
    const updated = [order, ...current.filter(o => o.id !== order.id)].slice(0, 10); // أحدث 10 طلبيات
    this.setRecentOrders(updated);
  }
  
  /**
   * حذف طلبية من الطلبيات الحديثة
   */
  removeFromRecentOrders(orderId: string): void {
    const current = this.getRecentOrders();
    if (current) {
      const updated = current.filter(o => o.id !== orderId);
      this.setRecentOrders(updated);
    }
  }
  
  // ========== QUICK STATS CACHE ==========
  
  /**
   * جلب الإحصائيات السريعة الشاملة
   */
  getQuickStats(): any | null {
    return cache.get(this.KEYS.QUICK_STATS);
  }
  
  /**
   * حفظ الإحصائيات السريعة الشاملة
   */
  setQuickStats(stats: any): void {
    cache.set(this.KEYS.QUICK_STATS, stats, {
      ttl: this.TTL.LISTS,
      tags: [...this.TAGS, 'stats'],
    });
  }
  
  // ========== SMART UPDATE HELPERS ==========
  
  /**
   * تحديث قوائم الحالات عند تغيير حالة الطلبية
   */
  private updateStatusLists(oldStatus: string, newStatus: string, orderData: OrderSummary): void {
    // حذف من القائمة القديمة
    this.removeFromStatusList(oldStatus, orderData.id);
    
    // إضافة للقائمة الجديدة
    this.addToStatusList(newStatus, orderData);
  }
  
  /**
   * تحديث قوائم المدن عند تغيير مدينة الطلبية
   */
  private updateCityLists(oldCityId: string, newCityId: string, orderData: OrderSummary): void {
    // حذف من القائمة القديمة
    this.removeFromCityList(oldCityId, orderData.id);
    
    // إضافة للقائمة الجديدة
    this.addToCityList(newCityId, orderData);
  }
  
  /**
   * إضافة طلبية لقائمة حالة معينة
   */
  private addToStatusList(status: string, orderData: OrderSummary): void {
    const current = this.getOrdersByStatus(status) || [];
    const updated = [orderData, ...current.filter(o => o.id !== orderData.id)];
    this.setOrdersByStatus(status, updated);
  }
  
  /**
   * حذف طلبية من قائمة حالة معينة
   */
  private removeFromStatusList(status: string, orderId: string): void {
    const current = this.getOrdersByStatus(status);
    if (current) {
      const updated = current.filter(o => o.id !== orderId);
      this.setOrdersByStatus(status, updated);
    }
  }
  
  /**
   * إضافة طلبية لقائمة مدينة معينة
   */
  private addToCityList(cityId: string, orderData: OrderSummary): void {
    const current = this.getOrdersByCity(cityId) || [];
    const updated = [orderData, ...current.filter(o => o.id !== orderData.id)];
    this.setOrdersByCity(cityId, updated);
  }
  
  /**
   * حذف طلبية من قائمة مدينة معينة
   */
  private removeFromCityList(cityId: string, orderId: string): void {
    const current = this.getOrdersByCity(cityId);
    if (current) {
      const updated = current.filter(o => o.id !== orderId);
      this.setOrdersByCity(cityId, updated);
    }
  }
  
  /**
   * تحديث الإحصائيات السريعة
   */
  private updateQuickStats(newData: OrderSummary, oldData?: OrderSummary): void {
    // سنحتاج لإعادة حساب الإحصائيات، لذا نحذف الكاش
    cache.delete(this.KEYS.QUICK_STATS);
    
    // حذف إحصائيات الحالات المتأثرة
    if (oldData && oldData.status !== newData.status) {
      cache.delete(this.KEYS.STATS(oldData.status));
      cache.delete(this.KEYS.STATS(newData.status));
    } else {
      cache.delete(this.KEYS.STATS(newData.status));
    }
  }
  
  /**
   * زيادة إحصائيات حالة معينة
   */
  private incrementStats(status: string, amount: number): void {
    const current = this.getStatusStats(status);
    if (current) {
      this.setStatusStats(status, {
        count: current.count + 1,
        total_amount: current.total_amount + amount
      });
    } else {
      // إذا لم تكن موجودة، سنتركها لتُحسب من قاعدة البيانات
      cache.delete(this.KEYS.STATS(status));
    }
  }
  
  /**
   * تقليل إحصائيات حالة معينة
   */
  private decrementStats(status: string, amount: number): void {
    const current = this.getStatusStats(status);
    if (current) {
      this.setStatusStats(status, {
        count: Math.max(0, current.count - 1),
        total_amount: Math.max(0, current.total_amount - amount)
      });
    } else {
      // إذا لم تكن موجودة، سنتركها لتُحسب من قاعدة البيانات
      cache.delete(this.KEYS.STATS(status));
    }
  }
  
  // ========== PRELOADING SYSTEM ==========
  
  /**
   * تحميل مسبق للبيانات الشائعة
   */
  async preloadCommonData(fastify: any): Promise<void> {
    const startTime = Date.now();
    try {
      this.logger.info('Starting cache preloading...');
      
      // تحميل الطلبيات المعلقة (الأكثر استخداماً)
      await this.preloadOrdersByStatus(fastify, 'pending');
      
      // تحميل الطلبيات قيد المعالجة
      await this.preloadOrdersByStatus(fastify, 'processing');
      
      // تحميل الإحصائيات السريعة
      await this.preloadQuickStats(fastify);
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      this.performanceMetrics.preloadOperations++;
      this.performanceMetrics.lastPreloadTime = endTime;
      
      this.logger.info(`Cache preloading completed successfully in ${duration}ms`);
    } catch (error) {
      const endTime = Date.now();
      const duration = endTime - startTime;
      this.logger.error(`Cache preloading failed after ${duration}ms:`, error);
    }
  }
  
  /**
   * تحميل مسبق للطلبيات حسب الحالة
   */
  private async preloadOrdersByStatus(fastify: any, status: string): Promise<void> {
    if (this.getOrdersByStatus(status)) {
      return; // موجود بالفعل
    }
    
    const client = await fastify.pg.connect();
    try {
      const { rows } = await client.query(`
        SELECT 
          o.id,
          o.customer_name,
          o.city_id,
          o.phone_primary,
          o.phone_secondary,
          o.products_price,
          o.delivery_fee,
          o.status,
          o.created_at,
          o.delivered_at,
          o.cancelled_at,
          c.name as city_name,
          COALESCE(oi.products_count, 0) as products_count
        FROM orders o
        LEFT JOIN cities c ON c.id = o.city_id
        LEFT JOIN (
          SELECT order_id, COUNT(*) as products_count
          FROM order_items 
          GROUP BY order_id
        ) oi ON oi.order_id = o.id
        WHERE o.status = $1
        ORDER BY o.created_at DESC
        LIMIT 50
      `, [status]);
      
      const orders: OrderSummary[] = rows.map((row: any) => ({
        id: row.id,
        customer_name: row.customer_name,
        city_id: row.city_id,
        phone_primary: row.phone_primary,
        phone_secondary: row.phone_secondary,
        products_price: row.products_price,
        delivery_fee: row.delivery_fee,
        status: row.status,
        created_at: row.created_at,
        delivered_at: row.delivered_at,
        cancelled_at: row.cancelled_at,
        products_count: parseInt(row.products_count) || 0,
        city_name: row.city_name
      }));
      
      this.setOrdersByStatus(status, orders);
      this.setOrdersSummaries(orders);
      
    } finally {
      client.release();
    }
  }
  
  /**
   * تحميل مسبق للإحصائيات السريعة
   */
  private async preloadQuickStats(fastify: any): Promise<void> {
    const client = await fastify.pg.connect();
    try {
      const statuses = ['pending', 'processing', 'delivered', 'cancelled', 'returned'];
      const stats: any = {};
      
      for (const status of statuses) {
        const { rows } = await client.query(`
          SELECT 
            COUNT(*) as count,
            COALESCE(SUM(products_price::numeric + delivery_fee::numeric), 0) as total_amount
          FROM orders 
          WHERE status = $1
        `, [status]);
        
        const statusStats = {
          count: parseInt(rows[0]?.count) || 0,
          total_amount: parseFloat(rows[0]?.total_amount) || 0
        };
        
        stats[status] = statusStats;
        this.setStatusStats(status, statusStats);
      }
      
      this.setQuickStats(stats);
      
    } finally {
      client.release();
    }
  }

  /**
   * إبطال cache الطلبيات الحديثة
   */
  invalidateRecentOrders(): void {
    cache.delete(this.KEYS.RECENT);
    this.logger.debug('Recent orders cache invalidated');
  }

  /**
   * إبطال cache الإحصائيات السريعة للطلبيات
   */
  invalidateQuickStats(): void {
    cache.delete(this.KEYS.QUICK_STATS);
    this.logger.debug('Quick stats cache invalidated');
  }

  /**
   * إبطال جميع cache الطلبيات المتعلق بالإحصائيات
   */
  invalidateOrdersStatsCache(): void {
    this.invalidateRecentOrders();
    this.invalidateQuickStats();

    // إبطال إحصائيات الحالات المختلفة
    const statuses = ['pending', 'processing', 'delivered', 'cancelled', 'returned'];
    statuses.forEach(status => {
      cache.delete(this.KEYS.STATS(status));
    });

    this.logger.debug('All orders stats cache invalidated');
  }

  /**
   * تنظيف الكاش القديم
   */
  cleanup(): void {
    // SmartCache يقوم بالتنظيف التلقائي، لكن يمكننا إضافة تنظيف إضافي
    this.logger.info('Cache cleanup completed');
  }
}

// Export interfaces for use in other files
export type { OrderSummary, OrderDetails };

// Singleton instance
export const ordersCache = new ordersCacheManagement();