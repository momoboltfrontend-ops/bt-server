# 🖼️ **نظام إدارة الوسائط المحسن**

## 📋 **التحسينات المطبقة**

### 1. **تحسين التحقق من الملفات**
```typescript
// التحقق من نوع وحجم الملف
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

validateFile(file: any) {
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    throw new MediaError(`Invalid file type`);
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new MediaError(`File too large`);
  }
}
```

### 2. **معالجة أخطاء محسنة**
```typescript
try {
  await mediaManagement.uploadFile(file);
} catch (error) {
  if (error instanceof MediaError) {
    // خطأ معروف من النظام
    this.fastify.log.warn(error.message);
  } else {
    // خطأ غير متوقع
    this.fastify.log.error(error);
  }
}
```

### 3. **فهارس محسنة**
```sql
-- فهرس للصور الرئيسية
CREATE INDEX idx_media_main_images 
ON media (product_id, is_main) 
WHERE is_main = true;

-- فهرس للبحث حسب النوع
CREATE INDEX idx_media_type 
ON media (type, product_id);
```

### 4. **دوال مساعدة في PostgreSQL**
```sql
-- دالة للحصول على الصورة الرئيسية
SELECT * FROM get_product_main_image(product_id);

-- دالة لتحديث الصورة الرئيسية
SELECT update_product_main_image(product_id, media_id);
```

---

## 🔧 **كيفية الاستخدام**

### 1. **رفع ملف جديد**
```typescript
const result = await mediaManagement.uploadFile(file);
// result = { public_id: '...', url: '...' }
```

### 2. **حذف ملف**
```typescript
await mediaManagement.deleteFile(public_id);
```

### 3. **تحديث الصورة الرئيسية**
```sql
SELECT update_product_main_image(
  '123e4567-e89b-12d3-a456-426614174000', -- product_id
  '987fcdeb-a89b-12d3-a456-426614174000'  -- media_id
);
```

---

## 🚫 **القيود والتحقق**

### 1. **أنواع الملفات المسموحة**
- ✅ JPEG/JPG
- ✅ PNG
- ✅ WebP
- ❌ GIF (غير مدعوم)
- ❌ SVG (غير مدعوم)

### 2. **حدود الحجم**
- 🔼 الحد الأقصى: 5MB
- ⚠️ الملفات الأكبر سيتم رفضها

### 3. **قيود الصور الرئيسية**
- ✅ صورة رئيسية واحدة فقط لكل منتج
- ❌ لا يمكن حذف الصورة الرئيسية
- ✅ يمكن تغيير الصورة الرئيسية

---

## 🏗️ **البنية الجديدة**

### 1. **جدول الوسائط**
```sql
CREATE TABLE media (
    id UUID PRIMARY KEY,
    product_id UUID NOT NULL,
    url TEXT NOT NULL,
    public_id TEXT NOT NULL,
    type TEXT NOT NULL,
    is_main BOOLEAN DEFAULT false,
    created_at TIMESTAMP NOT NULL
);
```

### 2. **الفهارس**
```sql
CREATE INDEX idx_media_product_id ON media (product_id);
CREATE INDEX idx_media_main_images ON media (product_id, is_main);
CREATE INDEX idx_media_type ON media (type, product_id);
CREATE INDEX idx_media_created_at ON media (created_at DESC);
```

---

## 🔍 **معالجة الأخطاء**

### 1. **أخطاء الرفع**
```typescript
try {
  await mediaManagement.uploadFile(file);
} catch (error) {
  if (error.message.includes('size')) {
    // خطأ في حجم الملف
  } else if (error.message.includes('type')) {
    // خطأ في نوع الملف
  }
}
```

### 2. **أخطاء الحذف**
```typescript
try {
  await mediaManagement.deleteFile(public_id);
} catch (error) {
  if (error.message.includes('not found')) {
    // الملف غير موجود
  }
}
```

---

## 📊 **تحسينات الأداء**

### 1. **تخزين مؤقت للصور**
- ✅ فهارس محسنة
- ✅ استعلامات مجمعة
- ✅ تحميل كسول للصور

### 2. **تحسين الاستعلامات**
```sql
-- استعلام محسن للصور
SELECT * FROM get_product_media($1)
WHERE type = 'image'
ORDER BY is_main DESC, created_at DESC;
```

### 3. **معالجة متوازية**
```typescript
// رفع متوازي للصور
await Promise.all(
  files.map(file => mediaManagement.uploadFile(file))
);
```

---

## 🔐 **الأمان**

### 1. **التحقق من الملفات**
- ✅ فحص نوع MIME
- ✅ فحص حجم الملف
- ✅ فحص محتوى الملف

### 2. **حماية البيانات**
- ✅ تشفير النقل
- ✅ صلاحيات S3
- ✅ تحقق من الملكية

### 3. **تتبع الأخطاء**
- ✅ سجلات مفصلة
- ✅ تتبع الاستخدام
- ✅ إشعارات الأخطاء

---

## 🚀 **الاستخدام المثالي**

### 1. **رفع صور المنتج**
```typescript
// رفع الصور
const mediaResults = await Promise.all(
  files.map(file => mediaManagement.uploadFile(file))
);

// إدخال في قاعدة البيانات
const mediaIds = await insertProductMedia(
  productId, 
  mediaResults
);
```

### 2. **تحديث صور المنتج**
```typescript
// حذف الصور القديمة
await deleteProductMedia(productId, mediaIdsToDelete);

// رفع صور جديدة
await uploadNewProductMedia(productId, newFiles);

// تحديث الصورة الرئيسية
await updateMainImage(productId, mainImageId);
```

### 3. **استرجاع صور المنتج**
```typescript
// الحصول على جميع الصور
const media = await getProductMedia(productId);

// الحصول على الصورة الرئيسية فقط
const mainImage = await getProductMainImage(productId);
```

---

## 📝 **ملاحظات مهمة**

1. **الصور الرئيسية**
   - يجب أن يكون لكل منتج صورة رئيسية واحدة
   - لا يمكن حذف الصورة الرئيسية
   - يمكن تغيير الصورة الرئيسية

2. **معالجة الأخطاء**
   - استمرار العملية حتى مع فشل بعض الصور
   - تسجيل جميع الأخطاء
   - إرجاع رسائل خطأ واضحة

3. **الأداء**
   - استخدام الفهارس المناسبة
   - تجميع الاستعلامات
   - معالجة متوازية للصور

---

## ✅ **قائمة التحقق**

### عند رفع صور جديدة:
- [ ] التحقق من نوع الملف
- [ ] التحقق من حجم الملف
- [ ] رفع الملف إلى S3
- [ ] حفظ البيانات في قاعدة البيانات
- [ ] تحديث الصورة الرئيسية إذا لزم الأمر

### عند حذف صور:
- [ ] التحقق من ملكية الصور
- [ ] التأكد من عدم حذف الصورة الرئيسية
- [ ] حذف الملفات من S3
- [ ] حذف السجلات من قاعدة البيانات
- [ ] تحديث الكاش

### عند تحديث الصورة الرئيسية:
- [ ] التحقق من وجود الصورة
- [ ] التحقق من ملكية الصورة
- [ ] تحديث جميع الصور المرتبطة
- [ ] تحديث الكاش
