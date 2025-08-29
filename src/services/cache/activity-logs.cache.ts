import { cache } from '../../utils/cache';
import { ActivityLog } from '../../types';
import { Logger } from '../../utils/logger';

export class ActivityLogsCacheManagement {
  private logger = new Logger('ActivityLogsCacheManagement');
  private readonly TTL = {
    ALL: 30 * 60 * 1000,        // 30 دقيقة للكل (بالميلي ثانية)
    BY_ADMIN: 15 * 60 * 1000,   // 15 دقيقة للمدير المحدد
    METADATA: 60 * 60 * 1000,   // ساعة للبيانات الوصفية
  };
  private readonly TAGS = ['activity_logs'];

  // Cache keys محسنة للطريقتين المطلوبتين فقط
  private readonly KEYS = {
    // جميع الـ logs مع العدد الكلي
    ALL_WITH_COUNT: 'activity_logs:all_with_count',
    
    // logs حسب المدير مع العدد
    BY_ADMIN_WITH_COUNT: (admin_id: string) => `activity_logs:admin:${admin_id}:with_count`,
    
    // بيانات وصفية سريعة
    TOTAL_COUNT: 'activity_logs:total_count',
    ADMINS_COUNT: 'activity_logs:admins_count',
    
    // ✅ إحصائيات اليوم والأسبوع
    TODAY_ACTIVITIES: 'activity_logs:today_activities',
    WEEK_ACTIVITIES: 'activity_logs:week_activities',
    
    // ✅ إحصائيات التفاعل
    TOP_TABLES: 'activity_logs:top_tables',
    TOP_OPERATIONS: 'activity_logs:top_operations', 
    TOP_ADMINS: 'activity_logs:top_admins',
  };

  // ========== جميع الـ LOGS (فائق السرعة) ==========
  
  /**
   * جلب جميع الـ logs مع العدد الكلي
   */
  getAllWithCount(): { logs: ActivityLog[]; totalCount: number } | null {
    const cached = cache.get<{ logs: ActivityLog[]; totalCount: number }>(this.KEYS.ALL_WITH_COUNT);
    if (cached) {
      this.logger.debug(`All logs cache hit (${cached.logs.length} logs)`);
    }
    return cached;
  }

  /**
   * حفظ جميع الـ logs مع العدد الكلي
   */
  setAllWithCount(logs: ActivityLog[], totalCount: number): void {
    const data = { logs, totalCount };
    cache.set(this.KEYS.ALL_WITH_COUNT, data, {
      ttl: this.TTL.ALL,
      tags: [...this.TAGS, 'all']
    });

    // حفظ العدد الكلي منفصل للسرعة
    this.setTotalCount(totalCount);
    
    this.logger.debug(`Cached all logs: ${logs.length} items, total: ${totalCount}`);
  }

  // ========== LOGS حسب المدير (فائق السرعة) ==========
  
  /**
   * جلب logs المدير مع العدد الكلي
   */
  getByAdminWithCount(admin_id: string): { logs: ActivityLog[]; totalCount: number } | null {
    const cached = cache.get<{ logs: ActivityLog[]; totalCount: number }>(this.KEYS.BY_ADMIN_WITH_COUNT(admin_id));
    if (cached) {
      this.logger.debug(`Admin logs cache hit for ${admin_id} (${cached.logs.length} logs)`);
    }
    return cached;
  }

  /**
   * حفظ logs المدير مع العدد الكلي
   */
  setByAdminWithCount(admin_id: string, logs: ActivityLog[], totalCount: number): void {
    const data = { logs, totalCount };
    cache.set(this.KEYS.BY_ADMIN_WITH_COUNT(admin_id), data, {
      ttl: this.TTL.BY_ADMIN,
      tags: [...this.TAGS, `admin:${admin_id}`]
    });

    // حفظ عدد المدير منفصل للسرعة
    this.setAdminsCount(totalCount);
    
    this.logger.debug(`Cached admin logs for ${admin_id}: ${logs.length} items, total: ${totalCount}`);
  }

