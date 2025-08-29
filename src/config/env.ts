import dotenv from 'dotenv';
dotenv.config();

export const SESSIONS_REDIS_URL = process.env.SESSIONS_REDIS_URL!;
export const SESSIONS_REDIS_TOKEN = process.env.SESSIONS_REDIS_TOKEN!;
export const STATISTICS_REDIS_URL = process.env.STATISTICS_REDIS_URL!;
export const STATISTICS_REDIS_TOKEN = process.env.STATISTICS_REDIS_TOKEN!;

export const DATABASE_URL = process.env.DATABASE_URL!;