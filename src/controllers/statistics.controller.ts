import { FastifyRequest, FastifyReply } from 'fastify';
import { StatisticsService } from '../services/statistics.service';
import { LightweightStatisticsService } from '../services/lightweight-statistics.service';
import { z } from 'zod';

// Validation schemas
const getReportSchema = z.object({
  period_type: z.enum(['day', 'week', 'month', 'quarter', 'year']).optional().default('month'),
  period_start: z.string().optional(),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  dim_type: z.enum(['city', 'category', 'admin']).optional(),
  dim_id: z.string().optional(),
  offset: z.number().min(0).optional().default(0)
});

// Validation schemas for unified API
const unifiedStatisticsSchema = z.object({
  type: z.enum([
    'quick', 'aggregated', 'dimensional', 'trends', 'report',
    'comparison', 'top-performers', 'top-products', 'current-report'
  ]).optional().default('quick'),
  period_type: z.enum(['day', 'week', 'month', 'quarter', 'year']).optional(),
  period_start: z.string().optional(),
  period_end: z.string().optional(),
  dim_type: z.enum(['city', 'category', 'admin']).optional(),
  dim_id: z.string().optional(),
  compare_with: z.string().optional(),
  offset: z.number().min(0).optional().default(0)
});

// Validation schemas for frontend APIs
const dashboardSchema = z.object({
  period_type: z.enum(['day', 'week', 'month', 'quarter', 'year']).optional().default('month')
});

const trendsSchema = z.object({
  period_type: z.enum(['day', 'week', 'month', 'quarter', 'year']).optional().default('month'),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  dim_type: z.enum(['city', 'category', 'admin']).optional(),
  dim_id: z.string().optional()
});

const topProductsSchema = z.object({
  period_type: z.enum(['day', 'week', 'month', 'quarter', 'year']).optional().default('month'),
  period_start: z.string().optional(),
  limit: z.number().min(1).max(100).optional().default(10)
});

const exportSchema = z.object({
  type: z.enum(['comprehensive', 'trends', 'aggregated']).optional().default('comprehensive'),
  format: z.enum(['csv', 'json']).optional().default('csv'),
  period_type: z.enum(['day', 'week', 'month', 'quarter', 'year']).optional().default('month'),
  period_start: z.string().optional(),
  start_date: z.string().optional(),
  end_date: z.string().optional()
});

const ordersStatsSchema = z.object({
  period_type: z.enum(['day', 'week', 'month', 'quarter', 'year']).optional().default('month'),
  start_date: z.string().optional(),
  end_date: z.string().optional()
});

const salesStatsSchema = z.object({
  period_type: z.enum(['day', 'week', 'month', 'quarter', 'year']).optional().default('month'),
  start_date: z.string().optional(),
  end_date: z.string().optional()
});

const customersStatsSchema = z.object({
  period_type: z.enum(['day', 'week', 'month', 'quarter', 'year']).optional().default('month'),
  start_date: z.string().optional(),
  end_date: z.string().optional()
});


export class StatisticsController {
  private statisticsService!: StatisticsService;

  constructor() {}

  init(fastify: any) {
    this.statisticsService = new StatisticsService(fastify);
  }

  /**
   * GET /statistics - Unified Statistics API
   * جلب البيانات الإحصائية مع فلاتر متعددة
   */
  async getStatistics(request: FastifyRequest, reply: FastifyReply) {
    try {
      const query = unifiedStatisticsSchema.parse(request.query);
      const { type } = query;

      switch (type) {
        case 'quick':
          return await this.handleQuickStats(reply);

        case 'aggregated':
          return await this.handleAggregatedStats(query, reply);

        case 'dimensional':
          return await this.handleDimensionalStats(query, reply);

        case 'trends':
          return await this.handleTrends(query, reply);

        case 'report':
          return await this.handlePeriodicReport(query, reply);

        case 'comparison':
          return await this.handleComparison(query, reply);

        case 'top-performers':
          return await this.handleTopPerformers(query, reply);

        case 'top-products':
          return await this.handleTopProducts(query, reply);

        case 'current-report':
          return await this.handleCurrentReport(query, reply);

        default:
          return reply.code(400).send({
            success: false,
            message: 'Invalid statistics type'
          });
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid query parameters',
          errors: error.errors
        });
      }

