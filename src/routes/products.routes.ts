import { FastifyInstance } from 'fastify';
import { ProductsController } from '../controllers/products.controller';
import { authenticate, optionalAuth } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

export async function productsRoutes(fastify: FastifyInstance) {
  const productsController = new ProductsController();
  productsController.init(fastify);

  // Public routes - anyone can view products
  // استخدام optionalAuth للتحقق الاختياري من الـ admin
  fastify.get('/', { preHandler: optionalAuth }, productsController.getProducts.bind(productsController));
  fastify.get('/:id', { preHandler: optionalAuth }, productsController.getProductById.bind(productsController));

  // البحث السريع - متاح للجميع
  fastify.get('/search/quick', { preHandler: optionalAuth }, productsController.quickSearchProducts.bind(productsController));

  // Protected routes - require authentication and authorization
  fastify.register(async function(fastify) {
    fastify.addHook('preHandler', authenticate);

    // fastify.register(async function(fastify) {
    //   fastify.addHook('preHandler', authorize({ table: 'products', action: 'add' }));
    //   fastify.get('/', productsController.getProducts.bind(productsController));
    // });
    // Create products
    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'products', action: 'add' }));
      fastify.post('/', productsController.createProduct.bind(productsController));
    });

    // Update products
    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'products', action: 'edit' }));
      fastify.put('/:id', productsController.updateProduct.bind(productsController));
    });

    // Delete products
    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'products', action: 'delete' }));
      fastify.delete('/:id', productsController.deleteProduct.bind(productsController));
    });
  });
}