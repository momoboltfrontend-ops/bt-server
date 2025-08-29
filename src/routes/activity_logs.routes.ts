import { FastifyInstance } from 'fastify';
import { ActivityLogsController } from '../controllers/activity_logs.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

export async function activityLogsRoutes(fastify: FastifyInstance) {
  const activityLogsController = new ActivityLogsController();
  activityLogsController.init(fastify);

  // All activity logs routes require authentication and authorization
  fastify.register(async function(fastify) {
    fastify.addHook('preHandler', authenticate);

    // View activity logs - requires permission
    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'activity_logs', action: 'view' }));

      // Get all activity logs with filters
      fastify.get('/', activityLogsController.getActivityLogs.bind(activityLogsController));
      
      // Get recent activity logs (last 24 hours)
      fastify.get('/recent', activityLogsController.getRecentActivityLogs.bind(activityLogsController));
      
      // Get recent activity logs for specific admin
      fastify.get('/admin/:admin_id/recent', activityLogsController.getAdminRecentActivityLogs.bind(activityLogsController));
      
      // Get activity logs statistics
      fastify.get('/stats', activityLogsController.getActivityLogsStats.bind(activityLogsController));
    });

    // Cache management routes - requires admin permissions
    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'activity_logs', action: 'view' }));
      
      // Get cache statistics
      fastify.get('/cache/stats', activityLogsController.getCacheStats.bind(activityLogsController));
      
      // Clear cache
      fastify.delete('/cache', activityLogsController.clearCache.bind(activityLogsController));
      
      // ✅ Health check للنظام الجديد
      fastify.get('/health', activityLogsController.healthCheck.bind(activityLogsController));
    });
  });
}