import dotenv from 'dotenv';
dotenv.config();


import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import postgresPlugin from './plugins/postgres';
import sessionPlugin from './plugins/session';
import { authRoutes } from './routes/auth.routes';
import { productsRoutes } from './routes/products.routes';
import { categoriesRoutes } from './routes/categories.routes';
import { ordersRoutes } from './routes/orders.routes';
import { activityLogsRoutes } from './routes/activity_logs.routes';
import { Logger } from './utils/logger';

// cache
import cachePlugin from './plugins/cache';

// Debug middleware (temporary)
import { sessionDebugMiddleware } from './middleware/session-debug';

const logger = new Logger('Server');

import { statisticsRoutes } from './routes/statistics.routes';
import { adminsRoutes } from './routes/admins.routes';
import { ProductsService } from './services/products.service';
import { PermissionsService } from './services/permissions.service';
import { citiesRoutes } from './routes/cities.routes';

// Environment validation
const requiredEnvVars = [
  // 'SUPABASE_URL',
  // 'SUPABASE_SERVICE_ROLE_KEY',
  // 'SESSION_SECRET',
  'DATABASE_URL'
];

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    logger.error(`Missing required environment variable: ${envVar}`);
    process.exit(1);
  }
}

const fastify = Fastify({
  logger: {
    level: process.env.NODE_ENV === 'production' ? 'warn' : 'info'
  },
  connectionTimeout: 30000, // 30 seconds
  keepAliveTimeout: 65000,  // 65 seconds
  requestTimeout: 120000,   // 2 minutes for file uploads
  bodyLimit: 20 * 1024 * 1024 // 20MB body limit
});

async function start() {
  try {
    // Register plugins
    await fastify.register(cors, {
      origin: process.env.NODE_ENV === 'production' 
        ? (process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : false)
        : ['http://localhost:3000', 'http://localhost:3001', 'http://127.0.0.1:3000', 'http://192.168.0.104:3000'], // Common frontend ports
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
      exposedHeaders: ['Set-Cookie']
    });

    await fastify.register(multipart, {
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
        files: 10,
        fields: 30, // زيادة عدد الحقول لدعم المزيد من البيانات
        fieldSize: 1024 * 1024, // 1MB لكل حقل نصي
        fieldNameSize: 100, // حجم اسم الحقل
        headerPairs: 2000 // عدد رؤوس HTTP المسموح
      },
      attachFieldsToBody: false // Don't attach fields to body to avoid memory issues
    });

    await fastify.register(postgresPlugin, {
      connectionString: process.env.DATABASE_URL!
    });


    await fastify.register(sessionPlugin, {
      secret: process.env.SESSION_SECRET!
    });

    await fastify.register(cachePlugin);

    // Add session debug middleware (temporary for debugging)
    if (process.env.NODE_ENV !== 'production') {
      fastify.addHook('preHandler', sessionDebugMiddleware);
    }

    const productService = new ProductsService(fastify);
    await productService.warmUpCache(); // تحميل جميع المنتجات في cache عند بدء التشغيل

    // Warm up permissions cache
    const permissionsService = new PermissionsService(fastify);
    await permissionsService.warmUpCache();


    // API routes
    await fastify.register(adminsRoutes, { prefix: '/api/admins' });
    await fastify.register(authRoutes, { prefix: '/api/auth' });
    await fastify.register(productsRoutes, { prefix: '/api/products' });
    await fastify.register(categoriesRoutes, { prefix: '/api/categories' });
    await fastify.register(ordersRoutes, { prefix: '/api/orders' });
    await fastify.register(citiesRoutes, { prefix: '/api/cities'})
    await fastify.register(statisticsRoutes, { prefix: '/api/statistics' });
    await fastify.register(activityLogsRoutes, { prefix: '/api/activity-logs' });

    // tokens
    

    // Global error handler
    fastify.setErrorHandler((error, request, reply) => {
      logger.error('Global error handler:', error);
      
      const statusCode = error.statusCode || 500;
      const message = statusCode === 500 ? 'Internal Server Error' : error.message;
      
      reply.status(statusCode).send({
        success: false,
        message,
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
      });
    });

    // Start server
    const port = parseInt(process.env.PORT || '3001');
    const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : 'localhost';
    
    await fastify.listen({ port, host });
    
    logger.info(`Server running on http://${host}:${port}`);
    logger.info('Environment:', process.env.NODE_ENV);
    logger.info('Available routes:');
    console.log(fastify.printRoutes());
    
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('Received SIGTERM, shutting down gracefully');
  await fastify.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('Received SIGINT, shutting down gracefully');
  await fastify.close();
  process.exit(0);
});

start();