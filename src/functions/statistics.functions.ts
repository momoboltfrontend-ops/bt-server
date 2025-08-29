import { FastifyInstance } from 'fastify';

/**
 * أمثلة على استخدام دوال الإحصائيات المستقلة:
 *
 * ```typescript
 * import { getStatistic, getWeeklyTrends } from '../functions/statistics.functions';
 *
 * // في أي ملف controller أو service
 * const statistic = await getStatistic(fastify, 'orders_total');
 * const trends = await getWeeklyTrends(fastify);
 * ```
 *
 * هذه الدوال لا تحتاج إلى إنشاء instance من StatisticsService
 * ويمكن استدعاؤها من أي مكان يحتوي على FastifyInstance
 */

interface StatsQueryFilters {
  period_type?: 'day' | 'week' | 'month' | 'quarter' | 'year';
  start_date?: Date;
  end_date?: Date;
  dim_type?: 'city' | 'category' | 'admin';
  dim_id?: string;
  limit?: number;
  offset?: number;
}

interface StatsAggregated {
  id: number;
  period_type: 'day' | 'week' | 'month' | 'quarter' | 'year';
  period_start: Date;
  new_orders?: number;
  orders_delivered?: number;
  orders_cancelled?: number;
  orders_returned?: number;
  sales_total?: number;
  new_customers?: number;
  top_products?: any[];
  created_at: Date;
  updated_at: Date;
}

interface StatsByDim {
  id: number;
  period_type: 'day' | 'week' | 'month' | 'quarter' | 'year';
  period_start: Date;
  dim_type: 'city' | 'category' | 'admin';
  dim_id: string | null;
  orders_total: number;
  sales_total: number;
  created_at: Date;
  updated_at: Date;
}

/**
 * جلب إحصائية واحدة من الجداول الأساسية
 */
export async function getStatistic(fastify: FastifyInstance, key: string): Promise<number> {
  try {
    let query = '';
    switch (key) {
      case 'products_total':
        query = 'SELECT COUNT(*) as value FROM products';
        break;
      case 'categories_total':
        query = 'SELECT COUNT(*) as value FROM categories';
        break;
      case 'cities_total':
        query = 'SELECT COUNT(*) as value FROM cities';
        break;
      case 'admins_total':
        query = 'SELECT COUNT(*) as value FROM admins';
        break;
      case 'orders_total':
        query = 'SELECT COUNT(*) as value FROM orders';
        break;
      case 'orders_delivered_total':
        query = 'SELECT COUNT(*) as value FROM orders WHERE status = \'delivered\'';
        break;
      case 'orders_pending_total':
        query = 'SELECT COUNT(*) as value FROM orders WHERE status = \'pending\'';
        break;
      case 'orders_processing_total':
        query = 'SELECT COUNT(*) as value FROM orders WHERE status = \'processing\'';
        break;
      case 'orders_cancelled_total':
        query = 'SELECT COUNT(*) as value FROM orders WHERE status = \'cancelled\'';
        break;
      case 'orders_returned_total':
        query = 'SELECT COUNT(*) as value FROM orders WHERE status = \'returned\'';
        break;
      case 'total_sales':
        query = 'SELECT COALESCE(SUM(products_price + delivery_fee), 0) as value FROM orders WHERE status = \'delivered\'';
        break;
      case 'sales_monthly_amount':
        query = 'SELECT COALESCE(SUM(products_price + delivery_fee), 0) as value FROM orders WHERE status = \'delivered\' AND DATE(created_at) >= DATE_TRUNC(\'month\', CURRENT_DATE) AND DATE(created_at) < DATE_TRUNC(\'month\', CURRENT_DATE) + INTERVAL \'1 month\'';
        break;
      case 'sales_today':
        query = 'SELECT COALESCE(SUM(products_price + delivery_fee), 0) as value FROM orders WHERE status = \'delivered\' AND DATE(delivered_at) = CURRENT_DATE';
        break;
      default:
        return 0;
    }

    const { rows } = await fastify.pg.query(query);
    return parseFloat(rows[0]?.value) || 0;
  } catch (error) {
    fastify.log.error(`Failed to get statistic ${key}:`, error);
    return 0;
  }
}

