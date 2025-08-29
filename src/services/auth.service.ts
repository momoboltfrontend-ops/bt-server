import { FastifyInstance } from 'fastify';
import bcrypt from 'bcrypt';
import { Admin, SessionData, AdminWithoutPassword } from '../types';
import { AdminLoginData, CreateAdminData } from '../utils/validation';
import { ActivityLogsService } from './activity-logs.service';

export class AuthService {
  private activityLogsService: ActivityLogsService;

  constructor(private fastify: FastifyInstance) {
    this.activityLogsService = new ActivityLogsService(fastify);
  }

  async login(loginData: AdminLoginData, request: any): Promise<{ admin: AdminWithoutPassword; sessionData: SessionData }> {
    try {
      const { email, password } = loginData;

      // Find admin by email
      const { rows } = await this.fastify.pg.query<Admin>(
        'SELECT * FROM admins WHERE email = $1',
        [email]
      );
      const admin = rows[0];

      if (!admin) {
        throw new Error('Invalid credentials');
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(password, admin.password);
      if (!isPasswordValid) {
        throw new Error('Invalid credentials');
      }

      // Create session data
      const sessionData: SessionData = {
        adminId: admin.id,
        role: admin.role,
        email: admin.email
      };

      // Log login activity
      await this.activityLogsService.log({
        admin_id: admin.id,
        event_type: 'login',
        ip_address: request.ip,
        user_agent: request.headers['user-agent']
      });

      // Return admin without password
      const adminWithoutPassword: AdminWithoutPassword = {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        created_at: admin.created_at
      };

      return { admin: adminWithoutPassword, sessionData };
    } catch (error) {
      this.fastify.log.error('Login error:', error);
      throw error;
    }
  }

  async logout(adminId: string, request: any): Promise<void> {
    try {
      // Log logout activity
      await this.activityLogsService.log({
        admin_id: adminId,
        event_type: 'logout',
        ip_address: request.ip,
        user_agent: request.headers['user-agent']
      });
    } catch (error) {
      this.fastify.log.error('Logout error:', error);
    }
  }

  async createAdmin(adminData: CreateAdminData, createdBy: string): Promise<AdminWithoutPassword> {
    try {
      // Hash password
      const hashedPassword = await bcrypt.hash(adminData.password, 12);

      // Create admin
      const { rows } = await this.fastify.pg.query<Admin>(
        'INSERT INTO admins (name, email, password, role) VALUES ($1, $2, $3, $4) RETURNING *',
        [adminData.name, adminData.email, hashedPassword, adminData.role]
      );
      const newAdmin = rows[0];

      if (!newAdmin) {
        throw new Error('Failed to create admin');
      }

      // Log creation activity
      await this.activityLogsService.log({
        admin_id: createdBy,
        event_type: 'create',
        table_name: 'admins',
        record_id: newAdmin.id,
        new_values: { email: newAdmin.email, role: newAdmin.role, name: newAdmin.name }
      });

      // Return admin without password
      const adminWithoutPassword: AdminWithoutPassword = {
        id: newAdmin.id,
        name: newAdmin.name,
        email: newAdmin.email,
        role: newAdmin.role,
        created_at: newAdmin.created_at
      };

      return adminWithoutPassword;
    } catch (error) {
      this.fastify.log.error('Create admin error:', error);
      throw new Error('Failed to create admin');
    }
  }

  async getAdmins(): Promise<AdminWithoutPassword[]> {
    try {
      const { rows } = await this.fastify.pg.query<AdminWithoutPassword>(
        'SELECT id, name, email, role, created_at FROM admins ORDER BY created_at DESC'
      );

      return rows || [];
    } catch (error) {
      this.fastify.log.error('Get admins error:', error);
      throw new Error('Failed to get admins');
    }
  }
}