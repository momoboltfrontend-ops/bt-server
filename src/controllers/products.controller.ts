import { FastifyRequest, FastifyReply, FastifyInstance } from 'fastify';
import { ProductsService } from '../services/products.service';
import { createProductSchema, updateProductSchema, productQuerySchema, UpdateProductData } from '../utils/validation';
import { CategoriesService } from '../services/categories.service';

export class ProductsController {
  private productsService!: ProductsService;
  private categoriesService!: CategoriesService;
  private fastify!: FastifyInstance;

  constructor() {}

  init(fastify: FastifyInstance) {
    this.fastify = fastify;
    this.productsService = new ProductsService(fastify);
  }

// controller
    async createProduct(request: FastifyRequest, reply: FastifyReply) {
    try {
      const adminId = request.admin!.id;
      this.fastify.log.info('Starting product creation...');

      // معالجة multipart data بشكل أكثر كفاءة
      const fields: Record<string, any> = {};
      const mediaFiles: Array<{ field: string; file: any; isMain: boolean; filename?: string; mimetype?: string }> = [];

      try {
        // استخدام الطريقة المحسنة لمعالجة multipart data
        const parts = request.parts();

        for await (const part of parts) {
          if (part.type === 'file') {
            // معالجة الملفات
            const fieldName = part.fieldname;
            const mediaIndex = fieldName.replace('media_', '');

            // قراءة الملف كاملاً
            const chunks: Buffer[] = [];
            let totalSize = 0;
            const MAX_SIZE = 10 * 1024 * 1024; // 10MB

            for await (const chunk of part.file) {
              totalSize += chunk.length;
              if (totalSize > MAX_SIZE) {
                throw new Error(`File ${part.filename} is too large. Maximum size is 10MB`);
              }
              chunks.push(chunk);
            }

            const buffer = Buffer.concat(chunks);

            // إنشاء كائن الملف المعالج
            const fileObject = {
              buffer,
              mimetype: part.mimetype || 'image/jpeg',
              name: part.filename || `media_${mediaIndex}`,
              size: buffer.length
            };

            // البحث عن is_main لهذا الملف
            const isMainKey = `media_${mediaIndex}_is_main`;
            const isMain = fields[isMainKey] === 'true';

            mediaFiles.push({
              field: fieldName,
              file: fileObject,
              isMain,
              filename: part.filename,
              mimetype: part.mimetype
            });

            this.fastify.log.info(`Processed media file: ${part.filename} (${buffer.length} bytes)`);
          } else {
            // معالجة الحقول النصية
            fields[part.fieldname] = part.value;
          }
        }
      } catch (partsError) {
        this.fastify.log.error('Error reading multipart data:', partsError);
        return reply.code(400).send({
          success: false,
          message: 'خطأ في قراءة البيانات المرسلة. تأكد من صيغة البيانات.'
        });
      }

      // معالجة البيانات النصية
      const processedData: any = {
        name: fields.name || '',
        description: fields.description || '',
        price: parseFloat(fields.price) || 0,
        stock_quantity: parseInt(fields.stock_quantity) || 0,
        is_active: fields.is_active === 'true',
        category_id: fields.category_id || undefined,
        discount_price: null as number | null
      };

      // معالجة سعر الخصم
      if (fields.discount_price && fields.discount_price !== 'null') {
        const discountPrice = parseFloat(fields.discount_price);
        if (!isNaN(discountPrice)) {
          processedData.discount_price = discountPrice;
        }
      }

      // التحقق من البيانات باستخدام Zod
      const validatedData = createProductSchema.parse(processedData);

      // تحقق الفئة
      if (validatedData.category_id) {
        const { rows } = await this.fastify.pg.query('SELECT id FROM categories WHERE id = $1', [validatedData.category_id]);
        if (rows.length === 0) {
          return reply.code(400).send({
            success: false,
            message: 'معرف الفئة غير صالح'
          });
        }
      }

      this.fastify.log.info(`Processing product with ${mediaFiles.length} media files`);

      // إنشاء المنتج مع الملفات المعالجة
      const product = await this.productsService.createProduct(validatedData, adminId, mediaFiles);

      return reply.code(201).send({
        success: true,
        message: 'تم إنشاء المنتج بنجاح',
        data: { product }
      });

    } catch (err) {
      this.fastify.log.error('Create product error:', err);

      if ((err as any)?.name === 'ZodError') {
        return reply.code(400).send({
          success: false,
          message: 'خطأ في التحقق من البيانات',
          errors: (err as any).errors
        });
      }

      // معالجة أنواع الأخطاء المحددة
      if (err instanceof Error) {
        if (err.message.includes('Failed to process media files')) {
          return reply.code(400).send({
            success: false,
            message: 'فشل في معالجة الملفات المرفوعة. تأكد من صيغة وحجم الملفات.'
          });
        }

        if (err.message.includes('too large')) {
          return reply.code(400).send({
            success: false,
            message: 'حجم الملف كبير جداً. الحد الأقصى 10 ميجابايت لكل ملف.'
          });
        }

        if (err.message.includes('Invalid file type')) {
          return reply.code(400).send({
            success: false,
            message: 'نوع الملف غير مدعوم. الأنواع المدعومة: JPEG, PNG, WebP'
          });
        }
      }

      return reply.code(500).send({
        success: false,
        message: err instanceof Error ? err.message : 'فشل في إنشاء المنتج'
      });
    }
  }


