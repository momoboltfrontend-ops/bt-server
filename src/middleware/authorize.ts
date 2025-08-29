import { FastifyRequest, FastifyReply } from 'fastify';
import { PermissionsService } from '../services/permissions.service';

export interface AuthorizeOptions {
  table: string;
  action: 'view' | 'add' | 'edit' | 'delete' | Array<'view' | 'add' | 'edit' | 'delete'>;
}

export function authorize(options: AuthorizeOptions) {
  return async function (request: FastifyRequest, reply: FastifyReply) {
    try {
      const admin = request.admin;

      if (!admin) {
        return reply.code(401).send({
          success: false,
          message: 'Authentication required'
        });
      }

      // Super admin has all permissions
      if (admin.role === 'super_admin') {
        return;
      }

      // Initialize permissions service
      const permissionsService = new PermissionsService(request.server);

      // Normalize action(s) to an array
      const actions = Array.isArray(options.action) ? options.action : [options.action];

      // Check permissions using the service (cache-first approach)
      const hasPermission = await permissionsService.hasAnyPermission(
        admin.id,
        options.table,
        actions
      );

      if (!hasPermission) {
        return reply.code(403).send({
          success: false,
          message: `ليس لديك صلاحيات للقيام بهذه العملية`
        });
      }

      // Permission granted, continue
    } catch (error) {
      request.server.log.error('Authorization error:', error);
      return reply.code(500).send({
        success: false,
        message: 'Authorization error'
      });
    }
  };
}