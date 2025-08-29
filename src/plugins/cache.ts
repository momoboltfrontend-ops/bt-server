import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import { cache, SmartCache } from '../utils/cache';

const cachePlugin: FastifyPluginAsync = async (fastify) => {
  // Register cache instance
  fastify.decorate('cache', cache);

  fastify.log.info('Cache plugin registered successfully');
}; 

declare module 'fastify' {
  interface FastifyInstance {
    cache: SmartCache;
  }
}

export default fp(cachePlugin);