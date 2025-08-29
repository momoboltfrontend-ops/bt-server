# دليل Payload لتحديث المنتجات (Update Product Payload Guide)

## نظرة عامة

تم تصميم نظام تحديث المنتجات ليكون شاملاً ومرناً يدعم جميع سيناريوهات التحديث الممكنة.

## 🎯 **الـ Payload المتوقع**

### **1. البنية الأساسية**

```typescript
interface UpdateProductPayload {
  // البيانات الأساسية للمنتج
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
```

### **2. البيانات الأساسية**

#### **أ. اسم المنتج:**
```json
{
  "name": "هاتف ذكي سامسونج"
}
```

#### **ب. الوصف:**
```json
{
  "description": "هاتف ذكي عالي الأداء مع كاميرا متطورة وشاشة AMOLED"
}
```

#### **ج. السعر:**
```json
{
  "price": 2500.50
}
```

#### **د. سعر التخفيض:**
```json
{
  "discount_price": 2200.00  // تخفيض
}
```
```json
{
  "discount_price": null  // إزالة التخفيض
}
```

#### **ه. كمية المخزون:**
```json
{
  "stock_quantity": 50
}
```

#### **و. الفئة:**
```json
{
  "category_id": "category-uuid-here"
}
```

#### **ز. حالة التفعيل:**
```json
{
  "is_active": true   // تفعيل
}
```
```json
{
  "is_active": false  // إلغاء تفعيل
}
```

## 🖼️ **إدارة الوسائط (Media Management)**

### **1. حذف وسائط موجودة**

```json
{
  "deleted_media_ids": [
    "media-uuid-1",
    "media-uuid-2"
  ]
}
```

### **2. إضافة وسائط جديدة**

```json
{
  "new_media": [
    {
      "file": "file-buffer-here",
      "is_main": true,
      "filename": "samsung-phone-main.jpg"
    },
    {
      "file": "file-buffer-here",
      "is_main": false,
      "filename": "samsung-phone-side.jpg"
    }
  ]
}
```

### **3. تغيير الصورة الرئيسية**

```json
{
  "main_media_id": "media-uuid-here"
}
```

## 📋 **أمثلة شاملة للـ Payload**

### **مثال 1: تحديث معلومات أساسية فقط**

```json
{
  "name": "هاتف سامسونج جالاكسي S24",
  "description": "أحدث هاتف ذكي من سامسونج مع تقنية AI متطورة",
  "price": 3500.00,
  "stock_quantity": 25,
  "is_active": true
}
```

### **مثال 2: إضافة تخفيض**

```json
{
  "discount_price": 3200.00
}
```

### **مثال 3: إزالة التخفيض**

```json
{
  "discount_price": null
}
```

### **مثال 4: تغيير الفئة**

```json
{
  "category_id": "new-category-uuid"
}
```

### **مثال 5: إضافة صور جديدة**

```json
{
  "new_media": [
    {
      "file": "base64-or-buffer-data",
      "is_main": true,
      "filename": "galaxy-s24-front.jpg"
    },
    {
      "file": "base64-or-buffer-data",
      "is_main": false,
      "filename": "galaxy-s24-back.jpg"
    }
  ]
}
```

### **مثال 6: حذف صور وحذف أخرى كرئيسية**

```json
{
  "deleted_media_ids": ["old-media-uuid-1", "old-media-uuid-2"],
  "main_media_id": "existing-media-uuid"
}
```

### **مثال 7: تحديث شامل (جميع الحقول)**

```json
{
  "name": "هاتف سامسونج جالاكسي S24 Ultra",
  "description": "أقوى هاتف ذكي في العالم مع S Pen وكاميرا 200MP",
  "price": 5000.00,
  "discount_price": 4500.00,
  "stock_quantity": 15,
  "category_id": "smartphones-category-uuid",
  "is_active": true,
  "deleted_media_ids": ["old-media-1", "old-media-2"],
  "new_media": [
    {
      "file": "main-image-buffer",
      "is_main": true,
      "filename": "s24-ultra-main.jpg"
    },
    {
      "file": "side-image-buffer",
      "is_main": false,
      "filename": "s24-ultra-side.jpg"
    }
  ],
  "main_media_id": "existing-media-uuid"
}
```

