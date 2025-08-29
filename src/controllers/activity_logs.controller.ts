import { FastifyRequest, FastifyReply } from 'fastify';
import { ActivityLogsService } from '../services/activity-logs.service';
import { activityLogQuerySchema } from '../utils/validation';

export class ActivityLogsController {
  private activityLogsService!: ActivityLogsService;

  constructor() {}

  init(fastify: any) {
    this.activityLogsService = new ActivityLogsService(fastify);
  }

  async getActivityLogs(request: FastifyRequest, reply: FastifyReply) {
    try {
      const queryData = activityLogQuerySchema.parse(request.query);
      
      // ✅ النظام الجديد - طريقتين فقط
      const options = {
        admin_id: queryData.admin_id,  // للطريقة الثانية (logs المدير)
        limit: queryData.limit || 50,
        offset: queryData.offset || 0
      };
      
      const result = await this.activityLogsService.getActivityLogs(options);
      
      return reply.send({
        success: true,
        data: result.data,
        count: result.count,
        hasMore: result.hasMore  // ✅ إضافة hasMore للـ frontend
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'ZodError') {
        return reply.code(400).send({
          success: false,
          message: 'Invalid query parameters',
          errors: (error as any).errors
        });
      }
      return reply.code(500).send({
        success: false,
        message: 'Failed to get activity logs'
      });
    }
  }

  async getRecentActivityLogs(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { limit = 20 } = request.query as { limit?: number };
      
      // ✅ استخدام النظام الجديد - الطريقة الأولى (جميع الـ logs)
      const result = await this.activityLogsService.getActivityLogs({
        limit,
        offset: 0
      });
      
      return reply.send({
        success: true,
        data: result.data,
        count: result.count,
        hasMore: result.hasMore
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to get recent activity logs'
      });
    }
  }

  async getAdminRecentActivityLogs(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { admin_id } = request.params as { admin_id: string };
      const { limit = 10 } = request.query as { limit?: number };
      
      if (!admin_id) {
        return reply.code(400).send({
          success: false,
          message: 'Admin ID is required'
        });
      }

      // ✅ استخدام النظام الجديد - الطريقة الثانية (logs المدير)
      const result = await this.activityLogsService.getActivityLogs({
        admin_id,
        limit,
        offset: 0
      });
      
      return reply.send({
        success: true,
        data: result.data,
        count: result.count,
        hasMore: result.hasMore
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to get admin recent activity logs'
      });
    }
  }

  async getActivityLogsStats(request: FastifyRequest, reply: FastifyReply) {
    try {
      // ✅ استخدام النظام الجديد - الإحصائيات السريعة
      const stats = await this.activityLogsService.getQuickStats();
      
      return reply.send({
        success: true,
        data: stats
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to get activity logs statistics'
      });
    }
  }

  async clearCache(request: FastifyRequest, reply: FastifyReply) {
    try {
      this.activityLogsService.clearCache();
      
      return reply.send({
        success: true,
        message: 'Activity logs cache cleared successfully'
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to clear activity logs cache'
      });
    }
  }

  async getCacheStats(request: FastifyRequest, reply: FastifyReply) {
    try {
      const stats = this.activityLogsService.getCacheStats();
      
      return reply.send({
        success: true,
        data: stats
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to get cache statistics'
      });
    }
  }

  async healthCheck(request: FastifyRequest, reply: FastifyReply) {
    try {
      // ✅ استخدام النظام الجديد - فحص صحة النظام
      const health = this.activityLogsService.healthCheck();
      
      return reply.send({
        success: true,
        data: health
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to perform health check'
      });
    }
  }
}