  async getProducts(request: FastifyRequest, reply: FastifyReply) {
    try {
      const queryData = productQuerySchema.parse(request.query);

      // التحقق من هل المستخدم admin
      // بعد استخدام optionalAuth middleware، سيكون request.admin متوفراً إذا كان authenticated
      const isAdmin = !!(request.admin?.id);

      this.fastify.log.debug(`Getting products - isAdmin: ${isAdmin}`);

      const result = await this.productsService.getProducts(isAdmin, queryData);

      const response: any = {
        success: true,
        data: result.data,
        pagination: {
          total: result.total,
          hasMore: result.hasMore,
          offset: queryData.offset || 0,
          limit: 20
        }
      };

      // إضافة معلومات البحث إذا كان موجوداً
      if (result.searchTerm) {
        response.search = {
          term: result.searchTerm,
          results: result.searchResults
        };
      }

      // إضافة معلومات الفلاتر المطبقة
      if (result.filters) {
        response.filters = result.filters;
      }

      return reply.send(response);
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
        message: 'Failed to get products'
      });
    }
  }

  /**
   * البحث السريع في المنتجات
   */
  async quickSearchProducts(request: FastifyRequest, reply: FastifyReply) {
    try {
      const query = request.query as { q?: string; limit?: string };

      if (!query.q || query.q.trim().length < 2) {
        return reply.code(400).send({
          success: false,
          message: 'يجب إدخال مصطلح بحث يتكون من حرفين على الأقل'
        });
      }

      const isAdmin = !!(request.admin?.id);
      const limit = query.limit ? parseInt(query.limit) : 10;

      const result = await this.productsService.quickSearch(query.q, isAdmin, limit);

      return reply.send({
        success: true,
        data: result.data,
        search: {
          term: result.searchTerm,
          results: result.total,
          suggestions: result.suggestions
        },
        pagination: {
          limit,
          has_more: result.total > limit
        }
      });

    } catch (error) {
      this.fastify.log.error('Quick search error:', error);
      return reply.code(500).send({
        success: false,
        message: 'Failed to search products'
      });
    }
  }

  async getProductById(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };

      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid product ID format'
        });
      }

      // التحقق من هل المستخدم admin
      // بعد استخدام optionalAuth middleware، سيكون request.admin متوفراً إذا كان authenticated
      const isAdmin = !!(request.admin?.id);

      const product = await this.productsService.getProductById(id, isAdmin);

      if (!product) {
        return reply.code(404).send({
          success: false,
          message: 'Product not found'
        });
      }

      return reply.send({
        success: true,
        data: { product }
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to get product'
      });
    }
  }

  async updateProduct(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const adminId = request.admin!.id;

      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        return reply.code(400).send({
          success: false,
          message: 'تنسيق معرف المنتج غير صالح'
        });
      }

      this.fastify.log.info('Starting product update...');

      // معالجة multipart/form-data بطريقة آمنة
      const body = request.body as any;
      
      // تسجيل آمن للمفاتيح فقط
      const bodyKeys = body ? Object.keys(body).filter(key => !key.startsWith('new_media_') || key.includes('_is_main')) : [];
      this.fastify.log.info('Received update body keys:', bodyKeys);

      if (!body) {
        return reply.code(400).send({
          success: false,
          message: 'لم يتم استلام بيانات التحديث'
        });
      }

      // تحويل البيانات إلى الأنواع الصحيحة
      const processedData: any = {};
      
      if (body.name) processedData.name = body.name;
      if (body.description !== undefined) processedData.description = body.description;
      if (body.price) processedData.price = parseFloat(body.price);
      if (body.stock_quantity !== undefined) processedData.stock_quantity = parseInt(body.stock_quantity);
      if (body.is_active !== undefined) processedData.is_active = body.is_active === 'true' || body.is_active === true;
      if (body.category_id) processedData.category_id = body.category_id;

      // معالجة سعر الخصم
      if (body.discount_price !== undefined) {
        if (body.discount_price && body.discount_price !== 'null' && body.discount_price !== null) {
          processedData.discount_price = parseFloat(body.discount_price);
        } else {
          processedData.discount_price = null;
        }
      }

      // معالجة الوسائط الجديدة
      const newMedia = [];
      for (let i = 0; i < 10; i++) {
        const mediaKey = `new_media_${i}`;
        const isMainKey = `new_media_${i}_is_main`;
        
        if (body[mediaKey]) {
          newMedia.push({
            file: body[mediaKey],
            is_main: body[isMainKey] === 'true' || body[isMainKey] === true,
            type: 'image'
          });
        }
      }
      if (newMedia.length > 0) {
        processedData.new_media = newMedia;
      }

      // معالجة الوسائط المحذوفة
      if (body.deleted_media_ids) {
        try {
          processedData.deleted_media_ids = typeof body.deleted_media_ids === 'string' 
            ? JSON.parse(body.deleted_media_ids) 
            : body.deleted_media_ids;
        } catch {
          processedData.deleted_media_ids = [];
        }
      }

      // معالجة الصورة الرئيسية الجديدة
      if (body.main_media_id) {
        processedData.main_media_id = body.main_media_id;
      }

      // تسجيل آمن للبيانات المعالجة
      this.fastify.log.info('Processed update data:', {
        hasName: !!processedData.name,
        hasPrice: !!processedData.price,
        newMediaCount: processedData.new_media?.length || 0,
        deletedMediaCount: processedData.deleted_media_ids?.length || 0,
        hasMainMediaId: !!processedData.main_media_id
      });

      // التحقق من صحة البيانات
      const validatedData = updateProductSchema.parse(processedData);

      // التحقق من الفئة إذا كانت موجودة
      if (validatedData.category_id) {
        const { rows } = await this.fastify.pg.query(
          'SELECT id FROM categories WHERE id = $1',
          [validatedData.category_id]
        );

        if (rows.length === 0) {
          return reply.code(400).send({
            success: false,
            message: 'معرف الفئة غير صالح'
          });
        }
      }

      // تحويل البيانات إلى النوع المطلوب
      const updateData: UpdateProductData = {
        ...validatedData,
        // تأكد من أن deleted_media_ids هو string[]
        deleted_media_ids: Array.isArray(validatedData.deleted_media_ids)
          ? validatedData.deleted_media_ids
          : [],
        // تأكد من أن new_media هو المطلوب
        new_media: Array.isArray(validatedData.new_media)
          ? validatedData.new_media
          : [],
        // تأكد من أن main_media_id هو string أو undefined
        main_media_id: typeof validatedData.main_media_id === 'string'
          ? validatedData.main_media_id
          : undefined
      };

      this.fastify.log.info('Starting product service update...');
      const product = await this.productsService.updateProduct(id, updateData, adminId);
      this.fastify.log.info('Product updated successfully');

      return reply.send({
        success: true,
        message: 'تم تحديث المنتج بنجاح',
        data: { product }
      });
    } catch (error) {
      this.fastify.log.error('Update product error:', error);
      
      if (error instanceof Error && error.name === 'ZodError') {
        return reply.code(400).send({
          success: false,
          message: 'خطأ في التحقق من البيانات',
          errors: (error as any).errors
        });
      }
      return reply.code(400).send({
        success: false,
        message: error instanceof Error ? error.message : 'فشل في تحديث المنتج'
      });
    }
  }

  async deleteProduct(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const adminId = request.admin!.id;

      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        return reply.code(400).send({
          success: false,
          message: 'تنسيق معرف المنتج غير صالح'
        });
      }

      await this.productsService.deleteProduct(id, adminId);

      return reply.send({
        success: true,
        message: 'تم حذف المنتج بنجاح'
      });
      
    } catch (error) {
      this.fastify.log.error('Delete product controller error:', error);
      
      if (error instanceof Error) {
        // Handle specific error cases
        if (error.message.includes('المنتج غير موجود')) {
          return reply.code(404).send({
            success: false,
            message: error.message
          });
        }
        
        if (error.message.includes('مرتبط بطلبيات')) {
          return reply.code(409).send({ // 409 Conflict
            success: false,
            message: error.message,
            suggestion: 'يمكنك إلغاء تفعيل المنتج بدلاً من حذفه'
          });
        }
        
        if (error.message.includes('مرتبط ببيانات أخرى')) {
          return reply.code(409).send({
            success: false,
            message: error.message
          });
        }
        
        // Return the specific error message for other cases
        return reply.code(400).send({
          success: false,
          message: error.message
        });
      }
      
      return reply.code(500).send({
        success: false,
        message: 'فشل في حذف المنتج'
      });
    }
  }
}