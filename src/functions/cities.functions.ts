import { FastifyInstance } from "fastify";
import { City } from "../types";

export async function fetchCities(fastify: FastifyInstance): Promise<City[]> {
    try { 
      const { rows } = await fastify.pg.query(
        'SELECT * FROM cities'
      );

      return rows;
    }
    catch (error) {
      throw new Error('Failed to fetch cities');
    }
  }