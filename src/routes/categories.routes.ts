import { FastifyInstance } from 'fastify';
import { CategoriesController } from '../controllers/categories.controller';
import { authenticate, optionalAuth } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

export async function categoriesRoutes(fastify: FastifyInstance) {
  const categoriesController = new CategoriesController();
  categoriesController.init(fastify);

  // Public routes - anyone can view categories
  // استخدام optionalAuth للتحقق الاختياري من الـ admin
  fastify.get('/:id',
    { preHandler: optionalAuth },
    categoriesController.getCategoryById.bind(categoriesController)
  );

  fastify.get('/',
    { preHandler: optionalAuth },
    categoriesController.getCategories.bind(categoriesController)
  );


    // Protected routes - require authentication and authorization
  fastify.register(async function(fastify) {
    fastify.addHook('preHandler', authenticate);

    // Create categories

    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'categories', action: 'add' }));
      fastify.post('/', categoriesController.createCategory.bind(categoriesController));
    });

    // Update categories
    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'categories', action: 'edit' }));
      fastify.patch('/:id', categoriesController.updateCategory.bind(categoriesController));
    });

    // Delete categories
    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'categories', action: 'delete' }));
      fastify.delete('/:id', categoriesController.deleteCategory.bind(categoriesController));
    });
  });
}