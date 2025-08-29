import { FastifyRequest, FastifyReply, FastifyInstance } from 'fastify';
import { OrdersService } from '../services/orders.service';
import { updateOrderStatusSchema, orderQuerySchema, updateCategorySchema, UpdateOrderSchema, createOrderSchemaByAdmin, createOrderSchemaByCustomer } from '../utils/validation';

export class OrdersController {
  private ordersService!: OrdersService;
  private fastify!: FastifyInstance;

  constructor() {}

  init(fastify: FastifyInstance) {
    this.fastify = fastify;
    this.ordersService = new OrdersService(fastify);
  }

  async createOrderByCustomer(request: FastifyRequest, reply: FastifyReply) {
    try {
      const orderData = createOrderSchemaByCustomer.parse(request.body);

      const order = await this.ordersService.createOrderByCustomer(orderData);

      return reply.code(201).send({
        success: true,
        message: 'Order created successfully',
        data: { order }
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
        message: error instanceof Error ? error.message : 'Failed to create order'
      });
    }
  }

    async createOrderByAdmin(request: FastifyRequest, reply: FastifyReply) {
    try {
      const orderData = createOrderSchemaByAdmin.parse(request.body);
      const adminId = request.admin?.id as string;

      if(!adminId) {
        return reply.code(400).send({
          success: false,
          message: 'Admin id is required to create an order'
        });
      }

      const order = await this.ordersService.createOrderByAdmin(orderData, adminId);

      return reply.code(201).send({
        success: true,
        message: 'Order created successfully',
        data: { order }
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
        message: error instanceof Error ? error.message : 'Failed to create order'
      });
    }
  }


  async getOrders(request: FastifyRequest, reply: FastifyReply) {
    try {
      const queryData = orderQuerySchema.parse(request.query);
      const options = {
        status: queryData.status as any, // TypeScript cast - validation handled by schema
        offset: queryData.offset,
        city_id: queryData.city,
        product_id: undefined
      };
      
      const result = await this.ordersService.getOrders(options);
      return reply.send({
        success: true,
        data: result.data,
        total: result.total,
        hasMore: result.hasMore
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
        message: 'Failed to get orders'
      });
    }
  }

  async getOrderById(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      
      // التحقق من صحة UUID
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid order ID format'
        });
      }

      const order = await this.ordersService.getOrderById(id);
      
      if (!order) {
        return reply.code(404).send({
          success: false,
          message: 'Order not found'
        });
      }
      
      return reply.send({
        success: true,
        data: { order }
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to get order'
      });
    }
  }

  async updateOrder(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const orderData = UpdateOrderSchema.parse(request.body);
      const adminId = request.admin!.id;

        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid order ID format'
        });
      }
      // const adminId = request.admin!.id;

      const order = await this.ordersService.updateOrder(id, orderData, adminId);
      return reply.code(200).send({
        success: true,
        message: 'Order updated successfully',
        data: { order }
      });
    } catch (error: any) {
      return reply.code(500).send({ message: error.message });
    }
  }

  async deleteOrder(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const adminId = request.admin!.id;
      
      // التحقق من صحة UUID
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid order ID format'
        });
      }

      await this.ordersService.deleteOrder(id, adminId);
      
      return reply.send({
        success: true,
        message: 'Order deleted successfully'
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to delete order'
      });
    }
  }

  async getRecentOrders(request: FastifyRequest, reply: FastifyReply) {
    try {
      const orders = await this.ordersService.getRecentOrders();
      return reply.send({
        success: true,
        data: orders
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to get recent orders'
      });
    }
  }

  /**
   * جلب إحصائيات أداء الـ cache
   */
  async getCacheStats(request: FastifyRequest, reply: FastifyReply) {
    try {
      const cacheStats = this.ordersService.getCacheStats();
      
      return reply.send({
        success: true,
        data: cacheStats
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to get cache statistics'
      });
    }
  }

  /**
   * البحث في الطلبيات
   */
  async searchOrders(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { search, limit, offset } = request.query as { 
        search?: string; 
        limit?: number; 
        offset?: number; 
      };

      if (!search || search.trim().length < 2) {
        return reply.code(400).send({
          success: false,
          message: 'Search query must be at least 2 characters long'
        });
      }

      const result = await this.ordersService.searchOrders(search.trim(), {
        limit: limit || 20,
        offset: offset || 0
      });

      return reply.send({
        success: true,
        data: result.data,
        total: result.total,
        hasMore: result.hasMore
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to search orders'
      });
    }
  }
}