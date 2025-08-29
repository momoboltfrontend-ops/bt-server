import { TablePermissions } from '../../types';
import { cache } from '../../utils/cache';
import { Logger } from '../../utils/logger';

export interface AdminPermissions {
  [tableName: string]: {
    can_view: boolean;
    can_add: boolean;
    can_edit: boolean;
    can_delete: boolean;
  };
}

export interface PermissionCacheData {
  adminId: string;
  permissions: AdminPermissions;
  lastUpdated: number;
}

// permission admins cache
export class PermissionAdminsCacheManagement {
  private logger = new Logger('PermissionAdminsCacheManagement');
  private readonly TTL = 10 * 60 * 1000; // 10 minutes in milliseconds
  private readonly TAGS = ['permissions'];

  /**
   * Get admin's permissions for a specific table
   */
  async getPermission(adminId: string, tableName: string): Promise<TablePermissions | null> {
    const adminPermissions = await this.getAdminPermissions(adminId);
    return adminPermissions?.permissions[tableName] || null;
  }

  /**
   * Get all permissions for an admin
   */
  async getAdminPermissions(adminId: string): Promise<PermissionCacheData | null> {
    const cacheKey = `admin_permissions:${adminId}`;
    const cachedData = cache.get<PermissionCacheData>(cacheKey);
    
    if (cachedData) {
      this.logger.debug(`Retrieved permissions for admin ${adminId} from cache`);
      return cachedData;
    }

    this.logger.debug(`Permissions for admin ${adminId} not found in cache`);
    return null;
  }

  /**
   * Cache all permissions for an admin
   */
  async setAdminPermissions(adminId: string, permissions: AdminPermissions): Promise<void> {
    const cacheKey = `admin_permissions:${adminId}`;
    const cacheData: PermissionCacheData = {
      adminId,
      permissions,
      lastUpdated: Date.now()
    };

    cache.set(cacheKey, cacheData, {
      ttl: this.TTL,
      tags: [...this.TAGS, `admin:${adminId}`]
    });

    this.logger.debug(`Cached permissions for admin ${adminId}`, { 
      tablesCount: Object.keys(permissions).length 
    });
  }

  /**
   * Check if admin has specific permission on table
   */
  async hasPermission(
    adminId: string, 
    tableName: string, 
    action: 'view' | 'add' | 'edit' | 'delete'
  ): Promise<boolean | null> {
    const permission = await this.getPermission(adminId, tableName);
    
    if (!permission) {
      return null; // Permission not found in cache
    }

    return permission[`can_${action}`] === true;
  }

  /**
   * Check if admin has any of the specified permissions
   */
  async hasAnyPermission(
    adminId: string, 
    tableName: string, 
    actions: Array<'view' | 'add' | 'edit' | 'delete'>
  ): Promise<boolean | null> {
    const permission = await this.getPermission(adminId, tableName);
    
    if (!permission) {
      return null; // Permission not found in cache
    }

    return actions.some(action => permission[`can_${action}`] === true);
  }

  /**
   * Delete admin's permissions from cache
   */
  async deleteAdminPermissions(adminId: string): Promise<void> {
    const cacheKey = `admin_permissions:${adminId}`;
    cache.delete(cacheKey);
    
    // Also invalidate by tag
    cache.invalidateByTag(`admin:${adminId}`);
    
    this.logger.debug(`Deleted permissions for admin ${adminId} from cache`);
  }

  /**
   * Invalidate all permissions cache
   */
  async invalidateAll(): Promise<void> {
    const invalidated = cache.invalidateByTag('permissions');
    this.logger.info(`Invalidated ${invalidated} permission cache entries`);
  }

  /**
   * Invalidate all admin permissions cache (for admin CRUD operations)
   */
  async invalidateAllAdminPermissions(): Promise<void> {
    const keys = cache.getKeys(/^admin_permissions:/);
    let invalidatedCount = 0;
    
    keys.forEach(key => {
      if (cache.delete(key)) {
        invalidatedCount++;
      }
    });
    
    this.logger.info(`Invalidated ${invalidatedCount} admin permission cache entries due to admin changes`);
  }

  /**
   * Get cache statistics
   */
  getStats() {
    const keys = cache.getKeys(/^admin_permissions:/);
    return {
      cachedAdmins: keys.length,
      cacheKeys: keys
    };
  }
}

// Singleton instance
export const permissionAdminsCache = new PermissionAdminsCacheManagement();