/**
 * جلب جميع الإحصائيات الأساسية مباشرة من الجداول الأساسية
 */
export async function getAllBasicStatistics(fastify: FastifyInstance): Promise<Record<string, number>> {
  try {
    // حساب جميع الإحصائيات مباشرة من الجداول الأساسية
    const { rows: stats } = await fastify.pg.query(`
      SELECT
        -- إحصائيات المنتجات
        (SELECT COUNT(*) FROM products) as products_total,

        -- إحصائيات الفئات
        (SELECT COUNT(*) FROM categories) as categories_total,

        -- إحصائيات المدن
        (SELECT COUNT(*) FROM cities) as cities_total,

        -- إحصائيات الإداريين
        (SELECT COUNT(*) FROM admins) as admins_total,

        -- إحصائيات الطلبات
        (SELECT COUNT(*) FROM orders) as orders_total,
        (SELECT COUNT(*) FROM orders WHERE status = 'delivered') as orders_delivered_total,
        (SELECT COUNT(*) FROM orders WHERE status = 'pending') as orders_pending_total,
        (SELECT COUNT(*) FROM orders WHERE status = 'processing') as orders_processing_total,
        (SELECT COUNT(*) FROM orders WHERE status = 'cancelled') as orders_cancelled_total,
        (SELECT COUNT(*) FROM orders WHERE status = 'returned') as orders_returned_total,

        -- إحصائيات المبيعات
        (SELECT COALESCE(SUM(products_price), 0)
         FROM orders WHERE status = 'delivered') as total_sales,

        -- المبيعات الشهرية
        (SELECT COALESCE(SUM(products_price), 0)
         FROM orders
         WHERE status = 'delivered'
         AND DATE(created_at) >= DATE_TRUNC('month', CURRENT_DATE)
         AND DATE(created_at) < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month') as sales_monthly_amount,

        -- المبيعات اليومية
        (SELECT COALESCE(SUM(products_price), 0)
         FROM orders
         WHERE status = 'delivered'
         AND DATE(delivered_at) = CURRENT_DATE) as sales_today
    `);

    const result: Record<string, number> = {};

    if (stats[0]) {
      Object.keys(stats[0]).forEach(key => {
        result[key] = parseFloat(stats[0][key]) || 0;
      });
    }

    return result;
  } catch (error) {
    fastify.log.error('Failed to get all basic statistics:', error);
    return {};
  }
}

/**
 * جلب إحصائيات اليوم من الجداول الأساسية
 */
export async function getTodayStatsFromDatabase(fastify: FastifyInstance): Promise<{
  sales: number;
  orders: number;
  orders_delivered: number;
}> {
  try {
    const { rows } = await fastify.pg.query(`
      SELECT
        -- إجمالي الطلبات اليوم
        (SELECT COUNT(*) FROM orders WHERE DATE(created_at) = CURRENT_DATE) as orders,

        -- الطلبات المُسلمة اليوم
        (SELECT COUNT(*) FROM orders
         WHERE status = 'delivered' AND DATE(delivered_at) = CURRENT_DATE) as orders_delivered,

        -- إجمالي المبيعات اليوم (للطلبات المُسلمة فقط)
        (SELECT COALESCE(SUM(products_price), 0)
         FROM orders
         WHERE status = 'delivered' AND DATE(delivered_at) = CURRENT_DATE) as sales
    `);

    const result = rows[0] || { orders: 0, orders_delivered: 0, sales: 0 };
    return {
      orders: parseInt(result.orders) || 0,
      orders_delivered: parseInt(result.orders_delivered) || 0,
      sales: parseFloat(result.sales) || 0
    };
  } catch (error) {
    fastify.log.error('Failed to get today stats from database:', error);
    return { sales: 0, orders: 0, orders_delivered: 0 };
  }
}