## 🔄 **سيناريوهات التحديث المختلفة**

### **سيناريو 1: تحديث معلومات أساسية فقط**
- ✅ لا يؤثر على الوسائط
- ✅ لا يؤثر على الفئة

### **سيناريو 2: تغيير الفئة**
- ✅ يحدث products_count في الفئات
- ✅ يبطل cache الفئات والإحصائيات

### **سيناريو 3: إضافة صور جديدة**
- ✅ رفع الملفات إلى S3
- ✅ حفظ في قاعدة البيانات
- ✅ تحديد الصورة الرئيسية تلقائياً إذا لم تحدد

### **سيناريو 4: حذف صور**
- ✅ حذف من S3
- ✅ حذف من قاعدة البيانات
- ✅ منع حذف الصورة الرئيسية الوحيدة

### **سيناريو 5: تغيير الصورة الرئيسية**
- ✅ تحديث جميع الصور لتكون غير رئيسية
- ✅ تعيين الصورة المحددة كرئيسية

### **سيناريو 6: تحديث شامل**
- ✅ جميع العمليات في transaction واحد
- ✅ rollback تلقائي في حالة خطأ
- ✅ تحديث cache بشكل صحيح

## ✅ **Validation والتحقق**

### **القواعد الأساسية:**

```typescript
// السعر يجب أن يكون أكبر من صفر
if (price <= 0) throw new Error('السعر يجب أن يكون أكبر من صفر');

// سعر التخفيض يجب أن يكون أقل من السعر الأصلي
if (discount_price >= price) throw new Error('سعر التخفيض يجب أن يكون أقل من السعر الأصلي');

// الكمية لا يمكن أن تكون سالبة
if (stock_quantity < 0) throw new Error('كمية المخزون لا يمكن أن تكون سالبة');

// الفئة يجب أن تكون موجودة
if (category_id) {
  const category = await checkCategoryExists(category_id);
  if (!category) throw new Error('الفئة المحددة غير موجودة');
}
```

### **Validation للوسائط:**

```typescript
// التحقق من صحة الملفات
for (const media of new_media) {
  if (!media.file) throw new Error('ملف الوسيط مطلوب');
  if (!media.filename) throw new Error('اسم الملف مطلوب');

  // التحقق من حجم الملف
  if (media.file.size > MAX_FILE_SIZE) {
    throw new Error('حجم الملف كبير جداً');
  }

  // التحقق من نوع الملف
  if (!ALLOWED_MIME_TYPES.includes(media.file.mimetype)) {
    throw new Error('نوع الملف غير مدعوم');
  }
}
```

## 🚀 **كيفية الاستخدام في Frontend**

### **1. إنشاء Form Data:**

```typescript
const createUpdatePayload = (formData: FormData, productId: string) => {
  const payload: UpdateProductPayload = {};

  // البيانات الأساسية
  if (formData.get('name')) payload.name = formData.get('name') as string;
  if (formData.get('description')) payload.description = formData.get('description') as string;
  if (formData.get('price')) payload.price = parseFloat(formData.get('price') as string);
  if (formData.get('discount_price')) {
    const discount = formData.get('discount_price') as string;
    payload.discount_price = discount === '' ? null : parseFloat(discount);
  }
  if (formData.get('stock_quantity')) payload.stock_quantity = parseInt(formData.get('stock_quantity') as string);
  if (formData.get('category_id')) payload.category_id = formData.get('category_id') as string;
  if (formData.get('is_active')) payload.is_active = formData.get('is_active') === 'true';

  // الوسائط المحذوفة
  const deletedMediaIds = formData.getAll('deleted_media_ids[]');
  if (deletedMediaIds.length > 0) {
    payload.deleted_media_ids = deletedMediaIds as string[];
  }

  // الوسائط الجديدة
  const newMediaFiles = formData.getAll('new_media[]');
  if (newMediaFiles.length > 0) {
    payload.new_media = newMediaFiles.map((file, index) => ({
      file: file,
      is_main: formData.get(`new_media_main_${index}`) === 'true',
      filename: formData.get(`new_media_filename_${index}`) as string || file.name
    }));
  }

  // الصورة الرئيسية
  if (formData.get('main_media_id')) {
    payload.main_media_id = formData.get('main_media_id') as string;
  }

  return payload;
};
```

