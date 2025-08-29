import { FastifyRequest, FastifyReply } from 'fastify';
import { Logger } from '../utils/logger';

const logger = new Logger('SessionDebug');

export async function sessionDebugMiddleware(request: FastifyRequest, reply: FastifyReply) {
  // Log session information for debugging
  const sessionId = request.sessionId;
  const hasSession = !!request.session;
  const hasAdmin = !!(request.session as any)?.admin;
  
  logger.debug(`Request to ${request.url}`, {
    sessionId,
    hasSession,
    hasAdmin,
    method: request.method,
    userAgent: request.headers['user-agent']?.substring(0, 50)
  });

  // Continue to next handler
}
