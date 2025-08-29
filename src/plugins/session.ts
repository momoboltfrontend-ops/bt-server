import { FastifyPluginAsync } from 'fastify';
import fastifySession from '@fastify/session';
import fastifyCookie from '@fastify/cookie';
import fp from 'fastify-plugin';
import { HybridSessionStore } from '../utils/session-store';
import { registerRedis, testConnection } from '../utils/sessions-redis';
import { SmartCache } from '../utils/cache';

export interface SessionPluginOptions {
  secret: string;
}

const sessionPlugin: FastifyPluginAsync<SessionPluginOptions> = async (fastify, options) => {
  // تسجيل Redis في Fastify
  registerRedis(fastify);

  // اختبار اتصال Redis
  await testConnection();
  
  // تسجيل cookie plugin أولاً
  await fastify.register(fastifyCookie); 

  // الحصول على مثيل SmartCache
  const cache = fastify.cache || SmartCache.getInstance();
  
  // إنشاء مخزن الجلسات المخصص
  const sessionTTL = 35 * 24 * 60 * 60;
  const hybridStore = new HybridSessionStore(cache, sessionTTL);

  // تسجيل plugin الجلسات مع المخزن المخصص
  await fastify.register(fastifySession, {
    secret: options.secret,
    store: hybridStore,
    cookieName: 'sessionId', // اسم صريح للكوكي
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: sessionTTL * 1000, // تحويل إلى مللي ثانية
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', // للـ cross-origin requests
      domain: process.env.NODE_ENV === 'production' ? undefined : undefined // تركه undefined للـ localhost
    },
    saveUninitialized: false, // لا ننشئ جلسة إلا إذا تم تعديلها
    rolling: false // تجنب تحديث الجلسة في كل request
  } as any);

  fastify.log.info('Session plugin initialized with hybrid store (local cache + Redis)');
};

export default fp(sessionPlugin);