import { FastifyInstance } from 'fastify';
import { CitiesController } from '../controllers/cities.controller';
import { authenticate, optionalAuth } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

export async function citiesRoutes(fastify: FastifyInstance) {
  const citiesController = new CitiesController();
  citiesController.init(fastify);

  // Public routes - استخدام optionalAuth للتحقق الاختياري من الـ admin
  fastify.get('/', { preHandler: optionalAuth }, citiesController.getCities.bind(citiesController));
  fastify.get('/:id', { preHandler: optionalAuth }, citiesController.getCityById.bind(citiesController));

  // Protected routes
  fastify.register(async function(fastify) {
    fastify.addHook('preHandler', authenticate);

    fastify.register(async function(fastify) {
        fastify.addHook('preHandler', authorize({ table: 'cities', action: 'add' }));

        fastify.post('/', citiesController.createCity.bind(citiesController));
    });

    fastify.register(async function(fastify) {
        fastify.addHook('preHandler', authorize({ table: 'cities', action: 'edit' }));
        fastify.patch('/:id', citiesController.updateCity.bind(citiesController));
    });

    fastify.register(async function(fastify) {
        fastify.addHook('preHandler', authorize({ table: 'cities', action: 'delete' }));
        fastify.delete('/:id', citiesController.deleteCity.bind(citiesController));
    });
  });
}