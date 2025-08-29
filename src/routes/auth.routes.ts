import { FastifyInstance } from 'fastify';
import { AuthController } from '../controllers/auth.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

export async function authRoutes(fastify: FastifyInstance) {
  const authController = new AuthController();
  authController.init(fastify);

  // Public routes
  fastify.post('/login', authController.login.bind(authController));


  // Protected routes
  fastify.register(async function(fastify) {
    fastify.addHook('preHandler', authenticate);

    fastify.get('/profile', authController.getProfile.bind(authController));

    fastify.post('/logout', authController.logout.bind(authController));

    fastify.get('/me', authController.getProfile.bind(authController));

    // Admin management (super_admin only)
    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'admins', action: 'view' }));
      fastify.get('/admins', authController.getAdmins.bind(authController));
    });

    fastify.register(async function(fastify) {
      fastify.addHook('preHandler', authorize({ table: 'admins', action: 'add' }));
      fastify.post('/admins', authController.createAdmin.bind(authController));
    });
  });

}