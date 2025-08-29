# دليل استخدام نظام الإحصائيات اليدوي

## نظرة عامة

تم تحويل النظام ليعتمد على **التحديث اليدوي** للإحصائيات بدلاً من استخدام database triggers. هذا يضمن:

### ✅ المزايا:
- **سيطرة كاملة** على تحديث البيانات
- **أداء أفضل** وأكثر استقراراً
- **سهولة التتبع** والتصحيح
- **معالجة أخطاء** محسنة

---

## كيف يعمل النظام

### عند إنشاء طلب جديد:
```typescript
// في createOrderByCustomer و createOrderByAdmin
await this.updateOrderStats(
  orderDate,      // تاريخ الطلب
  cityId,         // معرف المدينة
  totalAmount,    // إجمالي المبلغ
  1,              // orders_delta (+1)
  0,              // orders_delivered_delta (0 للطلب الجديد)
  adminId         // معرف الإداري (اختياري)
);
```

### عند تحديث حالة الطلب:
```typescript
// عندما يصبح الطلب مُسلم
await this.updateOrderStats(
  orderDate,
  cityId,
  totalAmount,
  0,              // لا تغيير في عدد الطلبات
  1,              // +1 للطلبات المُسلمة
  adminId
);

// تحديث أفضل المنتجات
await this.updateTopProducts(orderDate);
```

### عند حذف طلب:
```typescript
// تقليل الإحصائيات
await this.updateOrderStats(
  orderDate,
  cityId,
  -totalAmount,   // سالب للتقليل
  -1,             // -1 للطلبات
  delivered ? -1 : 0, // -1 إذا كان مُسلم
  adminId
);
```

---

## الدوال المستخدمة

### `updateOrderStats()`
تحديث الإحصائيات الأساسية في ثلاث جداول:

1. **`stats_aggregated`** - إحصائيات مجمعة
2. **`stats_by_dim`** - إحصائيات حسب المدينة
3. **`stats_by_dim`** - إحصائيات حسب الإداري (إذا تم توفير adminId)

### `updateTopProducts()`
تحديث قائمة أفضل 10 منتجات لليوم المحدد بناءً على:
- عدد الطلبات المُسلمة
- إجمالي المبيعات

---

## الجداول المُحدَّثة

### `stats_aggregated`
```sql
CREATE TABLE stats_aggregated (
  period_type VARCHAR(10),     -- 'day', 'week', 'month', etc.
  period_start DATE,           -- تاريخ البداية
  new_orders INT,              -- عدد الطلبات الجديدة
  orders_delivered INT,        -- عدد الطلبات المُسلمة
  sales_total NUMERIC(14,2),   -- إجمالي المبيعات
  top_products JSONB,          -- أفضل المنتجات
  updated_at TIMESTAMPTZ
);
```

### `stats_by_dim`
```sql
CREATE TABLE stats_by_dim (
  period_type VARCHAR(10),     -- نوع الفترة
  period_start DATE,           -- تاريخ البداية
  dim_type VARCHAR(30),        -- 'city', 'category', 'admin'
  dim_id UUID,                 -- معرف البُعد
  orders_total INT,            -- إجمالي الطلبات
  sales_total NUMERIC(14,2),   -- إجمالي المبيعات
  updated_at TIMESTAMPTZ
);
```

### `statistics`
```sql
CREATE TABLE statistics (
  key TEXT PRIMARY KEY,        -- مفتاح الإحصائية
  value INTEGER                 -- قيمة الإحصائية
);
```

---

## معالجة الأخطاء

### في جميع العمليات:

```typescript
try {
  await this.updateOrderStats(orderDate, cityId, totalAmount, ordersDelta, deliveredDelta, adminId);
  this.fastify.log.info('Statistics updated successfully');
} catch (statsError) {
  this.fastify.log.error('Failed to update statistics:', statsError);
  // لا نفشل العملية الأساسية لو فشل تحديث الإحصائيات
}
```

### ✅ الممارسات المتبعة:
- **عدم إفشال العمليات الأساسية** بسبب فشل الإحصائيات
- **تسجيل مفصل** للأخطاء في logs
- **معالجة استثنائية** للمشاكل
- **استمرارية النظام** في حالة فشل الإحصائيات

---

## الاختبار والتشغيل

### 1. تطبيق Migration:
```sql
-- تشغيل في Supabase أو PostgreSQL
\i supabase/migrations/20250115000008_verify_statistics_setup.sql
```

### 2. اختبار النظام:
```bash
# إنشاء طلب جديد
curl -X POST "http://localhost:3001/api/orders" \
  -H "Content-Type: application/json" \
  -d '{"customer_name":"Test","city_id":"city-123","phone_primary":"1234567890","products":[{"product_id":"prod-1","quantity":1}]}'

# التحقق من الإحصائيات
curl -X GET "http://localhost:3001/api/statistics"

# تحديث حالة الطلب
curl -X PUT "http://localhost:3001/api/orders/order-uuid" \
  -H "Content-Type: application/json" \
  -d '{"status":"delivered"}'
```

### 3. مراقبة Logs:
```bash
# البحث عن تحديثات الإحصائيات
grep "Statistics updated" /path/to/logs/app.log

# البحث عن أخطاء الإحصائيات
grep "Failed to update statistics" /path/to/logs/app.log
```

---

## الأداء والتحسينات

### مقارنة مع Triggers:

| الجانب | Triggers | Manual Updates |
|--------|----------|----------------|
| **الأداء** | عالي الحمل | محسن |
| **السيطرة** | محدودة | كاملة |
| **التتبع** | صعب | سهل |
| **التصحيح** | معقد | بسيط |
| **الاختبار** | صعب | سهل |

### ✅ النتائج:
- **أداء أفضل** - لا overhead من triggers
- **تتبع أسهل** - كود واضح ومُعلم
- **اختبار أسهل** - يمكن اختبار كل دالة منفصلة
- **موثوقية أعلى** - معالجة أخطاء محسنة

---

## ملخص التغييرات

### الملفات المُحدَّثة:

1. **`src/services/orders.service.ts`** ✅
   - إضافة `updateOrderStats()`
   - إضافة `updateTopProducts()`
   - تحديث جميع دوال CRUD
   - إزالة الاعتماد على triggers

2. **`src/controllers/statistics.controller.ts`** ✅
   - تبسيط إلى دالة أساسية واحدة
   - إزالة التعقيدات غير الضرورية

3. **`supabase/migrations/20250115000008_verify_statistics_setup.sql`** ✅
   - التحقق من إعداد الجداول
   - إضافة indexes مطلوبة
   - التأكد من عدم وجود triggers

### الدوال المُحدَّثة:
- ✅ `createOrderByCustomer`
- ✅ `createOrderByAdmin`
- ✅ `updateOrder`
- ✅ `deleteOrder`

---

## الخلاصة

تم تحويل النظام بنجاح ليعمل **بدون triggers** مع الحفاظ على جميع الوظائف:

- **إحصائيات دقيقة** ✅
- **أداء محسن** ✅
- **سهولة الصيانة** ✅
- **معالجة أخطاء قوية** ✅

النظام الآن **أكثر كفاءة وموثوقية**! 🚀