### **2. إرسال الطلب:**

```typescript
const updateProduct = async (productId: string, payload: UpdateProductPayload) => {
  const formData = new FormData();

  // إضافة البيانات الأساسية
  Object.entries(payload).forEach(([key, value]) => {
    if (key === 'new_media') {
      // معالجة الوسائط الجديدة
      payload.new_media?.forEach((media, index) => {
        formData.append('new_media[]', media.file);
        formData.append(`new_media_main_${index}`, media.is_main.toString());
        formData.append(`new_media_filename_${index}`, media.filename);
      });
    } else if (key === 'deleted_media_ids') {
      // معالجة الوسائط المحذوفة
      payload.deleted_media_ids?.forEach(id => {
        formData.append('deleted_media_ids[]', id);
      });
    } else if (value !== undefined) {
      formData.append(key, value.toString());
    }
  });

  const response = await fetch(`/api/products/${productId}`, {
    method: 'PUT',
    body: formData,
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message);
  }

  return await response.json();
};
```

## 🛡️ **معالجة الأخطاء**

### **أنواع الأخطاء المحتملة:**

```typescript
try {
  const result = await updateProduct(productId, payload);
  console.log('Product updated successfully:', result);
} catch (error) {
  switch (error.message) {
    case 'المنتج غير موجود':
      // معالجة خطأ المنتج غير موجود
      break;

    case 'السعر يجب أن يكون أكبر من صفر':
      // معالجة خطأ السعر
      break;

    case 'سعر التخفيض يجب أن يكون أقل من السعر الأصلي':
      // معالجة خطأ التخفيض
      break;

    case 'الفئة المحددة غير موجودة':
      // معالجة خطأ الفئة
      break;

    case 'الوسيطة المحددة غير موجودة أو لا تنتمي لهذا المنتج':
      // معالجة خطأ الوسيطة
      break;

    default:
      // معالجة الأخطاء العامة
      break;
  }
}
```

## 📊 **الاستجابة المتوقعة**

### **نجاح:**

```json
{
  "success": true,
  "data": {
    "id": "product-uuid",
    "name": "هاتف سامسونج جالاكسي S24",
    "description": "هاتف ذكي عالي الأداء",
    "price": 3500.00,
    "discount_price": 3200.00,
    "stock_quantity": 25,
    "category_id": "category-uuid",
    "is_active": true,
    "created_at": "2024-01-01T00:00:00Z",
    "media": [
      {
        "id": "media-uuid-1",
        "url": "https://cdn.example.com/image1.jpg",
        "is_main": true,
        "type": "image"
      },
      {
        "id": "media-uuid-2",
        "url": "https://cdn.example.com/image2.jpg",
        "is_main": false,
        "type": "image"
      }
    ]
  }
}
```

### **فشل:**

```json
{
  "success": false,
  "message": "سعر التخفيض يجب أن يكون أقل من السعر الأصلي",
  "error": "ValidationError"
}
```

## 🎯 **الميزات المتقدمة**

### **1. Transaction Safety:**
- ✅ جميع العمليات في transaction واحد
- ✅ Rollback تلقائي في حالة خطأ
- ✅ ضمان سلامة البيانات

### **2. Cache Management:**
- ✅ تحديث cache تلقائي
- ✅ إبطال cache ذكي
- ✅ تحسين الأداء

### **3. Media Handling:**
- ✅ رفع آمن للملفات
- ✅ حذف آمن من S3
- ✅ إدارة الصور الرئيسية

### **4. Activity Logging:**
- ✅ تسجيل جميع التغييرات
- ✅ تتبع العمليات
- ✅ مراجعة شاملة

## ✨ **الخلاصة**

تم تصميم نظام تحديث المنتجات ليكون:

- **🔄 مرن:** يدعم جميع أنواع التحديثات
- **🛡️ آمن:** validation شامل ومعالجة أخطاء متقدمة
- **⚡ سريع:** cache ذكي وتحسينات الأداء
- **📝 موثق:** دليل شامل وأمثلة عملية
- **🎯 احترافي:** كود منظم وقابل للصيانة

**النظام جاهز للاستخدام في أي مشروع تجاري!** 🚀
