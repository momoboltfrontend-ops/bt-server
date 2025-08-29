# 📡 **تنسيق الطلبات المتوقعة للـ API**

## 🔧 **إصلاح مشكلة Circular Structure**

تم إصلاح المشكلة عبر:
- تجنب تسجيل كائنات File مباشرة في logs
- تسجيل المعلومات الآمنة فقط (أسماء المفاتيح، العدد، إلخ)

---

## 📤 **تنسيق الطلب المتوقع - إنشاء منتج جديد**

### **Endpoint:**
```
POST /api/products
```

### **Content-Type:**
```
multipart/form-data
```

### **Headers:**
```
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: multipart/form-data
```

### **Body Fields:**

#### **الحقول الأساسية:**
```javascript
// معلومات المنتج الأساسية
name: "دفاع كهربائي"                    // string (مطلوب)
description: "وصف المنتج..."              // string (اختياري)
price: "100"                           // string (سيتم تحويله إلى number)
discount_price: "null" أو "80"          // string (null إذا لم يكن هناك خصم)
stock_quantity: "25"                   // string (سيتم تحويله إلى number)
is_active: "true"                      // string (سيتم تحويله إلى boolean)
category_id: "uuid-string"             // string (UUID للفئة - اختياري)
```

#### **حقول الوسائط:**
```javascript
// الصور (حتى 10 صور)
media_0: File                          // File object
media_0_is_main: "true"                // string ("true" أو "false")
media_1: File                          // File object  
media_1_is_main: "false"               // string ("true" أو "false")
// ... وهكذا حتى media_9
```

---

## 📥 **مثال عملي - Frontend Code**

```javascript
const onSubmit = async (data) => {
  const formData = new FormData();
  
  // إضافة البيانات الأساسية
  formData.append('name', data.name);
  if (data.description) {
    formData.append('description', data.description);
  }
  formData.append('price', data.price.toString());
  
  // معالجة سعر الخصم
  if (hasDiscount && data.discount_price) {
    formData.append('discount_price', data.discount_price.toString());
  } else {
    formData.append('discount_price', 'null');
  }
  
  formData.append('stock_quantity', data.stock_quantity?.toString() || '0');
  formData.append('is_active', data.is_active.toString());
  
  if (data.category_id) {
    formData.append('category_id', data.category_id);
  }
  
  // إضافة الصور
  mediaFiles.forEach((mediaFile, index) => {
    if (mediaFile.file) {
      formData.append(`media_${index}`, mediaFile.file);
      formData.append(`media_${index}_is_main`, mediaFile.is_main ? 'true' : 'false');
    }
  });
  
  // إرسال الطلب
  await fetch('/api/products', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`
      // لا تضع Content-Type - سيتم تعيينه تلقائياً للـ FormData
    },
    body: formData
  });
};
```

---

## 🔄 **تنسيق الطلب - تحديث منتج**

### **Endpoint:**
```
PUT /api/products/:id
```

### **Body Fields الإضافية:**

```javascript
// الوسائط الجديدة
new_media_0: File                      // File object
new_media_0_is_main: "false"           // string
new_media_1: File                      // File object
new_media_1_is_main: "true"            // string

// الوسائط المحذوفة
deleted_media_ids: '["uuid1","uuid2"]' // JSON string array

// تغيير الصورة الرئيسية
main_media_id: "uuid-string"           // UUID للصورة الجديدة الرئيسية
```

---

## 📊 **الاستجابة المتوقعة**

### **نجح الطلب (201 Created):**
```json
{
  "success": true,
  "message": "تم إنشاء المنتج بنجاح",
  "data": {
    "product": {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "name": "دفاع كهربائي",
      "description": "وصف المنتج...",
      "price": 100,
      "discount_price": null,
      "stock_quantity": 25,
      "is_active": true,
      "category_id": "456bcdef-a89b-12d3-a456-426614174000",
      "created_at": "2025-01-15T10:30:00Z",
      "media": [
        {
          "id": "789fcdeb-a89b-12d3-a456-426614174000",
          "product_id": "123e4567-e89b-12d3-a456-426614174000",
          "url": "https://bucket.r2.cloudflarestorage.com/image1.jpg",
          "public_id": "1736937000-abc123.jpg",
          "type": "image",
          "is_main": true,
          "created_at": "2025-01-15T10:30:00Z"
        }
      ]
    }
  }
}
```

### **فشل الطلب (400 Bad Request):**
```json
{
  "success": false,
  "message": "خطأ في التحقق من البيانات",
  "errors": [
    {
      "code": "too_small",
      "minimum": 0.01,
      "type": "number",
      "inclusive": true,
      "exact": false,
      "message": "السعر يجب أن يكون أكبر من صفر",
      "path": ["price"]
    }
  ]
}
```

---

## ⚠️ **ملاحظات مهمة**

### 1. **أنواع البيانات:**
- جميع القيم في FormData هي strings
- سيتم تحويلها إلى الأنواع المناسبة في الـ backend
- `"true"/"false"` للقيم المنطقية
- `"null"` للقيم الفارغة

### 2. **الملفات:**
- يجب أن تكون File objects صالحة
- الأنواع المدعومة: JPEG, PNG, WebP
- الحد الأقصى: 10MB لكل ملف
- حتى 10 ملفات لكل منتج

### 3. **سعر الخصم:**
- إذا لم يكن هناك خصم: `discount_price: "null"`
- إذا كان هناك خصم: `discount_price: "80.50"`
- يجب أن يكون أقل من السعر الأساسي

### 4. **الصورة الرئيسية:**
- صورة واحدة فقط يمكن أن تكون `is_main: true`
- إذا لم يتم تحديد صورة رئيسية، ستكون الأولى رئيسية تلقائياً

### 5. **معرفات UUID:**
- `category_id` يجب أن يكون UUID صالح
- سيتم التحقق من وجود الفئة في قاعدة البيانات

---

## 🔍 **مثال على الطلب الكامل**

```javascript
// إنشاء FormData
const formData = new FormData();

// البيانات الأساسية
formData.append('name', 'دفاع كهربائي');
formData.append('description', 'جهاز دفاع كهربائي قوي ومتطور');
formData.append('price', '100');
formData.append('discount_price', '80');
formData.append('stock_quantity', '25');
formData.append('is_active', 'true');
formData.append('category_id', '123e4567-e89b-12d3-a456-426614174000');

// الصور
formData.append('media_0', file1); // File object
formData.append('media_0_is_main', 'true');
formData.append('media_1', file2); // File object  
formData.append('media_1_is_main', 'false');

// إرسال الطلب
const response = await fetch('/api/products', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIs...'
  },
  body: formData
});

const result = await response.json();
console.log(result);
```

---

## ✅ **التحقق من صحة الطلب**

قبل الإرسال، تأكد من:
- [ ] وجود `name` (مطلوب)
- [ ] `price` رقم موجب (مطلوب)
- [ ] `discount_price` أقل من `price` إذا كان موجوداً
- [ ] `stock_quantity` رقم صحيح غير سالب
- [ ] `category_id` UUID صالح إذا كان موجوداً
- [ ] الملفات من النوع المدعوم وبالحجم المناسب
- [ ] صورة رئيسية واحدة فقط
