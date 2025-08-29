# نظام أفضل المنتجات (Top Products System)

## نظرة عامة

تم إضافة نظام تلقائي لتحديث أفضل المنتجات في الإحصائيات عند توصيل الطلبيات. النظام يعمل عبر database triggers ويحدث `top_products` في جدول `stats_aggregated` تلقائياً.

## الميزات

### 1. تحديث تلقائي
- يتم تحديث `top_products` تلقائياً عند تغيير حالة الطلبية إلى `delivered`
- يتم تحديث `top_products` عند إنشاء طلبية مُسلمة مباشرة
- يتم تحديث `top_products` عند حذف طلبية مُسلمة

### 2. البيانات المخزنة
كل منتج في `top_products` يحتوي على:
```json
{
  "product_id": "uuid",
  "product_name": "اسم المنتج",
  "orders_count": 5,
  "total_sales": 150.00
}
```

### 3. الترتيب
المنتجات مرتبة حسب:
1. عدد الطلبات (الأعلى أولاً)
2. إجمالي المبيعات (الأعلى أولاً)

## Database Functions

### `update_top_products_stats(period_type, period_start)`
تحدث أفضل المنتجات لفترة محددة.

### `update_today_top_products()`
تحدث أفضل المنتجات لليوم الحالي.

### `update_all_top_products()`
تحدث أفضل المنتجات لآخر 30 يوم (للاستخدام اليدوي).

## API Endpoints

### جلب أفضل المنتجات لليوم الحالي
```http
GET /statistics/top-products/today
Authorization: Bearer <token>
```

### جلب أفضل المنتجات لفترة محددة
```http
GET /statistics/top-products/:period_type/:period_start
Authorization: Bearer <token>
```

مثال:
```http
GET /statistics/top-products/day/2025-08-27
```

### تحديث أفضل المنتجات لليوم الحالي
```http
POST /statistics/top-products/update-today
Authorization: Bearer <token>
```

## الاستخدام في الكود

### في StatisticsService
```typescript
// جلب أفضل المنتجات لليوم الحالي
const topProducts = await statisticsService.getTodayTopProductsFromStats();

// تحديث أفضل المنتجات
const result = await statisticsService.updateTodayTopProducts();
```

### في OrdersService
يتم تحديث أفضل المنتجات تلقائياً عند:
- تغيير حالة الطلبية إلى `delivered`
- إنشاء طلبية مُسلمة مباشرة
- حذف طلبية مُسلمة

## Database Triggers

تم إنشاء trigger جديد `trigger_orders_stats_enhanced` يحل محل `trigger_orders_stats` القديم ويضيف:
- تحديث `top_products` عند التسليم
- إعادة حساب `top_products` عند إلغاء التسليم
- تحديث `top_products` عند حذف طلبية مُسلمة

## Migration

تم إنشاء migration جديد: `20250115000006_add_top_products_trigger.sql`

### لتطبيق التحديثات:
```sql
-- في Supabase
\i supabase/migrations/20250115000006_add_top_products_trigger.sql
```

## ملاحظات مهمة

1. **الأداء**: يتم تحديث أفضل المنتجات فقط عند تغيير حالة الطلبية، وليس عند كل تحديث
2. **التخزين**: يتم تخزين أفضل 10 منتجات فقط لكل فترة
3. **التحديث التلقائي**: يعمل النظام تلقائياً عبر database triggers
4. **التحديث اليدوي**: يمكن تحديث أفضل المنتجات يدوياً عبر API

## استكشاف الأخطاء

### إذا لم يتم تحديث top_products:
1. تأكد من تطبيق migration الجديد
2. تحقق من أن الطلبية تم تغيير حالتها إلى `delivered`
3. تحقق من logs الخادم
4. استخدم API `POST /statistics/top-products/update-today` للتحديث اليدوي

### للتحقق من البيانات:
```sql
SELECT period_start, top_products 
FROM stats_aggregated 
WHERE period_type = 'day' 
AND period_start >= CURRENT_DATE - INTERVAL '7 days'
ORDER BY period_start DESC;
```

## التطوير المستقبلي

- إضافة دعم للفترات الأخرى (أسبوع، شهر، ربع سنة)
- إضافة إحصائيات أكثر تفصيلاً للمنتجات
- تحسين الأداء للقواعد الكبيرة
- إضافة cache للمنتجات الأكثر طلباً
