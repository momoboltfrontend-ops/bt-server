# إصلاح مشكلة الوصول للـ Admin في Categories

## المشكلة الأصلية

كانت هناك مشكلة في `getCategories` و `getCategoryById` حيث أن هذه الـ routes كانت عامة (public) وبالتالي لا تحتوي على `authenticate` middleware، مما يعني أن `request.admin` كان دائماً `undefined`.

نتيجة لذلك، كان الـ admin لا يحصل على الـ `category_id` حتى لو كان authenticated.

## الحل المطبق

### 1. **إنشاء Optional Authentication Middleware**

تم إنشاء middleware جديد في `src/middleware/authenticate.ts`:

```typescript
/**
 * Middleware اختياري للتحقق من الـ admin
 * يستخدم في الـ routes العامة لتحديد ما إذا كان المستخدم admin أم لا
 * لا يمنع الوصول، فقط يضع معلومات الـ admin في الـ request
 */
export async function optionalAuth(request: FastifyRequest, reply: FastifyReply) {
  try {
    // إذا لم يكن هناك session أو admin، نستمر بدون إعداد request.admin
    if (!request.session?.admin) {
      return; // استمر بدون admin
    }

    // التحقق من صحة الـ admin
    const { rows } = await request.server.pg.query(
      'SELECT id, role, name, email FROM admins WHERE id = $1',
      [request.session.admin.adminId]
    );

    const admin = rows[0];

    if (!admin) {
      request.server.log.warn('Admin not found, continuing without admin info');
      return;
    }

    // إعداد request.admin للاستخدام في الـ routes
    request.admin = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role as 'super_admin' | 'admin',
      created_at: ''
    };

    request.server.log.debug(`Optional auth: Admin ${admin.id} authenticated`);
  } catch (error) {
    request.server.log.error('Optional authentication error:', error);
    request.server.log.warn('Continuing without admin info due to error');
  }
}
```

### 2. **تحديث Routes**

تم تحديث `src/routes/categories.routes.ts` لاستخدام `optionalAuth`:

```typescript
// Public routes - anyone can view categories
// استخدام optionalAuth للتحقق الاختياري من الـ admin
fastify.get('/:id',
  { preHandler: optionalAuth },
  categoriesController.getCategoryById.bind(categoriesController)
);

fastify.get('/',
  { preHandler: optionalAuth },
  categoriesController.getCategories.bind(categoriesController)
);
```

### 3. **تبسيط Controllers**

تم تبسيط منطق التحقق من الـ admin في `src/controllers/categories.controller.ts`:

```typescript
async getCategories(request: FastifyRequest, reply: FastifyReply) {
  try {
    // التحقق من هل المستخدم admin
    // بعد استخدام optionalAuth middleware، سيكون request.admin متوفراً إذا كان authenticated
    const isAdmin = !!(request.admin?.id);

    const result = await this.categoriesService.getCategories(isAdmin);

    return reply.send({
      success: true,
      data: result.data,
    });
  } catch (error) {
    // ... error handling
  }
}
```

## كيفية عمل النظام

### **تدفق العمل:**

```
1. الطلب يصل إلى Route عام
2. optionalAuth middleware يعمل
3. إذا كان authenticated → request.admin يتم إعداده
4. إذا لم يكن authenticated → request.admin يبقى undefined
5. Controller يتحقق من request.admin?.id
6. Service يرجع البيانات المناسبة (مع/بدون id)
```

### **السلوك الجديد:**

#### **للمستخدمين العاديين (غير authenticated):**
```json
{
  "success": true,
  "data": [
    {
      "name": "إلكترونيات",
      "slug": "electronics"
    }
  ]
}
```

#### **للـ Admin (authenticated):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid-1",
      "name": "إلكترونيات",
      "slug": "electronics",
      "products_count": 25,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

## المزايا

### ✅ **الحل الشامل:**
- يعمل مع جميع الـ routes العامة
- لا يؤثر على الـ routes المحمية
- متوافق مع النظام الحالي

### ✅ **الأمان:**
- لا يكشف معلومات حساسة للمستخدمين غير المصرح لهم
- يحافظ على فصل الصلاحيات
- يتعامل مع الأخطاء بأمان

### ✅ **المرونة:**
- سهل التطبيق على routes أخرى
- لا يحتاج تعديلات كبيرة في الكود
- يمكن إزالته بسهولة

### ✅ **الأداء:**
- لا يضيف overhead كبير
- يستخدم نفس منطق التحقق الموجود
- cache-friendly

## الاستخدام

### **اختبار مع Postman/cURL:**

#### **كمستخدم عادي:**
```bash
GET /api/categories/
# بدون authentication
```

#### **كـ admin:**
```bash
GET /api/categories/
Authorization: Bearer <admin_token>
```

### **في Frontend:**
```javascript
// سيعمل تلقائياً مع authentication
const categories = await fetch('/api/categories/', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

const data = await categories.json();
// إذا كان authenticated admin → ستحصل على ids
// إذا كان guest → ستحصل على name و slug فقط
```

## ملاحظات مهمة

1. **التوافق:** النظام متوافق تماماً مع الـ API الحالي
2. **الأمان:** لا يؤثر على أمان النظام
3. **الأداء:** لا يضيف overhead كبير
4. **التوسع:** يمكن تطبيقه على أي route عام آخر

## النتيجة النهائية

**الآن عندما يرسل admin طلب إلى `getCategories` أو `getCategoryById` مع authentication token، سيحصل على جميع البيانات بما في ذلك `category_id`!** 🎉

هل تحتاج أي تعديلات إضافية أو تريد تطبيق نفس النظام على routes أخرى؟
