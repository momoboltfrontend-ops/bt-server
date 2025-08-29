import { FastifyRequest, FastifyReply } from 'fastify';
import { CitiesService } from '../services/cities.service';
import {  updateCitySchema, paginationSchema, createCitySchema } from '../utils/validation';

export class CitiesController {
  private citiesService!: CitiesService;

  constructor() {}

  init(fastify: any) {
    this.citiesService = new CitiesService(fastify);
  }

  async createCity(request: FastifyRequest, reply: FastifyReply) {
    try {
      const cityData = createCitySchema.parse(request.body);
      const adminId = request.admin!.id;

      const { rows: existingCityRows } = await request.server.pg.query(
        'SELECT id FROM cities WHERE name = $1 LIMIT 1',
        [cityData.name]
      );

      if (existingCityRows.length > 0) {
        return reply.code(400).send({
          success: false,
          message: 'City with this name already exists'
        });
      }

      const city = await this.citiesService.createCity(cityData, adminId);

      return reply.code(201).send({
        success: true,
        message: 'City created successfully',
        data: { ...city }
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
        message: error instanceof Error ? error.message : 'Failed to create City'
      });
    }
  }

  async getCities(request: FastifyRequest, reply: FastifyReply) {
    try {
      // التحقق من هل المستخدم admin
      // بعد استخدام optionalAuth middleware، سيكون request.admin متوفراً إذا كان authenticated
      const isAdmin = !!(request.admin?.id);

      console.log(`Getting cities - isAdmin: ${isAdmin}`);

      const result = await this.citiesService.getCities(isAdmin);

      return reply.send({
        success: true,
        data: result,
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
        message: 'Failed to get cities'
      });
    }
  }

  async getCityById(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };

      // التحقق من صحة UUID
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid city ID format'
        });
      }

      // التحقق من هل المستخدم admin
      // بعد استخدام optionalAuth middleware، سيكون request.admin متوفراً إذا كان authenticated
      const isAdmin = !!(request.admin?.id);

      const city = await this.citiesService.getCityById(id, isAdmin);

      if (!city) {
        return reply.code(404).send({
          success: false,
          message: 'City not found'
        });
      }

      return reply.send({
        success: true,
        data: { city }
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to get city'
      });
    }
  }

  async updateCity(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const cityData = updateCitySchema.parse(request.body);
      const adminId = request.admin!.id;
      
      // التحقق من صحة UUID
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid city ID format'
        });
      }

      if (cityData.name) {
        const { rows: existingCityRows } = await request.server.pg.query(
          'SELECT id FROM cities WHERE name = $1 AND id != $2 LIMIT 1',
          [cityData.name, id]
        );

        if (existingCityRows.length > 0) {
          return reply.code(400).send({
            success: false,
            message: 'City with this name already exists'
          });
        }
      }

      await this.citiesService.updateCity(id, cityData, adminId);

      return reply.send({
        success: true,
        message: 'City updated successfully',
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
        message: error instanceof Error ? error.message : 'Failed to update City'
      });
    }
  }

  async deleteCity(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const adminId = request.admin!.id;

      // التحقق من صحة UUID
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        return reply.code(400).send({
          success: false,
          message: 'Invalid city ID format'
        });
      }

      const { rows: citiesRows } = await request.server.pg.query(
        'SELECT id FROM orders WHERE city_id = $1 LIMIT 1',
        [id]
      );

      if (citiesRows.length > 0) {
        return reply.code(400).send({
          success: false,
          message: 'Cannot delete city with associated orders'
        });
      }

      await this.citiesService.deleteCity(id, adminId);

      return reply.send({
        success: true,
        message: 'City deleted successfully'
      });
    } catch (error) {
      return reply.code(500).send({
        success: false,
        message: 'Failed to delete city'
      });
    }
  }
}