  // ========== البيانات الوصفية السريعة ==========
  
  /**
   * جلب العدد الكلي للـ logs
   */
  getTotalCount(): number | null {
    return cache.get<number>(this.KEYS.TOTAL_COUNT);
  }

  /**
   * حفظ العدد الكلي للـ logs
   */
  setTotalCount(count: number): void {
    cache.set(this.KEYS.TOTAL_COUNT, count, {
      ttl: this.TTL.METADATA,
      tags: [...this.TAGS, 'metadata']
    });
  }

  /**
   * جلب عدد logs المدير
   */
  getAdminsCount(): number | null {
    return cache.get<number>(this.KEYS.ADMINS_COUNT);
  }

  /**
   * حفظ عدد logs المدير
   */
  setAdminsCount(count: number): void {
    cache.set(this.KEYS.ADMINS_COUNT, count, {
      ttl: this.TTL.METADATA,
      tags: [...this.TAGS, 'metadata']
    });
  }

  // ========== إحصائيات اليوم والأسبوع ==========
  
  /**
   * جلب عدد نشاطات اليوم
   */
  getTodayActivities(): number | null {
    return cache.get<number>(this.KEYS.TODAY_ACTIVITIES);
  }

  /**
   * حفظ عدد نشاطات اليوم
   */
  setTodayActivities(count: number): void {
    cache.set(this.KEYS.TODAY_ACTIVITIES, count, {
      ttl: 5 * 60 * 1000,  // 5 دقائق (بيانات متغيرة)
      tags: [...this.TAGS, 'daily_stats']
    });
  }

  /**
   * جلب عدد نشاطات الأسبوع
   */
  getWeekActivities(): number | null {
    return cache.get<number>(this.KEYS.WEEK_ACTIVITIES);
  }

  /**
   * حفظ عدد نشاطات الأسبوع
   */
  setWeekActivities(count: number): void {
    cache.set(this.KEYS.WEEK_ACTIVITIES, count, {
      ttl: 15 * 60 * 1000,  // 15 دقيقة (بيانات أقل تغييراً)
      tags: [...this.TAGS, 'weekly_stats']
    });
  }

  // ========== إحصائيات التفاعل ==========
  
  /**
   * جلب أكثر الجداول تفاعلاً
   */
  getTopTables(): Array<{ table_name: string; count: number }> | null {
    return cache.get<Array<{ table_name: string; count: number }>>(this.KEYS.TOP_TABLES);
  }

  /**
   * حفظ أكثر الجداول تفاعلاً
   */
  setTopTables(data: Array<{ table_name: string; count: number }>): void {
    cache.set(this.KEYS.TOP_TABLES, data, {
      ttl: 30 * 60 * 1000,  // 30 دقيقة (بيانات مستقرة نسبياً)
      tags: [...this.TAGS, 'interaction_stats']
    });
  }

  /**
   * جلب أكثر العمليات
   */
  getTopOperations(): Array<{ event_type: string; count: number }> | null {
    return cache.get<Array<{ event_type: string; count: number }>>(this.KEYS.TOP_OPERATIONS);
  }

  /**
   * حفظ أكثر العمليات
   */
  setTopOperations(data: Array<{ event_type: string; count: number }>): void {
    cache.set(this.KEYS.TOP_OPERATIONS, data, {
      ttl: 30 * 60 * 1000,  // 30 دقيقة (بيانات مستقرة نسبياً)
      tags: [...this.TAGS, 'interaction_stats']
    });
  }

  /**
   * جلب أكثر المدراء نشاطاً
   */
  getTopAdmins(): Array<{ admin_id: string; admin_name: string; admin_email: string; count: number }> | null {
    return cache.get<Array<{ admin_id: string; admin_name: string; admin_email: string; count: number }>>(this.KEYS.TOP_ADMINS);
  }