      request.server.log.error('Unified statistics error:', error);
      return reply.code(500).send({
        success: false,
        message: 'Failed to get statistics'
      });
    }
  }



  /**
   * GET /statistics/current-report/:period_type
   * جلب تقرير للفترة الحالية (اليوم، الأسبوع، الشهر الحالي)
   */
  async getCurrentReport(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { period_type } = request.params as {
        period_type: 'day' | 'week' | 'month' | 'quarter' | 'year';
      };

      if (!['day', 'week', 'month', 'quarter', 'year'].includes(period_type)) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid period type. Must be one of: day, week, month, quarter, year'
        });
      }

      // تحديد التاريخ الحالي حسب نوع الفترة
      const today = new Date();
      let currentPeriodStart: Date;

      switch (period_type) {
        case 'day':
          currentPeriodStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
          break;
        case 'week':
          currentPeriodStart = new Date(today);
          currentPeriodStart.setDate(today.getDate() - today.getDay()); // بداية الأسبوع
          break;
        case 'month':
          currentPeriodStart = new Date(today.getFullYear(), today.getMonth(), 1);
          break;
        case 'quarter':
          const quarter = Math.floor(today.getMonth() / 3);
          currentPeriodStart = new Date(today.getFullYear(), quarter * 3, 1);
          break;
        case 'year':
          currentPeriodStart = new Date(today.getFullYear(), 0, 1);
          break;
      }

      const report = await this.statisticsService.getPeriodicReport(period_type, currentPeriodStart);

      return reply.send({
        success: true,
        data: {
          ...report,
          current_period_info: {
            type: period_type,
            start_date: currentPeriodStart.toISOString().split('T')[0],
            is_current: true,
            generated_at: new Date().toISOString()
          }
        }
      });
    } catch (error) {
      request.server.log.error('Current report error:', error);
      return reply.code(500).send({
        success: false,
        message: 'Failed to get current period report',
        error: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
      });
    }
  }


  private async handleQuickStats(reply: FastifyReply) {
    const quickStats = await this.statisticsService.getAllStatistics();
    return reply.send({
      success: true,
      data: quickStats
    });
  }

  private async handleAggregatedStats(query: any, reply: FastifyReply) {
    const filters: any = {
      period_type: query.period_type,
      offset: query.offset
    };

    if (query.period_start) {
      filters.start_date = new Date(query.period_start);
    }
    if (query.period_end) {
      filters.end_date = new Date(query.period_end);
    }

    const stats = await this.statisticsService.getAggregatedStats(filters);

    return reply.send({
      success: true,
      data: stats,
      pagination: {
        offset: query.offset,
        total: stats.length
      }
    });
  }

  private async handleDimensionalStats(query: any, reply: FastifyReply) {
    const filters: any = {
      period_type: query.period_type,
      dim_type: query.dim_type,
      dim_id: query.dim_id,
      offset: query.offset
    };

    if (query.period_start) {
      filters.start_date = new Date(query.period_start);
    }
    if (query.period_end) {
      filters.end_date = new Date(query.period_end);
    }

    const stats = await this.statisticsService.getDimensionalStats(filters);

    return reply.send({
      success: true,
      data: stats,
      pagination: {
        offset: query.offset,
        total: stats.length
      }
    });
  }

  private async handleTrends(query: any, reply: FastifyReply) {
    if (!query.period_start || !query.period_end) {
      return reply.code(400).send({
        success: false,
        message: 'period_start and period_end are required for trends'
      });
    }

    const startDate = new Date(query.period_start);
    const endDate = new Date(query.period_end);

    const trends = await this.statisticsService.getSalesTrends(
      query.period_type,
      startDate,
      endDate,
      query.dim_type,
      query.dim_id
    );

    return reply.send({
      success: true,
      data: trends
    });
  }

  private async handlePeriodicReport(query: any, reply: FastifyReply) {
    if (!query.period_type || !query.period_start) {
      return reply.code(400).send({
        success: false,
        message: 'period_type and period_start are required for report'
      });
    }

    const periodStartDate = new Date(query.period_start);
    const report = await this.statisticsService.getPeriodicReport(query.period_type, periodStartDate);

    return reply.send({
      success: true,
      data: report
    });
  }

  private async handleComparison(query: any, reply: FastifyReply) {
    if (!query.period_type || !query.period_start || !query.compare_with) {
      return reply.code(400).send({
        success: false,
        message: 'period_type, period_start, and compare_with are required for comparison'
      });
    }

    const currentDate = new Date(query.period_start);
    const previousDate = new Date(query.compare_with);

    const comparison = await this.statisticsService.compareAggregatedStatsBetweenPeriods(
      query.period_type,
      currentDate,
      previousDate
    );

    return reply.send({
      success: true,
      data: comparison
    });
  }

  private async handleTopPerformers(query: any, reply: FastifyReply) {
    if (!query.period_type || !query.period_start || !query.dim_type) {
      return reply.code(400).send({
        success: false,
        message: 'period_type, period_start, and dim_type are required for top-performers'
      });
    }

    const periodStartDate = new Date(query.period_start);

    let topPerformers;
    switch (query.dim_type) {
      case 'city':
        topPerformers = await this.statisticsService.getTopCitiesByPeriod(query.period_type, periodStartDate);
        break;
      case 'category':
        topPerformers = await this.statisticsService.getTopCategoriesByPeriod(query.period_type, periodStartDate);
        break;
      case 'admin':
        topPerformers = await this.statisticsService.getAdminPerformanceByPeriod(query.period_type, periodStartDate);
        break;
    }

    return reply.send({
      success: true,
      data: topPerformers
    });
  }

  private async handleTopProducts(query: any, reply: FastifyReply) {
    let topProducts;

    if (query.period_type && query.period_start) {
      const periodStartDate = new Date(query.period_start);
      topProducts = await this.statisticsService.getTopProductsFromStats(query.period_type, periodStartDate);
    } else {
      // Default to today
      topProducts = await this.statisticsService.getTodayTopProductsFromStats();
    }

    return reply.send({
      success: true,
      data: topProducts
    });
  }

  private async handleCurrentReport(query: any, reply: FastifyReply) {
    if (!query.period_type) {
      return reply.code(400).send({
        success: false,
        message: 'period_type is required for current-report'
      });
    }

    return await this.getCurrentReport({ params: { period_type: query.period_type } } as any, reply);
  }


  /**
   * GET /statistics/dashboard - Dashboard Data API
   * جلب البيانات الأساسية للـ Dashboard
   */
  async getDashboardData(request: FastifyRequest, reply: FastifyReply) {
    try {
      const query = dashboardSchema.parse(request.query);

      // جلب الإحصائيات السريعة
      const quickStats = await this.statisticsService.getAllStatistics();

      // جلب إحصائيات المدن لليوم
      const citiesStats = await this.statisticsService.getTodayCitiesStats();

      // جلب إحصائيات المنتجات
      const productsStats = await this.statisticsService.getProductsStats();

      return reply.send({
        success: true,
        data: {
          // البيانات الأساسية
          sales_today: quickStats.sales_today || 0,
          orders_today: quickStats.orders_today || 0,
          orders_delivered_today: quickStats.orders_delivered_today || 0,
          sales_monthly_amount: quickStats.sales_monthly_amount || 0,
          orders_total: quickStats.orders_total || 0,
          products_total: productsStats.total_products || 0,
          products_active: productsStats.active_products || 0,
          products_out_of_stock: productsStats.out_of_stock_products || 0,

          // إحصائيات المدن
          cities_today: citiesStats,

          // إحصائيات المنتجات التفصيلية
          products_stats: productsStats,

          // معلومات إضافية
          generated_at: new Date().toISOString()
        }
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid query parameters',
          errors: error.errors
        });
      }

      request.server.log.error('Dashboard data error:', error);
      return reply.code(500).send({
        success: false,
        message: 'Failed to get dashboard data'
      });
    }
  }

  /**
   * GET /statistics/trends - Sales Trends API
   * جلب اتجاهات المبيعات والطلبات
   */
  async getSalesTrends(request: FastifyRequest, reply: FastifyReply) {
    try {
      const query = trendsSchema.parse(request.query);

      let startDate: Date;
      let endDate: Date;

      // تحديد نطاق التواريخ
      if (query.start_date && query.end_date) {
        startDate = new Date(query.start_date);
        endDate = new Date(query.end_date);
      } else {
        // افتراضياً: الشهر الحالي
        const now = new Date();
        endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0); // نهاية الشهر
        startDate = new Date(now.getFullYear(), now.getMonth(), 1); // بداية الشهر
      }

      const trends = await this.statisticsService.getSalesTrends(
        query.period_type || 'month',
        startDate,
        endDate,
        query.dim_type,
        query.dim_id
      );

      return reply.send({
        success: true,
        data: trends,
        metadata: {
          period_type: query.period_type || 'month',
          start_date: startDate.toISOString().split('T')[0],
          end_date: endDate.toISOString().split('T')[0],
          total_points: trends.length
        }
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid query parameters',
          errors: error.errors
        });
      }

      request.server.log.error('Sales trends error:', error);
      return reply.code(500).send({
        success: false,
        message: 'Failed to get sales trends'
      });
    }
  }

  /**
   * GET /statistics/top-products - Top Products API
   * جلب أفضل المنتجات مبيعاً
   */
  async getTopProducts(request: FastifyRequest, reply: FastifyReply) {
    try {
      const query = topProductsSchema.parse(request.query);

      let topProducts;

      if (query.period_type && query.period_start) {
        const periodStartDate = new Date(query.period_start);
        topProducts = await this.statisticsService.getTopProductsFromStats(query.period_type, periodStartDate);
      } else {
        // Default to today
        topProducts = await this.statisticsService.getTodayTopProductsFromStats();
      }

      // تحويل البيانات لتتناسب مع frontend
      const formattedProducts = topProducts.map(product => ({
        product_id: product.product_id,
        product_name: product.product_name,
        orders_count: product.orders_count,
        total_sales: product.total_sales
      }));

      return reply.send({
        success: true,
        data: formattedProducts,
        metadata: {
          period_type: query.period_type || 'day',
          period_start: query.period_start || new Date().toISOString().split('T')[0],
          total_products: formattedProducts.length,
          limit: query.limit
        }
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid query parameters',
          errors: error.errors
        });
      }

      request.server.log.error('Top products error:', error);
      return reply.code(500).send({
        success: false,
        message: 'Failed to get top products'
      });
    }
  }

  /**
   * GET /statistics/products-stats - Products Stats API
   * جلب إحصائيات المنتجات الأساسية
   */
  async getProductsStats(request: FastifyRequest, reply: FastifyReply) {
    try {
      const productsStats = await this.statisticsService.getProductsStats();

      return reply.send({
        success: true,
        data: productsStats,
        metadata: {
          generated_at: new Date().toISOString(),
          data_source: 'database'
        }
      });
    } catch (error) {
      request.server.log.error('Products stats error:', error);
      return reply.code(500).send({
        success: false,
        message: 'Failed to get products statistics'
      });
    }
  }

  /**
   * GET /statistics/export - Export Statistics API
   * تصدير البيانات الإحصائية
   */
  async exportStatistics(request: FastifyRequest, reply: FastifyReply) {
    try {
      const query = exportSchema.parse(request.query);

      let exportData: any;
      let filename: string;

      switch (query.type) {
        case 'comprehensive':
          // جلب تقرير شامل
          const periodStart = query.period_start ? new Date(query.period_start) : new Date();
          const report = await this.statisticsService.getPeriodicReport(query.period_type || 'month', periodStart);
          exportData = report;
          filename = `comprehensive-report-${query.period_type || 'month'}-${periodStart.toISOString().split('T')[0]}`;
          break;

        case 'trends':
          // جلب اتجاهات المبيعات
          const startDate = query.start_date ? new Date(query.start_date) : new Date(new Date().setMonth(new Date().getMonth() - 1));
          const endDate = query.end_date ? new Date(query.end_date) : new Date();
          const trends = await this.statisticsService.getSalesTrends(
            query.period_type || 'month',
            startDate,
            endDate
          );
          exportData = trends;
          filename = `trends-${query.period_type || 'month'}-${startDate.toISOString().split('T')[0]}`;
          break;

        case 'aggregated':
          // جلب الإحصائيات المجمعة
          const aggregated = await this.statisticsService.getAggregatedStats({
            period_type: query.period_type || 'month'
          });
          exportData = aggregated;
          filename = `aggregated-stats-${query.period_type || 'month'}-${new Date().toISOString().split('T')[0]}`;
          break;

        default:
          return reply.code(400).send({
            success: false,
            message: 'Invalid export type'
          });
      }

      if (query.format === 'csv') {
        const csvData = this.convertToCSV(exportData);
        return reply
          .header('Content-Type', 'text/csv')
          .header('Content-Disposition', `attachment; filename="${filename}.csv"`)
          .send(csvData);
      } else {
        // JSON export
        return reply
          .header('Content-Type', 'application/json')
          .header('Content-Disposition', `attachment; filename="${filename}.json"`)
          .send({
            success: true,
            data: exportData,
            metadata: {
              type: query.type,
              format: query.format,
              period_type: query.period_type,
              generated_at: new Date().toISOString(),
              filename: filename
            }
          });
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid query parameters',
          errors: error.errors
        });
      }

      request.server.log.error('Export statistics error:', error);
      return reply.code(500).send({
        success: false,
        message: 'Failed to export statistics'
      });
    }
  }

  /**
   * GET /statistics/orders-stats - Orders Detailed Stats API
   * جلب إحصائيات الطلبات التفصيلية
   */
  async getOrdersStats(request: FastifyRequest, reply: FastifyReply) {
    try {
      const query = ordersStatsSchema.parse(request.query);

      let startDate: Date | undefined;
      let endDate: Date | undefined;

      if (query.start_date && query.end_date) {
        startDate = new Date(query.start_date);
        endDate = new Date(query.end_date);
      }

      const ordersStats = await this.statisticsService.getOrdersDetailedStats(
        query.period_type || 'month',
        startDate,
        endDate
      );

      return reply.send({
        success: true,
        data: ordersStats,
        metadata: {
          period_type: query.period_type || 'month',
          start_date: startDate?.toISOString().split('T')[0] || null,
          end_date: endDate?.toISOString().split('T')[0] || null,
          generated_at: new Date().toISOString()
        }
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid query parameters',
          errors: error.errors
        });
      }

      request.server.log.error('Orders stats error:', error);
      return reply.code(500).send({
        success: false,
        message: 'Failed to get orders statistics'
      });
    }
  }

  /**
   * GET /statistics/sales-stats - Sales Detailed Stats API
   * جلب إحصائيات المبيعات التفصيلية
   */
  async getSalesStats(request: FastifyRequest, reply: FastifyReply) {
    try {
      const query = salesStatsSchema.parse(request.query);

      let startDate: Date | undefined;
      let endDate: Date | undefined;

      if (query.start_date && query.end_date) {
        startDate = new Date(query.start_date);
        endDate = new Date(query.end_date);
      }

      const salesStats = await this.statisticsService.getSalesDetailedStats(
        query.period_type || 'month',
        startDate,
        endDate
      );

      return reply.send({
        success: true,
        data: salesStats,
        metadata: {
          period_type: query.period_type || 'month',
          start_date: startDate?.toISOString().split('T')[0] || null,
          end_date: endDate?.toISOString().split('T')[0] || null,
          generated_at: new Date().toISOString()
        }
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid query parameters',
          errors: error.errors
        });
      }

      request.server.log.error('Sales stats error:', error);
      return reply.code(500).send({
        success: false,
        message: 'Failed to get sales statistics'
      });
    }
  }

  /**
   * GET /statistics/customers-stats - Customers Stats API
   * جلب إحصائيات العملاء
   */
  async getCustomersStats(request: FastifyRequest, reply: FastifyReply) {
    try {
      const query = customersStatsSchema.parse(request.query);

      let startDate: Date | undefined;
      let endDate: Date | undefined;

      if (query.start_date && query.end_date) {
        startDate = new Date(query.start_date);
        endDate = new Date(query.end_date);
      }

      const customersStats = await this.statisticsService.getCustomersStats(
        query.period_type || 'month',
        startDate,
        endDate
      );

      return reply.send({
        success: true,
        data: customersStats,
        metadata: {
          period_type: query.period_type || 'month',
          start_date: startDate?.toISOString().split('T')[0] || null,
          end_date: endDate?.toISOString().split('T')[0] || null,
          generated_at: new Date().toISOString()
        }
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid query parameters',
          errors: error.errors
        });
      }

      request.server.log.error('Customers stats error:', error);
      return reply.code(500).send({
        success: false,
        message: 'Failed to get customers statistics'
      });
    }
  }

  /**
   * تحويل البيانات إلى CSV (مبسط)
   */
  private convertToCSV(data: any): string {
    try {
      // Handle different data types
      if (Array.isArray(data)) {
        if (data.length === 0) return '';

        // Get headers from first item
        const headers = Object.keys(data[0]);
        const csvRows = [
          headers.join(','),
          ...data.map(row => headers.map(header => {
            const value = row[header];
            // Handle different value types
            if (value === null || value === undefined) return '';
            if (typeof value === 'object') return JSON.stringify(value);
            return String(value);
          }).join(','))
        ];

        return csvRows.join('\n');
      }

      // Handle single object
      const aggregated = data.aggregated;
      if (!aggregated) return '';

      const headers = [
        'Period Type',
        'Period Start',
        'Sales Total',
        'New Orders',
        'Orders Delivered',
        'Orders Cancelled',
        'Orders Returned',
        'New Customers'
      ];

      const row = [
        aggregated.period_type || '',
        aggregated.period_start || '',
        aggregated.sales_total || 0,
        aggregated.new_orders || 0,
        aggregated.orders_delivered || 0,
        aggregated.orders_cancelled || 0,
        aggregated.orders_returned || 0,
        aggregated.new_customers || 0
      ];

      return [headers.join(','), row.join(',')].join('\n');
    } catch (error) {
      return 'Error generating CSV';
    }
  }
}