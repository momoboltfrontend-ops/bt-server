# دليل تحديث المنتجات المهني (Professional Product Update Guide)

## نظرة عامة

تم تطوير نظام `updateProduct` بشكل شامل ومتقدم يدعم جميع سيناريوهات التحديث الممكنة مع ضمان السلامة والأداء العالي.

## 🏗️ **المعمارية المهنية**

### **تدفق العمليات:**

```
1. التحقق من صحة البيانات (Validation)
2. بدء Transaction
3. قفل المنتج (FOR UPDATE)
4. تحديث البيانات الأساسية
5. معالجة حذف الوسائط
6. معالجة إضافة الوسائط الجديدة
7. تحديث الصورة الرئيسية
8. تحديث عدادات الفئات
9. تسجيل النشاط
10. Commit Transaction
11. تحديث Cache
12. إبطال Cache ذات الصلة
```

## 📋 **الـ Payload المتوقع**

### **البنية الكاملة:**

```typescript
interface UpdateProductPayload {
  // البيانات الأساسية
  name?: string;
  description?: string;
  price?: number;
  discount_price?: number | null;
  stock_quantity?: number;
  category_id?: string;
  is_active?: boolean;

  // إدارة الوسائط
  deleted_media_ids?: string[];
  new_media?: MediaUploadData[];
  main_media_id?: string;
}

interface MediaUploadData {
  file: File | Buffer;
  is_main?: boolean;
  filename: string;
  mimetype?: string;
  size?: number;
}
```

## ✅ **التحقق الشامل (Validation)**

### **قواعد التحقق:**

```typescript
// ✅ السعر
if (price <= 0) throw new Error('السعر يجب أن يكون أكبر من صفر');

// ✅ سعر التخفيض
if (discount_price < 0) throw new Error('سعر التخفيض لا يمكن أن يكون سالباً');
if (discount_price >= price) throw new Error('سعر التخفيض يجب أن يكون أقل من السعر الأصلي');

// ✅ الكمية
if (stock_quantity < 0) throw new Error('كمية المخزون لا يمكن أن تكون سالبة');

// ✅ الاسم
if (!name || name.trim().length === 0) throw new Error('اسم المنتج مطلوب');

// ✅ الفئة
if (category_id) {
  const exists = await checkCategoryExists(category_id);
  if (!exists) throw new Error('الفئة المحددة غير موجودة');
}

// ✅ الوسائط
for (const media of new_media) {
  if (!media.file) throw new Error('ملف الوسيط مطلوب');
  if (!media.filename) throw new Error('اسم الملف مطلوب');
  if (media.size > 10MB) throw new Error('حجم الملف كبير جداً');
  if (!ALLOWED_TYPES.includes(media.mimetype)) throw new Error('نوع الملف غير مدعوم');
}
```

## 🔄 **سيناريوهات التحديث**

### **سيناريو 1: تحديث معلومات أساسية فقط**

```json
{
  "name": "هاتف سامسونج جالاكسي S24",
  "description": "أحدث هاتف ذكي من سامسونج",
  "price": 3500.00,
  "stock_quantity": 25,
  "is_active": true
}
```

**النتيجة:** تحديث البيانات فقط، لا يؤثر على الوسائط.

### **سيناريو 2: إضافة صور جديدة**

```json
{
  "new_media": [
    {
      "file": "buffer-data",
      "is_main": true,
      "filename": "galaxy-s24-main.jpg",
      "mimetype": "image/jpeg"
    },
    {
      "file": "buffer-data",
      "is_main": false,
      "filename": "galaxy-s24-side.jpg",
      "mimetype": "image/jpeg"
    }
  ]
}
```

**النتيجة:** رفع الصور، حفظ في قاعدة البيانات، تحديد الصورة الرئيسية.

### **سيناريو 3: حذف صور وحذف أخرى كرئيسية**

```json
{
  "deleted_media_ids": ["old-media-1", "old-media-2"],
  "main_media_id": "existing-media-uuid"
}
```

**النتيجة:** حذف من S3، حذف من قاعدة البيانات، تحديث الصورة الرئيسية.

### **سيناريو 4: تغيير الفئة**

```json
{
  "category_id": "new-category-uuid"
}
```

**النتيجة:** تحديث الفئة، تحديث عدادات الفئات، إبطال cache الإحصائيات.

### **سيناريو 5: تحديث شامل**

```json
{
  "name": "هاتف سامسونج جالاكسي S24 Ultra",
  "description": "أقوى هاتف في العالم",
  "price": 5000.00,
  "discount_price": 4500.00,
  "category_id": "smartphones-category",
  "is_active": true,
  "deleted_media_ids": ["old-1", "old-2"],
  "new_media": [
    {
      "file": "buffer",
      "is_main": true,
      "filename": "s24-ultra-main.jpg"
    }
  ],
  "main_media_id": "new-media-uuid"
}
```

## 🛡️ **معالجة الأخطاء المتقدمة**

### **أنواع الأخطاء:**

