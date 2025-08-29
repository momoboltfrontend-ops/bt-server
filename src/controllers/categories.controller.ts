import { FastifyRequest, FastifyReply } from 'fastify';
import { CategoriesService } from '../services/categories.service';
import { createCategorySchema, updateCategorySchema, paginationSchema } from '../utils/validation';
import { isUUID } from '../utils/uuid-test';

export class CategoriesController {
  private categoriesService!: CategoriesService;

  constructor() {}

  init(fastify: any) {
    this.categoriesService = new CategoriesService(fastify);
  }

  async createCategory(request: FastifyRequest, reply: FastifyReply) {
    try {
      const categoryData = createCategorySchema.parse(request.body);
      const adminId = request.admin!.id;
      
      const { rows: existingCategoryRows } = await request.server.pg.query(
        'SELECT id FROM categories WHERE name = $1 LIMIT 1',
        [categoryData.name]
      );

      if (existingCategoryRows.length > 0) {
        return reply.code(400).send({
          success: false,
          message: 'Category with this name already exists'
        });
      }

      const category = await this.categoriesService.createCategory(categoryData, adminId);

      return reply.code(201).send({
        success: true,
        message: 'Category created successfully',
        data: { ...category }
      });
    } catch (error) {
      console.log('Create category error:', error);
      if (error instanceof Error && error.name === 'ZodError') {
        return reply.code(400).send({
          success: false,
          message: 'Validation error',
          errors: (error as any).errors
        });
      }
      return reply.code(400).send({
        success: false,
        message: error instanceof Error ? error.message : 'Failed to create category'
      });
    }
  }

  async getCategories(request: FastifyRequest, reply: FastifyReply) {
    try {
      // التحقق من هل المستخدم admin
      // بعد استخدام optionalAuth middleware، سيكون request.admin متوفراً إذا كان authenticated
      const isAdmin = !!(request.admin?.id);

      // Log for debugging (optional)
      // console.log(`Getting categories - isAdmin: ${isAdmin}`);

      const result = await this.categoriesService.getCategories(isAdmin);

      return reply.send({
        success: true,
        data: result.data,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'ZodError') {
        return reply.code(400).send({
          success: false,
          message: 'Invalid query parameters',
          errors: (error as any).errors
        });
      }
      return reply.code(500).send({
        success: false,
        message: 'Failed to get categories'
      });
    }
  }

  async getCategoryById(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };

      // التحقق من صحة UUID
      if (!isUUID(id)) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid category ID format'
        });
      }

      // التحقق من هل المستخدم admin
      // بعد استخدام optionalAuth middleware، سيكون request.admin متوفراً إذا كان authenticated
      const isAdmin = !!(request.admin?.id);

      const category = await this.categoriesService.getCategoryById(id, isAdmin);

      if (!category) {
        return reply.code(404).send({
          success: false,
          message: 'Category not found'
        });
      }

      return reply.send({
        success: true,
        data: { category }
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to get category'
      });
    }
  }

  async updateCategory(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const categoryData = updateCategorySchema.parse(request.body);
      const adminId = request.admin!.id;
      
      // التحقق من صحة UUID
      if (!isUUID(id)) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid category ID format'
        });
      }

      if (categoryData.name) {
        const { rows: existingCategoryRows } = await request.server.pg.query(
          'SELECT id FROM categories WHERE name = $1 AND id != $2 LIMIT 1',
          [categoryData.name, id]
        );

        if (existingCategoryRows.length > 0) {
          return reply.code(400).send({
            success: false,
            message: 'Category with this name already exists'
          });
        }
      }

      await this.categoriesService.updateCategory(id, categoryData, adminId);

      return reply.send({
        success: true,
        message: 'Category updated successfully',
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
        message: error instanceof Error ? error.message : 'Failed to update category'
      });
    }
  }

  async deleteCategory(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const adminId = request.admin!.id;

      // التحقق من صحة UUID
      if (!isUUID(id)) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid category ID format'
        });
      }

      // التحقق من عدم وجود منتجات مرتبطة بهذه الفئة
      const { rows: productsRows } = await request.server.pg.query(
        'SELECT id FROM products WHERE category_id = $1 LIMIT 1',
        [id]
      );

      if (productsRows.length > 0) {
        return reply.code(400).send({
          success: false,
          message: 'Cannot delete category with associated products'
        });
      }

      await this.categoriesService.deleteCategory(id, adminId);

      return reply.send({
        success: true,
        message: 'Category deleted successfully'
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to delete category'
      });
    }
  }
}