/**
 * جلب الاتجاهات الأسبوعية من الجداول الأساسية
 */
export async function getWeeklyTrends(fastify: FastifyInstance): Promise<Array<{
  date: string;
  sales: number;
  orders: number;
}>> {
  try {
    const endDate = new Date();
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - 6); // آخر 7 أيام

    const { rows } = await fastify.pg.query(`
      SELECT
        DATE(created_at) as date,
        -- إجمالي المبيعات لليوم (للطلبات المُسلمة فقط)
        COALESCE(SUM(CASE WHEN status = 'delivered' THEN products_price + delivery_fee ELSE 0 END), 0) as sales,
        -- إجمالي الطلبات لليوم
        COUNT(*) as orders
      FROM orders
      WHERE DATE(created_at) >= $1::date
        AND DATE(created_at) <= $2::date
      GROUP BY DATE(created_at)
      ORDER BY DATE(created_at) ASC
    `, [startDate.toISOString().slice(0, 10), endDate.toISOString().slice(0, 10)]);

    return rows.map(row => ({
      date: row.date,
      sales: parseFloat(row.sales) || 0,
      orders: parseInt(row.orders) || 0
    }));
  } catch (error) {
    fastify.log.error('Failed to get weekly trends:', error);
    return [];
  }
}

/**
 * جلب إحصائيات المدن لليوم الحالي من الجداول الأساسية
 */
export async function getTodayCitiesStats(fastify: FastifyInstance, limit: number = 20): Promise<Array<{
  city_id: string;
  city_name?: string;
  orders_total: number;
  sales_total: number;
}>> {
  try {
    const { rows } = await fastify.pg.query(`
      SELECT
        o.city_id,
        c.name as city_name,
        -- إجمالي الطلبات للمدينة اليوم
        COUNT(*) as orders_total,
        -- إجمالي المبيعات للمدينة اليوم (للطلبات المُسلمة فقط)
        COALESCE(SUM(CASE WHEN o.status = 'delivered' THEN o.products_price + o.delivery_fee ELSE 0 END), 0) as sales_total
      FROM orders o
      LEFT JOIN cities c ON c.id = o.city_id
      WHERE DATE(o.created_at) = CURRENT_DATE
      GROUP BY o.city_id, c.name
      HAVING COUNT(*) > 0
      ORDER BY sales_total DESC, orders_total DESC
      LIMIT $1
    `, [limit]);

    return rows.map(row => ({
      city_id: row.city_id,
      city_name: row.city_name,
      orders_total: parseInt(row.orders_total) || 0,
      sales_total: parseFloat(row.sales_total) || 0
    }));
  } catch (error) {
    fastify.log.error('Failed to get today cities stats:', error);
    return [];
  }
}





/**
 * جلب أفضل المدن حسب الفترة من الجداول الأساسية
 */
export async function getTopCitiesByPeriod(
  fastify: FastifyInstance,
  periodType: 'day' | 'week' | 'month' | 'quarter' | 'year',
  periodStart: Date,
  limit: number = 10
): Promise<StatsByDim[]> {
  try {
    // تحويل الفترة إلى نطاق تاريخي
    let dateCondition = '';
    switch (periodType) {
      case 'day':
        dateCondition = 'DATE(created_at) = $1::date';
        break;
      case 'week':
        dateCondition = 'DATE(created_at) >= $1::date AND DATE(created_at) < $1::date + INTERVAL \'7 days\'';
        break;
      case 'month':
        dateCondition = 'DATE(created_at) >= DATE_TRUNC(\'month\', $1::date) AND DATE(created_at) < DATE_TRUNC(\'month\', $1::date) + INTERVAL \'1 month\'';
        break;
      default:
        dateCondition = 'DATE(created_at) = $1::date';
    }

    const { rows } = await fastify.pg.query(`
      SELECT
        o.city_id as dim_id,
        c.name as city_name,
        COUNT(*) as orders_total,
        COALESCE(SUM(CASE WHEN o.status = 'delivered' THEN o.products_price + o.delivery_fee ELSE 0 END), 0) as sales_total,
        'city' as dim_type,
        $1::date as period_start,
        'day' as period_type
      FROM orders o
      LEFT JOIN cities c ON c.id = o.city_id
      WHERE ${dateCondition}
      GROUP BY o.city_id, c.name
      HAVING COUNT(*) > 0
      ORDER BY sales_total DESC, orders_total DESC
      LIMIT $2
    `, [periodStart, limit]);

    return rows;
  } catch (error) {
    fastify.log.error('Failed to get top cities by period:', error);
    return [];
  }
}

