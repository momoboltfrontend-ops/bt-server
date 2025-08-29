import { FastifyInstance } from 'fastify';
import { ActivityLog } from '../types';
import { activityLogsCache } from './cache/activity-logs.cache';

export class ActivityLogsService {
  constructor(private fastify: FastifyInstance) {}

  async log(data: {
    admin_id: string;
    event_type: 'create' | 'update' | 'delete' | 'login' | 'logout';
    table_name?: string;
    record_id?: string;
    ip_address?: string;
    user_agent?: string;
  }): Promise<void> {
    try {
      const query = `
        INSERT INTO activity_logs (admin_id, event_type, table_name, record_id, ip_address, user_agent)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `;
      
      const result = await this.fastify.pg.query(query, [
        data.admin_id,
        data.event_type,
        data.table_name,
        data.record_id,
        data.ip_address,
        data.user_agent,
      ]);

      // إلغاء الكاش المحسن بعد إضافة log جديد
      if (result.rows[0]) {
        activityLogsCache.invalidateOnNewLog(data.admin_id);
        this.fastify.log.debug(`New activity log created for admin: ${data.admin_id}`);
      }
    } catch (error) {
      this.fastify.log.error('Activity logging error:', error);
    }
  }

  async getActivityLogs(options: {
    admin_id?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ data: ActivityLog[]; count: number; hasMore: boolean }> {
    try {
      const { admin_id, limit = 50, offset = 0 } = options;

      // الطريقة الأولى: جلب logs حسب المدير
      if (admin_id) {
        return await this.getActivityLogsByAdmin(admin_id, limit, offset);
      }

      // الطريقة الثانية: جلب جميع الـ logs
      return await this.getAllActivityLogs(limit, offset);
    } catch (error) {
      this.fastify.log.error('Failed to get activity logs:', error);
      throw new Error('Failed to retrieve activity logs');
    }
  }

  /**
   * جلب جميع الـ activity logs (فائق السرعة)
   */
  private async getAllActivityLogs(limit: number, offset: number): Promise<{ data: ActivityLog[]; count: number; hasMore: boolean }> {
    // محاولة جلب من الكاش أولاً
    const cached = activityLogsCache.getAllWithCount();
    if (cached) {
      const { logs, totalCount } = cached;
      const paginatedData = logs.slice(offset, offset + limit);
      const hasMore = offset + limit < totalCount;
      
      this.fastify.log.debug(`All activity logs cache hit: ${logs.length} logs, showing ${paginatedData.length}`);
      return { data: paginatedData, count: totalCount, hasMore };
    }

    // جلب من قاعدة البيانات
    const countQuery = `SELECT COUNT(*) as total FROM activity_logs`;
    const countResult = await this.fastify.pg.query(countQuery);
    const totalCount = parseInt(countResult.rows[0]?.total) || 0;

    // جلب البيانات مع pagination
    const dataQuery = `
      SELECT 
        al.*,
        json_build_object('name', a.name, 'email', a.email) as admin
      FROM activity_logs al
      LEFT JOIN admins a ON al.admin_id = a.id
      ORDER BY al.created_at DESC
      LIMIT $1 OFFSET $2
    `;

    const { rows } = await this.fastify.pg.query(dataQuery, [limit, offset]);
    const logs = rows || [];

    // حفظ في الكاش للمرات القادمة (جلب كمية أكبر للكاش)
    if (offset === 0) {
      const cacheLimit = Math.max(limit, 200); // جلب 200 على الأقل للكاش
      const cacheQuery = `
        SELECT 
          al.*,
          json_build_object('name', a.name, 'email', a.email) as admin
        FROM activity_logs al
        LEFT JOIN admins a ON al.admin_id = a.id
        ORDER BY al.created_at DESC
        LIMIT $1
      `;
      
      const { rows: cacheRows } = await this.fastify.pg.query(cacheQuery, [cacheLimit]);
      activityLogsCache.setAllWithCount(cacheRows || [], totalCount);
    }

    const hasMore = offset + limit < totalCount;
    return { data: logs, count: totalCount, hasMore };
  }

  /**
   * جلب activity logs حسب المدير (فائق السرعة)
   */
  private async getActivityLogsByAdmin(admin_id: string, limit: number, offset: number): Promise<{ data: ActivityLog[]; count: number; hasMore: boolean }> {
    // محاولة جلب من الكاش أولاً
    const cached = activityLogsCache.getByAdminWithCount(admin_id);
    if (cached) {
      const { logs, totalCount } = cached;
      const paginatedData = logs.slice(offset, offset + limit);
      const hasMore = offset + limit < totalCount;
      
      this.fastify.log.debug(`Admin activity logs cache hit for ${admin_id}: ${logs.length} logs, showing ${paginatedData.length}`);
      return { data: paginatedData, count: totalCount, hasMore };
    }

    // جلب من قاعدة البيانات
    const countQuery = `SELECT COUNT(*) as total FROM activity_logs WHERE admin_id = $1`;
    const countResult = await this.fastify.pg.query(countQuery, [admin_id]);
    const totalCount = parseInt(countResult.rows[0]?.total) || 0;

    // جلب البيانات مع pagination
    const dataQuery = `
      SELECT 
        al.*,
        json_build_object('name', a.name, 'email', a.email) as admin
      FROM activity_logs al
      LEFT JOIN admins a ON al.admin_id = a.id
      WHERE al.admin_id = $1
      ORDER BY al.created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const { rows } = await this.fastify.pg.query(dataQuery, [admin_id, limit, offset]);
    const logs = rows || [];

    // حفظ في الكاش للمرات القادمة (جلب كمية أكبر للكاش)
    if (offset === 0) {
      const cacheLimit = Math.max(limit, 100); // جلب 100 على الأقل للكاش
      const cacheQuery = `
        SELECT 
          al.*,
          json_build_object('name', a.name, 'email', a.email) as admin
        FROM activity_logs al
        LEFT JOIN admins a ON al.admin_id = a.id
        WHERE al.admin_id = $1
        ORDER BY al.created_at DESC
        LIMIT $2
      `;
      
      const { rows: cacheRows } = await this.fastify.pg.query(cacheQuery, [admin_id, cacheLimit]);
      activityLogsCache.setByAdminWithCount(admin_id, cacheRows || [], totalCount);
    }

    const hasMore = offset + limit < totalCount;
    return { data: logs, count: totalCount, hasMore };
  }

  /**
   * الحصول على إحصائيات شاملة (مع كاش محسن)
   */
  async getQuickStats(): Promise<{ 
    todayActivities: number;
    weekActivities: number;
    totalCount: number;
    adminsCount: number;
    topTables: Array<{ table_name: string; count: number }>;
    topOperations: Array<{ event_type: string; count: number }>;
    topAdmins: Array<{ admin_id: string; admin_name: string; admin_email: string; count: number }>;
  }> {
    try {
      // محاولة جلب من الكاش أولاً
      let todayActivities = activityLogsCache.getTodayActivities();
      let weekActivities = activityLogsCache.getWeekActivities();
      let totalCount = activityLogsCache.getTotalCount();
      let adminsCount = activityLogsCache.getAdminsCount();
      let topTables = activityLogsCache.getTopTables();
      let topOperations = activityLogsCache.getTopOperations();
      let topAdmins = activityLogsCache.getTopAdmins();

      // إذا لم توجد في الكاش، جلب من قاعدة البيانات
      if (todayActivities === null || weekActivities === null || totalCount === null || 
          adminsCount === null || topTables === null || topOperations === null || topAdmins === null) {
         // جلب أكثر الجداول تفاعلاً

         const statsQuery = `
    WITH 
        today_count AS (
            SELECT COUNT(*)::int AS count
            FROM activity_logs
            WHERE created_at >= CURRENT_DATE
        ),
        week_count AS (
            SELECT COUNT(*)::int AS count
            FROM activity_logs
            WHERE created_at >= (CURRENT_DATE - INTERVAL '7 days')
        ),
        total_count AS (
            SELECT COUNT(*)::int AS count
            FROM activity_logs
        ),
        admins_count AS (
            SELECT COUNT(*)::int AS count
            FROM admins
        ),
        top_tables AS (
            SELECT json_agg(row) AS data
            FROM (
                SELECT table_name, COUNT(*)::int AS count
                FROM activity_logs
                WHERE table_name IS NOT NULL
                GROUP BY table_name
                ORDER BY count DESC
                LIMIT 5
            ) row
        ),
        top_operations AS (
            SELECT json_agg(row) AS data
            FROM (
                SELECT event_type, COUNT(*)::int AS count
                FROM activity_logs
                GROUP BY event_type
                ORDER BY count DESC
                LIMIT 5
            ) row
        ),
        top_admins AS (
            SELECT json_agg(row) AS data
            FROM (
                SELECT
                    a.id AS admin_id,
                    a.name AS admin_name,
                    a.email AS admin_email,
                    COUNT(al.*)::int AS count
                FROM activity_logs al
                LEFT JOIN admins a ON al.admin_id = a.id
                WHERE a.name IS NOT NULL
                GROUP BY a.id, a.name, a.email
                ORDER BY count DESC
                LIMIT 5
            ) row
        )
    SELECT 
        (SELECT count FROM today_count) AS today_activities,
        (SELECT count FROM week_count) AS week_activities,
        (SELECT count FROM total_count) AS total_count,
        (SELECT count FROM admins_count) AS admins_count,
        COALESCE((SELECT data FROM top_tables), '[]'::json) AS top_tables,
        COALESCE((SELECT data FROM top_operations), '[]'::json) AS top_operations,
        COALESCE((SELECT data FROM top_admins), '[]'::json) AS top_admins;
  `;

        const result = await this.fastify.pg.query(statsQuery);
        const { today_activities, week_activities, total_count, admins_count, top_tables, top_operations, top_admins } = result.rows[0];

        todayActivities = today_activities || 0;
        weekActivities = week_activities || 0;
        totalCount = total_count || 0;
        adminsCount = admins_count || 0;
        topTables = top_tables || [];
        topOperations = top_operations || [];
        topAdmins = top_admins || []; 
        
        activityLogsCache.setTodayActivities(todayActivities || 0 );
        activityLogsCache.setWeekActivities(weekActivities || 0);
        activityLogsCache.setTotalCount(totalCount || 0);
        activityLogsCache.setAdminsCount(adminsCount || 0);
        activityLogsCache.setTopTables(topTables || []);
        activityLogsCache.setTopOperations(topOperations || []);
        activityLogsCache.setTopAdmins(topAdmins || []);


         this.fastify.log.debug(`Activity stats from DB - Today: ${todayActivities}, Week: ${weekActivities}, Tables: ${topTables?.length}, Operations: ${topOperations?.length}, Admins: ${topAdmins?.length}`);
      } else {
        this.fastify.log.debug(`Activity stats from cache - Today: ${todayActivities}, Week: ${weekActivities}`);
      }

      return {
        todayActivities: todayActivities || 0,
        weekActivities: weekActivities || 0,
        totalCount: totalCount || 0,
        adminsCount: adminsCount || 0,
        topTables: topTables || [],
        topOperations: topOperations || [],
        topAdmins: topAdmins || []
      };
    } catch (error) {
      this.fastify.log.error('Failed to get activity stats:', error);
      throw new Error('Failed to retrieve activity statistics');
    }
  }

  /**
   * مسح جميع الكاش
   */
  clearCache(): void {
    activityLogsCache.invalidateAll();
    this.fastify.log.info('Activity logs cache cleared');
  }

  /**
   * الحصول على إحصائيات الكاش
   */
  getCacheStats(): any {
    return activityLogsCache.getCacheStats();
  }

  /**
   * فحص صحة النظام
   */
  healthCheck(): { 
    cacheHealthy: boolean; 
    stats: any; 
  } {
    const cacheHealthy = activityLogsCache.isHealthy();
    const stats = this.getCacheStats();
    
    return {
      cacheHealthy,
      stats
    };
  }
}