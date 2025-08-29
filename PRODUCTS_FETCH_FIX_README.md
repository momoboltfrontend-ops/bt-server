# إصلاح مشكلة جلب المنتجات (Products Fetch Fix)

## المشكلة الأصلية

كانت هناك مشكلة في جلب المنتجات تؤدي إلى خطأ `500 Internal Server Error` مع الرسالة `"Failed to get products"`.

### الأسباب:
1. **مشكلة في استعلام قاعدة البيانات**: استخدام `LEFT JOIN` بدون `GROUP BY` يؤدي إلى تكرار المنتجات عندما يكون للمنتج عدة وسائط
2. **مشكلة في معالجة البيانات**: محاولة التعامل مع `media` كمصفوفة بينما كانت كائن واحد
3. **مشكلة في تجميع الوسائط**: عدم تجميع الوسائط بشكل صحيح حسب المنتج

### رسائل الخطأ:
```
Get products error: Error: Failed to get products
    at ProductsService.fetchAllProducts (c:\Users\moaid\.a\b-abdo-project\server\src\services\products.service.ts:285:13)
```

## الحل المطبق

### 1. إصلاح استعلام قاعدة البيانات

#### **الكود القديم (المشكلة):**
```typescript
const query = `
  SELECT
    p.*,
    m.*  // مشكلة: هذا يعيد صف منفصل لكل وسيطة
  FROM
    products p
  LEFT JOIN
    media m
  ON
    p.id = m.product_id
  ORDER BY
    p.created_at DESC;
`;

// مشكلة في المعالجة
const { media, ...productData } = row;
return {
  ...productData,
  media: media.map((m: any) => ({...})), // خطأ: media ليس مصفوفة
};
```

#### **الكود الجديد (الحل):**
```typescript
const query = `
  SELECT
    p.*,
    COALESCE(
      json_agg(
        json_build_object(
          'id', m.id,
          'url', m.url,
          'type', m.type,
          'is_main', m.is_main,
          'created_at', m.created_at
        ) ORDER BY m.is_main DESC, m.created_at DESC
      ) FILTER (WHERE m.id IS NOT NULL),
      '[]'::json
    ) AS media
  FROM
    products p
  LEFT JOIN
    media m
  ON
    p.id = m.product_id
  GROUP BY
    p.id  // حل: تجميع الوسائط حسب المنتج
  ORDER BY
    p.created_at DESC;
`;

// الحل في المعالجة
const { media, ...productData } = row;
return {
  ...productData,
  media: Array.isArray(media) ? media : [], // تأكد من أن media مصفوفة
};
```

### 2. إصلاح دالة `getProductById`

#### **التحسينات المطبقة:**
- استخدام نفس الطريقة الجديدة مع `json_agg`
- إضافة `GROUP BY` لتجميع الوسائط
- معالجة آمنة للمصفوفة الفارغة

```typescript
let query = `
  SELECT
    p.*,
    COALESCE(
      json_agg(
        json_build_object(
          'id', m.id,
          'url', m.url,
          'type', m.type,
          'is_main', m.is_main,
          'created_at', m.created_at
        ) ORDER BY m.is_main DESC, m.created_at DESC
      ) FILTER (WHERE m.id IS NOT NULL),
      '[]'::json
    ) AS media
  FROM products p
  LEFT JOIN media m ON p.id = m.product_id
  WHERE p.id = $1
`;

// إذا لم يكن admin، أضف شرط للمنتجات النشطة فقط
if (!isAdmin) {
  query += ' AND p.is_active = true AND p.stock_quantity > 0';
}

query += ' GROUP BY p.id';

const { rows } = await this.fastify.pg.query(query, [id]);
if (rows.length === 0) return null;

const product = {
  ...rows[0],
  media: Array.isArray(rows[0].media) ? rows[0].media : [],
};
```

## المميزات الجديدة

### ✅ **الأداء المحسن:**
- استعلام واحد بدلاً من عدة استعلامات
- تجميع الوسائط في قاعدة البيانات بدلاً من التطبيق
- تقليل عدد الصفوف المُرجعة

### ✅ **الموثوقية:**
- معالجة آمنة للمصفوفات الفارغة
- تجنب الأخطاء عند عدم وجود وسائط
- معالجة شاملة للأخطاء

### ✅ **التناسق:**
- نفس الطريقة المستخدمة في جميع الدوال
- ترتيب الوسائط حسب الأهمية (الرئيسية أولاً)
- بيانات منظمة ومتوقعة

## الاختبار

### **اختبار مع Postman/cURL:**

#### **نجاح الآن:**
```bash
GET /api/products/
# يعيد: 200 OK مع بيانات المنتجات

GET /api/products/{id}
# يعيد: 200 OK مع بيانات المنتج المحدد
```

#### **مع Admin:**
```bash
GET /api/products/
Authorization: Bearer <admin_token>
# يعيد جميع الحقول بما في ذلك stock_quantity و is_active
```

#### **مع User عادي:**
```bash
GET /api/products/
# يعيد البيانات الأساسية فقط
```

## البيانات المُرجعة

### **للمستخدمين العاديين:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid-1",
      "name": "هاتف ذكي",
      "description": "هاتف ذكي بمواصفات عالية",
      "price": 2000.00,
      "discount_price": 1800.00,
      "category_id": "uuid-category",
      "media": [
        {
          "id": "uuid-media",
          "url": "https://cdn.example.com/image.jpg",
          "is_main": true,
          "type": "image"
        }
      ]
    }
  ],
  "total": 25,
  "hasMore": true
}
```

### **للـ Admin:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid-1",
      "name": "هاتف ذكي",
      "description": "هاتف ذكي بمواصفات عالية",
      "price": 2000.00,
      "discount_price": 1800.00,
      "stock_quantity": 50,      // ← متوفر للـ admin
      "is_active": true,         // ← متوفر للـ admin
      "created_at": "2024-01-01T00:00:00Z",  // ← متوفر للـ admin
      "category_id": "uuid-category",
      "media": [
        {
          "id": "uuid-media",
          "url": "https://cdn.example.com/image.jpg",
          "is_main": true,
          "type": "image",
          "created_at": "2024-01-01T00:00:00Z"
        }
      ]
    }
  ],
  "total": 25,
  "hasMore": true
}
```

## الملفات المُحدّثة

### **الكود:**
- ✅ `src/services/products.service.ts` - إصلاح دوال `fetchAllProducts` و `getProductById`

### **التحسينات:**
- ✅ استعلامات قاعدة بيانات محسنة
- ✅ معالجة آمنة للبيانات
- ✅ أداء محسن
- ✅ موثوقية عالية

## الخلاصة

**تم حل المشكلة بنجاح!** 🎉

- ✅ **المشكلة**: خطأ 500 عند جلب المنتجات بسبب مشكلة في استعلام قاعدة البيانات
- ✅ **السبب**: استخدام LEFT JOIN بدون GROUP BY مما يؤدي إلى تكرار البيانات
- ✅ **الحل**: استخدام `json_agg` و `GROUP BY` لتجميع الوسائط بشكل صحيح
- ✅ **النتيجة**: API يعمل الآن بشكل مثالي مع جميع أنواع المستخدمين

الآن يمكنك جلب المنتجات بنجاح من `/api/products` بدون أي أخطاء! ✨
