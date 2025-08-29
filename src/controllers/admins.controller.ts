import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { AdminService } from '../services/admins.service';
import { createAdminSchema, updateAdminSchema } from '../utils/validation';
import { isUUID } from '../utils/uuid-test';

export class AdminsController {
    private adminService: AdminService;

    constructor(){}

    init(fastify: FastifyInstance) {
        this.adminService = new AdminService(fastify);
    }

    async createAdmin(request: FastifyRequest, reply: FastifyReply) {
        try {
            const adminData = createAdminSchema.parse(request.body);
            const createdBy = request.admin!.id;

            const { rows: [existingAdmin] } = await request.server.pg.query(
                'SELECT id FROM admins WHERE email = $1',
                [adminData.email]
            );

            if (existingAdmin) {
                return reply.code(400).send({
                    success: false,
                    message: 'Admin with this email already exists'
                });
            }

            const newAdmin = await this.adminService.createAdmin(adminData, createdBy);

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

            request.log.error(error);
            return reply.code(500).send({
                success: false,
                message: error instanceof Error ? error.message : 'Failed to create admin'
            });
        }
    }

    async getAdmins(request: FastifyRequest, reply: FastifyReply) {
        try {
            const admins = await this.adminService.getAdmins();
            return reply.send({
                success: true,
                data: admins 
            });
        } catch (error) {
            request.log.error(error);
            return reply.code(500).send({
                success: false,
                message: 'Failed to get admins'
            });
        }
    }

    // async getAdminById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    //     try {
    //         const { id } = request.params;
    //         const admin = await this.adminService.getAdminById(id);
    //         if (!admin) {
    //             return reply.code(404).send({ success: false, message: 'Admin not found' });
    //         }
    //         return reply.send({ success: true, data: admin });
    //     } catch (error) {
    //         request.log.error(error);
    //         return reply.code(500).send({ success: false, message: 'Failed to get admin' });
    //     }
    // }

    async updateAdmin(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const { id } = request.params;
            const adminData = updateAdminSchema.parse(request.body);
            const updatedBy = request.admin!.id;

            const updatedAdmin = await this.adminService.updateAdmin(id, adminData, updatedBy);

            return reply.send({
                success: true,
                message: 'Admin updated successfully',
                data: { admin: updatedAdmin }
            });
        } catch (error) {
            if (error instanceof Error && error.name === 'ZodError') {
                return reply.code(400).send({
                    success: false,
                    message: 'Validation error',
                    errors: (error as any).errors
                });
            }
            request.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to update admin' });
        }
    }

    async deleteAdmin(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const { id } = request.params;
            const deletedBy = request.admin!.id;

            // التحقق من صحة UUID
            if (!isUUID(id)) {
                return reply.code(400).send({
                    success: false,
                    message: 'Invalid admin ID'
                });
            }

            const { rows: [admin] } = await request.server.pg.query(
                'SELECT id FROM admins WHERE id = $1',
                [id]
            );

            if (!admin) {
                return reply.code(404).send({
                    success: false,
                    message: 'Admin not found'
                });
            }

            await this.adminService.deleteAdmin(id, deletedBy);

            return reply.code(204).send();
        } catch (error) {
            request.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to delete admin' });
        }
    }
}