/**
 * جلب أفضل الفئات حسب الفترة من الجداول الأساسية
 */
export async function getTopCategoriesByPeriod(
  fastify: FastifyInstance,
  periodType: 'day' | 'week' | 'month' | 'quarter' | 'year',
  periodStart: Date,
  limit: number = 10
): Promise<StatsByDim[]> {
  try {
    // تحويل الفترة إلى نطاق تاريخي
    let dateCondition = '';
    switch (periodType) {
      case 'day':
        dateCondition = 'DATE(o.created_at) = $1::date';
        break;
      case 'week':
        dateCondition = 'DATE(o.created_at) >= $1::date AND DATE(o.created_at) < $1::date + INTERVAL \'7 days\'';
        break;
      case 'month':
        dateCondition = 'DATE(o.created_at) >= DATE_TRUNC(\'month\', $1::date) AND DATE(o.created_at) < DATE_TRUNC(\'month\', $1::date) + INTERVAL \'1 month\'';
        break;
      default:
        dateCondition = 'DATE(o.created_at) = $1::date';
    }

    const { rows } = await fastify.pg.query(`
      SELECT
        cat.id as dim_id,
        cat.name as category_name,
        COUNT(DISTINCT o.id) as orders_total,
        COALESCE(SUM(CASE WHEN o.status = 'delivered' THEN o.products_price + o.delivery_fee ELSE 0 END), 0) as sales_total,
        'category' as dim_type,
        $1::date as period_start,
        'day' as period_type
      FROM categories cat
      JOIN products p ON p.category_id = cat.id
      JOIN order_items oi ON oi.product_id = p.id
      JOIN orders o ON o.id = oi.order_id
      WHERE ${dateCondition}
      GROUP BY cat.id, cat.name
      HAVING COUNT(DISTINCT o.id) > 0
      ORDER BY sales_total DESC, orders_total DESC
      LIMIT $2
    `, [periodStart, limit]);

    return rows;
  } catch (error) {
    fastify.log.error('Failed to get top categories by period:', error);
    return [];
  }
}

/**
 * جلب أداء الإداريين حسب الفترة من الجداول الأساسية
 */
