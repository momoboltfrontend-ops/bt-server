# إصلاح مشكلة رفع الصور في إنشاء المنتجات

## المشكلة
كان يحدث timeout عند رفع الصور مع المنتج بسبب معالجة غير فعالة لـ multipart data.

## الحلول المطبقة

### 1. تحسين معالجة Multipart Data في Controller

#### قبل الإصلاح:
- كان يتم معالجة streams بشكل معقد
- تحويل stream إلى buffer في كل مرة
- معالجة غير فعالة للحقول النصية

#### بعد الإصلاح:
- قراءة الملفات كاملة في الـ controller
- تحويل إلى buffers في وقت مبكر
- معالجة أكثر كفاءة للحقول النصية

```typescript
// الطريقة الجديدة المحسنة
for await (const part of parts) {
  if (part.type === 'file') {
    // قراءة الملف كاملاً وتحويله إلى buffer
    const chunks: Buffer[] = [];
    let totalSize = 0;
    
    for await (const chunk of part.file) {
      totalSize += chunk.length;
      if (totalSize > MAX_SIZE) {
        throw new Error(`File ${part.filename} is too large`);
      }
      chunks.push(chunk);
    }
    
    const buffer = Buffer.concat(chunks);
    // إنشاء file object جاهز للاستخدام
  }
}
```

### 2. تحسين Service Layer

#### قبل الإصلاح:
- إعادة معالجة streams في الـ service
- تحويل buffer مرة أخرى

#### بعد الإصلاح:
- الملفات تأتي جاهزة كـ buffers
- لا حاجة لمعالجة إضافية
- تحسين الأداء بشكل كبير

### 3. تحسين إعدادات Fastify Multipart

```typescript
await fastify.register(multipart, {
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 10,
    fields: 30, // زيادة عدد الحقول
    fieldSize: 1024 * 1024, // 1MB لكل حقل نصي
    fieldsSize: 5 * 1024 * 1024 // 5MB إجمالي للحقول النصية
  },
  attachFieldsToBody: false, // تجنب مشاكل الذاكرة
  throwFileSizeLimit: false, // معالجة يدوية للأخطاء
  // معالجة محسنة للملفات
  onFile: (part: any) => {
    part._buf = [];
    part.on('data', (chunk: Buffer) => {
      part._buf.push(chunk);
    });
  }
});
```

## المزايا

### 1. سرعة أكبر
- تقليل الوقت المطلوب لمعالجة الملفات
- لا حاجة لتحويل stream إلى buffer عدة مرات

### 2. ذاكرة أقل استهلاكاً
- قراءة الملفات مرة واحدة فقط
- تجنب مشاكل الذاكرة مع الملفات الكبيرة

### 3. معالجة أخطاء أفضل
- التحقق من حجم الملف أثناء القراءة
- رسائل خطأ أكثر وضوحاً

### 4. توافق أكبر
- يدعم أنواع ملفات متعددة
- يدعم حقول نصية أكثر

## التحقق من الإصلاح

### اختبار رفع الصور:
1. حاول رفع منتج مع صور
2. يجب أن يتم الرفع بسرعة أكبر
3. لا يحدث timeout

### فحص الـ logs:
```bash
# في الخادم
tail -f logs/app.log | grep -E "(Processing media file|Successfully processed)"
```

### الاستعلام عن الأخطاء:
```sql
-- فحص المنتجات المرفوعة حديثاً
SELECT p.name, COUNT(m.id) as media_count
FROM products p
LEFT JOIN media m ON p.id = m.product_id
WHERE p.created_at >= NOW() - INTERVAL '1 hour'
GROUP BY p.id, p.name
ORDER BY p.created_at DESC;
```

## ملاحظات مهمة

1. **الحد الأقصى للحجم**: 10MB لكل ملف
2. **عدد الملفات**: حتى 10 ملفات لكل منتج
3. **الأنواع المدعومة**: JPEG, PNG, WebP
4. **الحقول النصية**: حتى 30 حقل نصي

## استكشاف الأخطاء

### إذا استمر الـ timeout:
1. تحقق من حجم الملفات (أقل من 10MB)
2. تحقق من نوع الملفات (JPEG, PNG, WebP)
3. تحقق من اتصال الإنترنت

### إذا حدث خطأ في الرفع:
1. تحقق من متغيرات البيئة لـ S3/R2
2. تحقق من صلاحيات رفع الملفات
3. راجع logs الخادم

## التطوير المستقبلي

- دعم المزيد من أنواع الملفات
- ضغط الصور تلقائياً
- تحسين الأداء للملفات الأكبر حجماً
- دعم الرفع المتعدد المراحل (chunked upload)