```typescript
try {
  const result = await updateProduct(productId, payload, adminId);
} catch (error) {
  switch (error.message) {
    case 'المنتج غير موجود':
      // إعادة توجيه أو إظهار رسالة
      break;

    case 'السعر يجب أن يكون أكبر من صفر':
    case 'سعر التخفيض يجب أن يكون أقل من السعر الأصلي':
    case 'كمية المخزون لا يمكن أن تكون سالبة':
      // أخطاء validation - إظهار للمستخدم
      break;

    case 'الفئة المحددة غير موجودة':
      // تحديث قائمة الفئات
      break;

    case 'الوسيطة المحددة غير موجودة أو لا تنتمي لهذا المنتج':
      // تحديث قائمة الوسائط
      break;

    case 'حجم الملف كبير جداً':
    case 'نوع الملف غير مدعوم':
      // أخطاء رفع الملفات
      break;

    default:
      // أخطاء عامة
      break;
  }
}
```

## 🚀 **تحسينات الأداء**

### **1. Transaction Safety:**

```typescript
// جميع العمليات في transaction واحد
await client.query('BEGIN');
// ... جميع العمليات
await client.query('COMMIT');

// أو rollback في حالة خطأ
await client.query('ROLLBACK');
```

### **2. Row Locking:**

```sql
-- قفل الصف لمنع التضارب
SELECT * FROM products WHERE id = $1 FOR UPDATE
```

### **3. Smart Cache Updates:**

```typescript
// تحديث cache الفردي
await this.updateCacheAfterUpdate(updatedProduct);

// إبطال cache الإحصائيات عند تغيير الفئة
if (categoryChanged) {
  await statisticsCache.invalidateQuickStats();
  await categoriesCache.invalidateAll();
}
```

### **4. Optimized Queries:**

```sql
-- تحديث عدادات الفئات بكفاءة
UPDATE categories SET products_count = products_count - 1 WHERE id = $1;
UPDATE categories SET products_count = products_count + 1 WHERE id = $2;
```

## 📊 **تسجيل النشاط**

### **تسجيل شامل:**

```typescript
await this.activityLogsService.log({
  admin_id: adminId,
  event_type: 'update',
  table_name: 'products',
  record_id: id,
  details: {
    old_category: existingProduct.category_id,
    new_category: productData.category_id,
    fields_updated: Object.keys(productData),
    has_media_changes: !!(productData.deleted_media_ids?.length || productData.new_media?.length || productData.main_media_id)
  }
});
```

## 🔧 **استخدام في Frontend**

### **1. إنشاء Form Data:**

```typescript
const createUpdatePayload = (formData: FormData): UpdateProductPayload => {
  const payload: UpdateProductPayload = {};

  // البيانات الأساسية
  const name = formData.get('name') as string;
  if (name) payload.name = name;

  const price = formData.get('price') as string;
  if (price) payload.price = parseFloat(price);

  const discountPrice = formData.get('discount_price') as string;
  if (discountPrice) {
    payload.discount_price = discountPrice === '' ? null : parseFloat(discountPrice);
  }

  // الوسائط المحذوفة
  const deletedIds = formData.getAll('deleted_media_ids[]');
  if (deletedIds.length > 0) {
    payload.deleted_media_ids = deletedIds as string[];
  }

  // الوسائط الجديدة
  const files = formData.getAll('media_files[]') as File[];
  if (files.length > 0) {
    payload.new_media = files.map((file, index) => ({
      file,
      is_main: formData.get(`is_main_${index}`) === 'true',
      filename: file.name,
      mimetype: file.type,
      size: file.size
    }));
  }

  return payload;
};
```

### **2. استدعاء API:**

```typescript
const updateProduct = async (productId: string, payload: UpdateProductPayload) => {
  const formData = new FormData();

  // إضافة البيانات الأساسية
  Object.entries(payload).forEach(([key, value]) => {
    if (key === 'new_media') {
      payload.new_media?.forEach((media, index) => {
        formData.append('media_files[]', media.file);
        formData.append(`is_main_${index}`, media.is_main.toString());
      });
    } else if (key === 'deleted_media_ids') {
      payload.deleted_media_ids?.forEach(id => {
        formData.append('deleted_media_ids[]', id);
      });
    } else if (value !== undefined && value !== null) {
      formData.append(key, value.toString());
    }
  });

  const response = await fetch(`/api/products/${productId}`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${token}`
    },
    body: formData
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message);
  }

  return await response.json();
};
```

## 📋 **قائمة المراجعة**

### **✅ تم التحقق من:**

- [x] **Validation شامل** لجميع الحقول
- [x] **Transaction safety** مع rollback تلقائي
- [x] **Row locking** لمنع التضارب
- [x] **Media management** متقدم (إضافة/حذف/تحديث رئيسي)
- [x] **Category counters** تحديث تلقائي
- [x] **Cache management** ذكي
- [x] **Activity logging** شامل
- [x] **Error handling** متقدم
- [x] **Performance optimization** عالي
- [x] **Documentation** كاملة

### **🎯 الميزات المتقدمة:**

- [x] **Smart main image handling** تلقائي
- [x] **File upload validation** شامل
- [x] **S3 integration** آمن
- [x] **Category relationship** صحيح
- [x] **Statistics invalidation** ذكي
- [x] **Comprehensive logging** مفصل

## 🎉 **الخلاصة**

تم تطوير نظام `updateProduct` **مهني ومتكامل** يوفر:

- **🔒 أمان عالي** مع validation شامل
- **⚡ أداء ممتاز** مع caching ذكي
- **🛡️ استقرار تام** مع transactions
- **📝 تتبع شامل** مع activity logs
- **🔄 مرونة كاملة** لجميع سيناريوهات التحديث
- **📊 إحصائيات دقيقة** مع تحديث تلقائي

**النظام جاهز للإنتاج التجاري!** 🚀✨