export async function getAdminPerformanceByPeriod(
  fastify: FastifyInstance,
  periodType: 'day' | 'week' | 'month' | 'quarter' | 'year',
  periodStart: Date,
  limit: number = 10
): Promise<StatsByDim[]> {
  try {
    // تحويل الفترة إلى نطاق تاريخي
    let dateCondition = '';
    switch (periodType) {
      case 'day':
        dateCondition = 'DATE(o.created_at) = $1::date';
        break;
      case 'week':
        dateCondition = 'DATE(o.created_at) >= $1::date AND DATE(o.created_at) < $1::date + INTERVAL \'7 days\'';
        break;
      case 'month':
        dateCondition = 'DATE(o.created_at) >= DATE_TRUNC(\'month\', $1::date) AND DATE(o.created_at) < DATE_TRUNC(\'month\', $1::date) + INTERVAL \'1 month\'';
        break;
      default:
        dateCondition = 'DATE(o.created_at) = $1::date';
    }

    const { rows } = await fastify.pg.query(`
      SELECT
        o.created_by as dim_id,
        a.username as admin_name,
        COUNT(DISTINCT o.id) as orders_total,
        COALESCE(SUM(CASE WHEN o.status = 'delivered' THEN o.products_price + o.delivery_fee ELSE 0 END), 0) as sales_total,
        'admin' as dim_type,
        $1::date as period_start,
        'day' as period_type
      FROM orders o
      LEFT JOIN admins a ON a.id = o.created_by
      WHERE ${dateCondition}
      GROUP BY o.created_by, a.username
      HAVING COUNT(DISTINCT o.id) > 0
      ORDER BY sales_total DESC, orders_total DESC
      LIMIT $2
    `, [periodStart, limit]);

    return rows;
  } catch (error) {
    fastify.log.error('Failed to get admin performance by period:', error);
    return [];
  }
}

/**
 * جلب أفضل المنتجات من الجداول الأساسية
 */
export async function getTopProductsFromStats(
  fastify: FastifyInstance,
  periodType: 'day' | 'week' | 'month' | 'quarter' | 'year',
  periodStart: Date
): Promise<Array<{
  product_id: string;
  product_name: string;
  orders_count: number;
  total_sales: number;
}>> {
  try {
    // تحويل الفترة إلى نطاق تاريخي
    let dateCondition = '';
    switch (periodType) {
      case 'day':
        dateCondition = 'DATE(o.delivered_at) = $1::date';
        break;
      case 'week':
        dateCondition = 'DATE(o.delivered_at) >= $1::date AND DATE(o.delivered_at) < $1::date + INTERVAL \'7 days\'';
        break;
      case 'month':
        dateCondition = 'DATE(o.delivered_at) >= DATE_TRUNC(\'month\', $1::date) AND DATE(o.delivered_at) < DATE_TRUNC(\'month\', $1::date) + INTERVAL \'1 month\'';
        break;
      default:
        dateCondition = 'DATE(o.delivered_at) = $1::date';
    }

    const { rows } = await fastify.pg.query(`
      SELECT
        p.id as product_id,
        p.name as product_name,
        COUNT(DISTINCT o.id) as orders_count,
        COALESCE(SUM(oi.price * oi.quantity), 0) as total_sales
      FROM products p
      JOIN order_items oi ON p.id = oi.product_id
      JOIN orders o ON oi.order_id = o.id
      WHERE o.status = 'delivered' AND ${dateCondition}
      GROUP BY p.id, p.name
      ORDER BY orders_count DESC, total_sales DESC
      LIMIT 10
    `, [periodStart]);

    return rows;
  } catch (error) {
    fastify.log.error('Failed to get top products from stats:', error);
    return [];
  }
}

/**
 * جلب أفضل المنتجات لليوم الحالي من الجداول الأساسية
 */
export async function getTodayTopProductsFromStats(fastify: FastifyInstance): Promise<Array<{
  product_id: string;
  product_name: string;
  orders_count: number;
  total_sales: number;
}>> {
  return getTopProductsFromStats(fastify, 'day', new Date());
}

/**
 * جلب الإحصائيات المجمعة حسب الفترة من الجداول الأساسية
 */
