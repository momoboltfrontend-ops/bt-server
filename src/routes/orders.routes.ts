import { FastifyInstance } from 'fastify';
import { OrdersController } from '../controllers/orders.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

export async function ordersRoutes(fastify: FastifyInstance) {
  const ordersController = new OrdersController();
  ordersController.init(fastify);

  // Public route - anyone can create orders (customers)
  fastify.post('/', ordersController.createOrderByCustomer.bind(ordersController));

  // Protected routes - require authentication and authorization
  fastify.register(async function(fastify) {
    fastify.addHook('preHandler', authenticate);

    // Create order - requires permission
    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'orders', action: 'add' }));
      fastify.post('/admin', ordersController.createOrderByAdmin.bind(ordersController));
    });


    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'orders', action: 'view' }));
      fastify.get('/recent', ordersController.getRecentOrders.bind(ordersController));
      fastify.get('/search', ordersController.searchOrders.bind(ordersController));
    });

    // View orders - requires permission
    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'orders', action: 'view' }));
      fastify.get('/', ordersController.getOrders.bind(ordersController));
      fastify.get('/:id', ordersController.getOrderById.bind(ordersController));
    });

    // Update order status - requires edit permission
    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'orders', action: 'edit' }));
      fastify.patch('/:id', ordersController.updateOrder.bind(ordersController));
    });

    // Delete orders - requires delete permission
    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'orders', action: 'delete' }));
      fastify.delete('/:id', ordersController.deleteOrder.bind(ordersController));
    });
  });
}