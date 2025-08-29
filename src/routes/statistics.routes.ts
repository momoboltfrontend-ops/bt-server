import { StatisticsController } from "../controllers/statistics.controller";
import { FastifyInstance } from "fastify";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";

export async function statisticsRoutes(fastify: FastifyInstance) {
  const statisticsController = new StatisticsController();
  statisticsController.init(fastify);

  fastify.register(async function(fastify) {
    fastify.addHook('preHandler', authenticate);

    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'statistics', action: 'view' }));

      // Unified Statistics API
      fastify.get('/', statisticsController.getStatistics.bind(statisticsController));

      // Dashboard Data API
      fastify.get('/dashboard', statisticsController.getDashboardData.bind(statisticsController));

      // Sales Trends API
      fastify.get('/trends', statisticsController.getSalesTrends.bind(statisticsController));

      // Current Report API
      fastify.get('/current-report/:period_type', statisticsController.getCurrentReport.bind(statisticsController));

      // Top Products API
      fastify.get('/top-products', statisticsController.getTopProducts.bind(statisticsController));

      // Products Stats API
      fastify.get('/products-stats', statisticsController.getProductsStats.bind(statisticsController));

      // Orders Stats API
      fastify.get('/orders-stats', statisticsController.getOrdersStats.bind(statisticsController));

      // Sales Stats API
      fastify.get('/sales-stats', statisticsController.getSalesStats.bind(statisticsController));

      // Customers Stats API
      fastify.get('/customers-stats', statisticsController.getCustomersStats.bind(statisticsController));

      // Export Statistics API
      fastify.get('/export', statisticsController.exportStatistics.bind(statisticsController));
    });
  })
}