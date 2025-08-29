import { FastifyInstance } from 'fastify';
import bcrypt from 'bcrypt';
import { AdminWithoutPassword } from '../types';
import { CreateAdminData, UpdateAdminData } from '../utils/validation';
import { ActivityLogsService } from './activity-logs.service';
import { cache } from '../utils/cache';
import { Logger } from '../utils/logger';
import { AdminsCacheCacheManagement } from './cache/admins.cache';

import { PermissionsService } from './permissions.service';


export class AdminService {
  private activityLogsService: ActivityLogsService;
  private adminsCache: AdminsCacheCacheManagement;
  private permissionsService: PermissionsService;

  constructor(private fastify: FastifyInstance) {
    this.activityLogsService = new ActivityLogsService(fastify);
    this.adminsCache = new AdminsCacheCacheManagement();
    this.permissionsService = new PermissionsService(fastify);
  }

  async createAdmin(adminData: CreateAdminData, createdBy: string): Promise<AdminWithoutPassword> {
    const client = await this.fastify.pg.connect();
    try {
      await client.query('BEGIN');

      const hashedPassword = await bcrypt.hash(adminData.password, 12);

      const { rows: [newAdmin] } = await client.query(
        'INSERT INTO admins (name, email, role, password) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role, created_at',
        [adminData.name, adminData.email, adminData.role, hashedPassword]
      );

      const permissionValues = Object.entries(adminData.permissions).map(([tableName, p]) => 
        `('${newAdmin.id}', '${tableName}', ${p.can_add || false}, ${p.can_view || false}, ${p.can_edit || false}, ${p.can_delete || false}, '${createdBy}')`
      ).join(',');

      if (permissionValues) {
        await client.query(
          `INSERT INTO permissions (admin_id, table_name, can_add, can_view, can_edit, can_delete, granted_by) VALUES ${permissionValues}`
        );
      }

      await this.activityLogsService.log({
        admin_id: createdBy,
        event_type: 'create',
        table_name: 'admins',
        record_id: newAdmin.id,
      });

      await client.query('COMMIT');

      // العدادات تتحدث تلقائياً عبر database triggers
      this.fastify.log.info(`Admin created successfully: ${newAdmin.id}`);

      // حذف cache الصلاحيات لجميع الإداريين
      await this.permissionsService.invalidateAllCache();

      this.adminsCache.invalidate();

      return newAdmin;
    } catch (error) {
      await client.query('ROLLBACK');
      this.fastify.log.error('Create admin error:', error);
      throw new Error('Failed to create admin');
    } finally {
      client.release();
    }
  }

  async getAdmins(): Promise<AdminWithoutPassword[]> {
    const cachedAdmins = this.adminsCache.getAll();
    if (cachedAdmins) {
      this.fastify.log.info('////// Admins from cache //////');
      return cachedAdmins;
    }

    this.fastify.log.info('////// get admins from DB //////');

    try {
      const { rows } = await this.fastify.pg.query(`
        SELECT 
          a.id AS admin_id,
          a.name,
          a.email,
          a.role,
          a.created_at,
          p.table_name,
          p.can_view,
          p.can_add,
          p.can_edit,
          p.can_delete
        FROM admins a
        LEFT JOIN permissions p ON a.id = p.admin_id
        ORDER BY a.created_at DESC
      `);

      // إعادة بناء البيانات في السيرفر
      const adminMap = new Map<string, AdminWithoutPassword & { permissions: any }>();

      for (const row of rows) {
        const {
          admin_id, name, email, role, created_at,
          table_name, can_view, can_add, can_edit, can_delete
        } = row;

        // إذا لم يكن المدير موجودًا في الخريطة، أضفه
        if (!adminMap.has(admin_id)) {
          adminMap.set(admin_id, {
            id: admin_id,
            name,
            email,
            role,
            created_at,
            permissions: {},
          });
        }

        // أضف الصلاحيات إذا كانت موجودة
        if (table_name) {
          adminMap.get(admin_id)!.permissions[table_name] = {
            can_view,
            can_add,
            can_edit,
            can_delete
          };
        }
      }

      const result = Array.from(adminMap.values());

      this.adminsCache.setAll(result);
      return result;
    } catch (error) {
      this.fastify.log.error('Get admins error:', error);
      throw new Error('Failed to get admins');
    }
  }


  // async getAdminById(id: string): Promise<AdminWithoutPassword | null> {
  //   const cachedAdmin = this.adminsCache.getById(id);
  //   if (cachedAdmin) {
  //     this.fastify.log.info(`Admin ${id} from cache`);
  //     return cachedAdmin;
  //   }

  //   try {
  //     const { rows: [admin] } = await this.fastify.pg.query(`
  //       SELECT 
  //         a.id, a.name, a.email, a.role, a.created_at, 
  //         COALESCE(
  //           json_object_agg(
  //             p.table_name, 
  //             json_build_object(
  //               'can_view', p.can_view, 
  //               'can_add', p.can_add, 
  //               'can_edit', p.can_edit, 
  //               'can_delete', p.can_delete
  //             )
  //           ) FILTER (WHERE p.table_name IS NOT NULL),
  //           '{}'::json
  //         ) as permissions
  //       FROM admins a
  //       LEFT JOIN permissions p ON a.id = p.admin_id
  //       WHERE a.id = $1
  //       GROUP BY a.id
  //     `, [id]);

  //     if (admin) {
  //       this.adminsCache.setById(admin);
  //     }

