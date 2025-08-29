upstash redis account : abdocloudinary@gmail.com


# Fastify E-commerce Backend

نظام backend متكامل لمتجر إلكتروني مبني بـ Fastify مع PostgreSQL وإدارة الجلسات والصلاحيات.

## المزايا الرئيسية

- **Fastify Server**: إطار عمل سريع وخفيف
- **PostgreSQL**: قاعدة بيانات قوية مع Supabase
- **Session + Cookie**: نظام مصادقة آمن
- **RBAC**: نظام صلاحيات متقدم
- **Activity Logs**: تسجيل جميع العمليات
- **Cloudinary**: إدارة الوسائط
- **Memory Store**: تخزين محلي للجلسات في ذاكرة الخادم

## التثبيت والإعداد

### 1. تثبيت المتطلبات

```bash
npm install
```

### 2. إعداد قاعدة البيانات

1. إنشاء مشروع Supabase جديد
2. تشغيل migration script في Supabase SQL Editor:

```sql
-- نسخ محتوى ملف supabase/migrations/create_ecommerce_schema.sql
```

### 3. إعداد متغيرات البيئة

```bash
cp .env.example .env
```

قم بتحديث الملف `.env` بالقيم الصحيحة:

```env
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
SESSION_SECRET=your_secure_session_secret
```

### 4. تشغيل الخادم

```bash
# التطوير
npm run dev

# الإنتاج
npm run build
npm start
```

## API Endpoints

### المصادقة

- `POST /api/auth/login` - تسجيل الدخول
- `POST /api/auth/logout` - تسجيل الخروج
- `GET /api/auth/profile` - معلومات المستخدم الحالي
- `GET /api/auth/admins` - قائمة المدراء (super_admin فقط)
- `POST /api/auth/admins` - إنشاء مدير جديد (super_admin فقط)

### المنتجات

- `GET /api/products` - عرض المنتجات
- `GET /api/products/:id` - عرض منتج محدد
- `POST /api/products` - إنشاء منتج جديد
- `PUT /api/products/:id` - تعديل منتج
- `DELETE /api/products/:id` - حذف منتج

## نظام الصلاحيات

- **super_admin**: صلاحيات كاملة على جميع العمليات
- **admin**: صلاحيات محددة حسب جدول `permissions`

### أنواع الصلاحيات:
- `can_view`: عرض البيانات
- `can_add`: إضافة جديد
- `can_edit`: تعديل موجود
- `can_delete`: حذف

## هيكل المشروع

```
src/
├── controllers/     # معالجات الطلبات
├── middleware/      # وسطاء المصادقة والتخويل
├── plugins/         # إعدادات قاعدة البيانات والجلسات
├── routes/          # تعريف المسارات
├── services/        # منطق العمليات
├── types/           # تعريفات TypeScript
├── utils/           # أدوات مساعدة
└── server.ts        # نقطة بداية الخادم
```

## الأمان

- كلمات المرور مشفرة بـ bcrypt
- الكوكيز آمنة مع httpOnly
- نظام RLS مفعل في قاعدة البيانات
- تسجيل جميع العمليات المهمة
- التحقق من صحة البيانات

## المتطلبات

- Node.js 18+
- PostgreSQL (Supabase)
- Cloudinary (للوسائط)

## الإنتاج

قم بضبط متغيرات البيئة للإنتاج:

```env
NODE_ENV=production
PORT=3000
```
