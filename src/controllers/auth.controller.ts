import { FastifyRequest, FastifyReply } from 'fastify';
import { AuthService } from '../services/auth.service';
import { PermissionsService } from '../services/permissions.service';
import { adminLoginSchema, createAdminSchema } from '../utils/validation';
import { PermissionRow } from '../types';

export class AuthController {
  private authService!: AuthService;

  constructor() {}

  init(fastify: any) {
    this.authService = new AuthService(fastify);
  }

  async login(request: FastifyRequest, reply: FastifyReply) {
    try {
      const loginData = adminLoginSchema.parse(request.body);
      
      const { admin, sessionData } = await this.authService.login(loginData, request);

      // Set session
      request.session.admin = sessionData;

      // Get permissions using the new service (cache-first)
      const permissionsService = new PermissionsService(request.server);
      const adminPermissions = await permissionsService.getAdminPermissions(admin.id);

      return reply.send({
        success: true,
        message: 'Login successful',
        admin: { ...admin, permissions: adminPermissions }
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'ZodError') {
        return reply.code(400).send({
          success: false,
          message: 'Validation error',
          errors: (error as any).errors
        });
      }
      return reply.code(400).send({
        success: false,
        message: error instanceof Error ? error.message : 'Login failed'
      });
    }
  }

  async logout(request: FastifyRequest, reply: FastifyReply) {
    try {
      const adminId = request.session?.admin?.adminId;
      
      if (adminId) {
        await this.authService.logout(adminId, request);
      }

      request.session.destroy();

      return reply.send({
        success: true,
        message: 'Logout successful'
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Logout failed'
      });
    }
  }

  async createAdmin(request: FastifyRequest, reply: FastifyReply) {
    try {
      const adminData = createAdminSchema.parse(request.body);
      const createdBy = request.admin!.id;
      
      // التحقق من عدم وجود admin بنفس البريد الإلكتروني
      const { rows } = await request.server.pg.query('SELECT id FROM admins WHERE email = $1', [adminData.email]);
      const existingAdmin = rows[0];

      if (existingAdmin) {
        return reply.code(400).send({
          success: false,
          message: 'Admin with this email already exists'
        });
      }

      const newAdmin = await this.authService.createAdmin(adminData, createdBy);
      
      return reply.code(201).send({
        success: true,
        message: 'Admin created successfully',
        data: { admin: newAdmin }
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'ZodError') {
        return reply.code(400).send({
          success: false,
          message: 'Validation error',
          errors: (error as any).errors
        });
      }
      return reply.code(400).send({
        success: false,
        message: error instanceof Error ? error.message : 'Failed to create admin'
      });
    }
  }

  async getAdmins(request: FastifyRequest, reply: FastifyReply) {
    try {
      const admins = await this.authService.getAdmins();
      
      return reply.send({
        success: true,
        data: { admins }
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to get admins'
      });
    }
  }

  async getProfile(request: FastifyRequest, reply: FastifyReply) {
    try {
      const admin = request.admin;

      if(!admin) {
        return reply.code(400).send({
          success: false,
          message: 'something went wrong, try login again!'
        });
      }

      // Get permissions using the new service (cache-first)
      const permissionsService = new PermissionsService(request.server);
      const adminPermissions = await permissionsService.getAdminPermissions(admin.id);

      return reply.send({
        success: true,
        admin: { ...admin, permissions: adminPermissions }
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to get profile'
      });
    }
  }
}