export async function getAggregatedStatsByPeriod(
  fastify: FastifyInstance,
  periodType: 'day' | 'week' | 'month' | 'quarter' | 'year',
  periodStart: Date
): Promise<StatsAggregated | null> {
  try {
    // تحويل الفترة إلى نطاق تاريخي
    let dateCondition = '';
    switch (periodType) {
      case 'day':
        dateCondition = 'DATE(created_at) = $1::date';
        break;
      case 'week':
        dateCondition = 'DATE(created_at) >= $1::date AND DATE(created_at) < $1::date + INTERVAL \'7 days\'';
        break;
      case 'month':
        dateCondition = 'DATE(created_at) >= DATE_TRUNC(\'month\', $1::date) AND DATE(created_at) < DATE_TRUNC(\'month\', $1::date) + INTERVAL \'1 month\'';
        break;
      default:
        dateCondition = 'DATE(created_at) = $1::date';
    }

    const { rows } = await fastify.pg.query(`
      SELECT
        $1::date as period_start,
        '${periodType}' as period_type,
        COUNT(CASE WHEN status = 'delivered' THEN 1 END) as orders_delivered,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as orders_cancelled,
        COUNT(CASE WHEN status = 'returned' THEN 1 END) as orders_returned,
        COUNT(*) as new_orders,
        COALESCE(SUM(CASE WHEN status = 'delivered' THEN products_price + delivery_fee ELSE 0 END), 0) as sales_total,
        COUNT(DISTINCT CASE WHEN DATE(created_at) = $1::date THEN customer_id END) as new_customers,
        NOW() as created_at,
        NOW() as updated_at
      FROM orders
      WHERE ${dateCondition}
    `, [periodStart]);

    return rows[0] || null;
  } catch (error) {
    fastify.log.error('Failed to get aggregated stats by period:', error);
    return null;
  }
}

/**
 * جلب الإحصائيات حسب البُعد لفترة محددة من الجداول الأساسية
 */
export async function getDimensionalStatsByPeriod(
  fastify: FastifyInstance,
  periodType: 'day' | 'week' | 'month' | 'quarter' | 'year',
  periodStart: Date,
  dimType: 'city' | 'category' | 'admin',
  dimId?: string
): Promise<StatsByDim | null> {
  try {
    // تحويل الفترة إلى نطاق تاريخي
    let dateCondition = '';
    switch (periodType) {
      case 'day':
        dateCondition = 'DATE(o.created_at) = $1::date';
        break;
      case 'week':
        dateCondition = 'DATE(o.created_at) >= $1::date AND DATE(o.created_at) < $1::date + INTERVAL \'7 days\'';
        break;
      case 'month':
        dateCondition = 'DATE(o.created_at) >= DATE_TRUNC(\'month\', $1::date) AND DATE(o.created_at) < DATE_TRUNC(\'month\', $1::date) + INTERVAL \'1 month\'';
        break;
      default:
        dateCondition = 'DATE(o.created_at) = $1::date';
    }

    let query = '';
    let params: any[] = [periodStart];

    if (dimType === 'city') {
      query = `
        SELECT
          o.city_id as dim_id,
          c.name as dim_name,
          COUNT(*) as orders_total,
          COALESCE(SUM(CASE WHEN o.status = 'delivered' THEN o.products_price + o.delivery_fee ELSE 0 END), 0) as sales_total,
          'city' as dim_type,
          $1::date as period_start,
          '${periodType}' as period_type
        FROM orders o
        LEFT JOIN cities c ON c.id = o.city_id
        WHERE ${dateCondition} AND o.city_id = $2
        GROUP BY o.city_id, c.name
      `;
      params.push(dimId);
    } else if (dimType === 'admin') {
      query = `
        SELECT
          o.created_by as dim_id,
          a.username as dim_name,
          COUNT(*) as orders_total,
          COALESCE(SUM(CASE WHEN o.status = 'delivered' THEN o.products_price + o.delivery_fee ELSE 0 END), 0) as sales_total,
          'admin' as dim_type,
          $1::date as period_start,
          '${periodType}' as period_type
        FROM orders o
        LEFT JOIN admins a ON a.id = o.created_by
        WHERE ${dateCondition} AND o.created_by = $2
        GROUP BY o.created_by, a.username
      `;
      params.push(dimId);
    }

    if (query) {
      const { rows } = await fastify.pg.query(query, params);
      return rows[0] || null;
    }

    return null;
  } catch (error) {
    fastify.log.error('Failed to get dimensional stats by period:', error);
    return null;
  }
}