  //     return admin || null;
  //   } catch (error) {
  //     this.fastify.log.error(`Get admin by id error: ${id}`, error);
  //     throw new Error('Failed to get admin');
  //   }
  // }



  async updateAdmin(
    id: string,
    adminData: UpdateAdminData,
    updatedBy: string
  ): Promise<void> {
    const client = await this.fastify.pg.connect();

    function buildUpdateQueryFields(data: Record<string, any>) {
      const keys = Object.keys(data);
      const setClauses = keys.map((key, i) => `"${key}" = $${i + 2}`);
      const values = Object.values(data);
      return {
        setClause: setClauses.join(', '),
        values,
      };
    }

    try {
      await client.query('BEGIN');

      const { rows: [oldAdmin] } = await client.query(
        'SELECT role FROM admins WHERE id = $1',
        [id]
      );
      if (!oldAdmin) {
        throw new Error('Admin not found');
      }

      const updateFields: Partial<UpdateAdminData> = {};
      if(adminData.name) updateFields.name = adminData.name;
      if(adminData.email) updateFields.email = adminData.email;
      if(adminData.role) updateFields.role = adminData.role;
      let hashedPassword = ""
      if(adminData.password) {
        hashedPassword = await bcrypt.hash(adminData.password, 12);
        updateFields.password = hashedPassword;
      }


      if (adminData.role && adminData.role !== oldAdmin.role) {
        if (adminData.role === 'super_admin') {
          // إذا أصبح Super Admin → حذف جميع الصلاحيات
          await client.query('DELETE FROM permissions WHERE admin_id = $1', [id]);
        } else if (oldAdmin.role === 'super_admin' && adminData.permissions) {
          // إذا كان Super Admin وأصبح دور آخر → إرسال كل الصلاحيات من req
          await client.query('DELETE FROM permissions WHERE admin_id = $1', [id]);

          const permissionsEntries = Object.entries(adminData.permissions);
          if (permissionsEntries.length > 0) {
            const valuePlaceholders: string[] = [];
            const values: any[] = [];
            let paramIndex = 1;

            for (const [tableName, perm] of permissionsEntries) {
              valuePlaceholders.push(
                `($${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++})`
              );
              values.push(
                id,
                tableName,
                perm.can_add ?? false,
                perm.can_view ?? false,
                perm.can_edit ?? false,
                perm.can_delete ?? false,
                updatedBy
              );
            }

            const insertQuery = `
              INSERT INTO permissions 
              (admin_id, table_name, can_add, can_view, can_edit, can_delete, granted_by) 
              VALUES ${valuePlaceholders.join(', ')}
            `;

            await client.query(insertQuery, values);
          }
        }
      } else if (adminData.permissions) {
        // تحديث الصلاحيات العادية إذا لم يكن هناك تغيير في الدور
        await client.query('DELETE FROM permissions WHERE admin_id = $1', [id]);

        const permissionsEntries = Object.entries(adminData.permissions);
        if (permissionsEntries.length > 0) {
          const valuePlaceholders: string[] = [];
          const values: any[] = [];
          let paramIndex = 1;

          for (const [tableName, perm] of permissionsEntries) {
            valuePlaceholders.push(
              `($${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++})`
            );
            values.push(
              id,
              tableName,
              perm.can_add ?? false,
              perm.can_view ?? false,
              perm.can_edit ?? false,
              perm.can_delete ?? false,
              updatedBy
            );
          }

          const insertQuery = `
            INSERT INTO permissions 
            (admin_id, table_name, can_add, can_view, can_edit, can_delete, granted_by) 
            VALUES ${valuePlaceholders.join(', ')}
          `;

          await client.query(insertQuery, values);
        }
      }

      // تحديث بيانات الأدمن إذا كان هناك أي تغيير في الحقول الأخرى
      if (Object.keys(updateFields).length > 0) {
        const { setClause, values } = buildUpdateQueryFields(updateFields);
        await client.query(
          `UPDATE admins SET ${setClause} WHERE id = $1`,
          [id, ...values]
        );
      }

      await this.activityLogsService.log({
        admin_id: updatedBy,
        event_type: 'update',
        table_name: 'admins',
        record_id: id,
      });

      await client.query('COMMIT');
      
      // حذف cache الصلاحيات لجميع الإداريين
      await this.permissionsService.invalidateAllCache();
      
      this.adminsCache.invalidate();

      return;
    } catch (error: any) {
      await client.query('ROLLBACK');
      this.fastify.log.error(`Update admin error: ${id} - ${error.message}`, { error });
      throw new Error('Failed to update admin');
    } finally {
      client.release();
    }
  }



  async deleteAdmin(id: string, deletedBy: string): Promise<void> {
    const client = await this.fastify.pg.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM permissions WHERE admin_id = $1', [id]);
      await client.query('DELETE FROM activity_logs WHERE admin_id = $1',[id]);
      await client.query('DELETE FROM admins WHERE id = $1', [id]);

      await this.activityLogsService.log({
        admin_id: deletedBy,
        event_type: 'delete',
        table_name: 'admins',
        record_id: id,
      });

      await client.query('COMMIT');
      
      // حذف cache الصلاحيات لجميع الإداريين
      await this.permissionsService.invalidateAllCache();
      
      this.adminsCache.invalidate();
    } catch (error: any) {
      await client.query('ROLLBACK');
      this.fastify.log.error(`Delete admin error: ${id}`, error);
      throw new Error(error.message || 'Failed to delete admin');
    } finally {
      client.release();
    }
  }
}