  /**
   * حفظ أكثر المدراء نشاطاً
   */
  setTopAdmins(data: Array<{ admin_id: string; admin_name: string; admin_email: string; count: number }>): void {
    cache.set(this.KEYS.TOP_ADMINS, data, {
      ttl: 30 * 60 * 1000,  // 30 دقيقة (بيانات مستقرة نسبياً)
      tags: [...this.TAGS, 'interaction_stats']
    });
  }

  // ========== إدارة Cache المحسنة ==========
  
  /**
   * إلغاء كاش المدير المحدد
   */
  invalidateByAdmin(admin_id: string): void {
    cache.delete(this.KEYS.BY_ADMIN_WITH_COUNT(admin_id));
    cache.delete(this.KEYS.ADMINS_COUNT);
    cache.invalidateByTag(`admin:${admin_id}`);
    this.logger.debug(`Invalidated activity logs cache for admin: ${admin_id}`);
  }

  /**
   * إلغاء جميع الكاش
   */
  invalidateAll(): void {
    cache.delete(this.KEYS.ALL_WITH_COUNT);
    cache.delete(this.KEYS.TOTAL_COUNT);
    cache.invalidateByTag('activity_logs');
    this.logger.debug('Invalidated all activity logs cache');
  }

  /**
   * إلغاء الكاش عند إضافة log جديد
   */
  invalidateOnNewLog(admin_id: string): void {
    // إلغاء الكاش العام
    cache.delete(this.KEYS.ALL_WITH_COUNT);
    cache.delete(this.KEYS.TOTAL_COUNT);
    
    // إلغاء كاش المدير المحدد
    cache.delete(this.KEYS.BY_ADMIN_WITH_COUNT(admin_id));
    cache.delete(this.KEYS.ADMINS_COUNT);
    
    // ✅ إلغاء إحصائيات اليوم والأسبوع (لأن هناك نشاط جديد)
    cache.delete(this.KEYS.TODAY_ACTIVITIES);
    cache.delete(this.KEYS.WEEK_ACTIVITIES);
    
    // ✅ إلغاء إحصائيات التفاعل (لأن هناك نشاط جديد يؤثر على الترتيب)
    cache.delete(this.KEYS.TOP_TABLES);
    cache.delete(this.KEYS.TOP_OPERATIONS);
    cache.delete(this.KEYS.TOP_ADMINS);
    
    this.logger.debug(`Invalidated caches after new log for admin: ${admin_id}`);
  }

  // ========== الأدوات والإحصائيات ==========
  
  /**
   * الحصول على إحصائيات الكاش
   */
  getCacheStats(): {
    totalKeys: number;
    allCached: boolean;
    adminsCached: number;
    hitRate: number;
  } {
    const allKeys = cache.getKeys();
    const logKeys = allKeys.filter(key => key.startsWith('activity_logs:'));
    const adminKeys = logKeys.filter(key => key.includes(':admin:') && key.includes(':with_count'));
    const stats = cache.getStats();

    return {
      totalKeys: logKeys.length,
      allCached: cache.has(this.KEYS.ALL_WITH_COUNT),
      adminsCached: adminKeys.length,
      hitRate: stats.hitRate
    };
  }

  /**
   * تنظيف الكاش القديم
   */
  cleanup(): void {
    // SmartCache يقوم بالتنظيف التلقائي
    this.logger.info('Activity logs cache cleanup completed');
  }

  /**
   * فحص صحة الكاش
   */
  isHealthy(): boolean {
    try {
      const testKey = 'activity_logs:health_check';
      cache.set(testKey, { test: true }, { ttl: 1000 });
      const result = cache.get(testKey);
      cache.delete(testKey);
      return !!result;
    } catch (error) {
      this.logger.error('Cache health check failed:', error);
      return false;
    }
  }
}

// Singleton instance
export const activityLogsCache = new ActivityLogsCacheManagement();
