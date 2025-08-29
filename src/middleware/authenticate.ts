import { FastifyRequest, FastifyReply } from 'fastify';
import { AdminWithoutPassword } from '../types';

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  try {
    if (!request.session?.admin) {
      return reply.code(401).send({
        success: false,
        message: 'Authentication required'
      });
    }

    // Verify admin still exists and is active
    const { rows } = await request.server.pg.query(
      'SELECT id, role, name, email FROM admins WHERE id = $1',
      [request.session.admin.adminId]
    );

    const admin = rows[0];

    if (!admin) {
      request.session.destroy();
      return reply.code(401).send({
        success: false,
        message: 'Invalid session'
      });
    }

    // Update session data only if it has changed
    const currentSession = request.session.admin;
    const needsUpdate =
      currentSession.adminId !== admin.id ||
      currentSession.role !== admin.role ||
      currentSession.email !== admin.email;

    if (needsUpdate) {
      request.session.admin = {
        adminId: admin.id,
        role: admin.role,
        email: admin.email
      };
    }

    // Add admin info to request for use in routes
    request.admin = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role as 'super_admin' | 'admin',
      created_at: ''
    };
  } catch (error) {
    request.server.log.error('Authentication error:', error);
    return reply.code(500).send({
      success: false,
      message: 'Authentication error'
    });
  }
}

/**
 * Middleware اختياري للتحقق من الـ admin
 * يستخدم في الـ routes العامة لتحديد ما إذا كان المستخدم admin أم لا
 * لا يمنع الوصول، فقط يضع معلومات الـ admin في الـ request
 */
export async function optionalAuth(request: FastifyRequest, reply: FastifyReply) {
  try {
    // إذا لم يكن هناك session أو admin، نستمر بدون إعداد request.admin
    if (!request.session?.admin) {
      return; // استمر بدون admin
    }

    // Verify admin still exists and is active
    const { rows } = await request.server.pg.query(
      'SELECT id, role, name, email FROM admins WHERE id = $1',
      [request.session.admin.adminId]
    );

    const admin = rows[0];

    if (!admin) {
      // لا نحذف الـ session، فقط نستمر بدون admin
      request.server.log.warn('Admin not found, continuing without admin info');
      return;
    }

    // Update session data only if it has changed
    const currentSession = request.session.admin;
    const needsUpdate =
      currentSession.adminId !== admin.id ||
      currentSession.role !== admin.role ||
      currentSession.email !== admin.email;

    if (needsUpdate) {
      request.session.admin = {
        adminId: admin.id,
        role: admin.role,
        email: admin.email
      };
    }

    // Add admin info to request for use in routes
    request.admin = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role as 'super_admin' | 'admin',
      created_at: ''
    };

    request.server.log.debug(`Optional auth: Admin ${admin.id} authenticated`);
  } catch (error) {
    request.server.log.error('Optional authentication error:', error);
    // في حالة الخطأ، نستمر بدون admin
    request.server.log.warn('Continuing without admin info due to error');
  }
}