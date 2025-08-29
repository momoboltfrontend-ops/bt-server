import { FastifyPluginAsync } from 'fastify';
import { Pool } from 'pg';
import fp from 'fastify-plugin';

export interface PostgresPluginOptions {
  connectionString: string;
}

const postgresPlugin: FastifyPluginAsync<PostgresPluginOptions> = async (fastify, options) => {
  // Create PostgreSQL connection pool
  const pool = new Pool({
    connectionString: options.connectionString,
    ssl: { rejectUnauthorized: false },
    max: 20, // Maximum number of clients in the pool
    idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
    connectionTimeoutMillis: 5000, // ← يُفضل رفعها إلى 5000ms
  });

  // Test connection
  try {
    const client = await pool.connect();
    await client.query('SELECT NOW()');
    client.release();
    fastify.log.info('PostgreSQL connected successfully');
  } catch (error) {
    fastify.log.error('Failed to connect to PostgreSQL:', error);
    throw error;
  }

  // Add pool to fastify instance
  fastify.decorate('pg', pool);

  // Graceful shutdown
  fastify.addHook('onClose', async () => {
    await pool.end();
    fastify.log.info('PostgreSQL pool closed');
  });
};

// Export plugin
export default fp(postgresPlugin);