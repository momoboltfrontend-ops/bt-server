import { FastifyInstance } from 'fastify';
import { AdminsController } from '../controllers/admins.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

export async function adminsRoutes(fastify: FastifyInstance) {
  const adminsController = new AdminsController();
  adminsController.init(fastify);

  // Protected routes
  fastify.register(async function(fastify) {
    fastify.addHook('preHandler', authenticate);

    // Admin management (super_admin only)
    fastify.register(async function(fastify) {
        fastify.addHook('preHandler', authorize({ table: 'admins', action: 'view' }));
        fastify.get('/', adminsController.getAdmins.bind(adminsController));
    });

    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'admins', action: 'add' }));
      fastify.post('/', adminsController.createAdmin.bind(adminsController));
    });

    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'admins', action: 'edit' }));
      fastify.patch('/:id', adminsController.updateAdmin.bind(adminsController));
    });

    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'admins', action: 'delete' }));
      fastify.delete('/:id', adminsController.deleteAdmin.bind(adminsController));
    });
  });

}