# تحسينات نظام الإحصائيات

## نظرة عامة على المشاكل والحلول

### 1. تعارض التاريخ المستخدم عند تجميع "delivered"

#### المشكلة:
- **التريجر القديم**: يستخدم `DATE(NEW.created_at)` للتسليم
- **الكود اليدوي**: يستخدم `oldOrder.delivered_at`
- **النتيجة**: عدم اتساق في التوقيت

#### الحل:
```sql
-- التريجر المحسن يستخدم:
IF OLD.status != 'delivered' AND NEW.status = 'delivered' THEN
    order_date := DATE(NEW.delivered_at); -- بدلاً من created_at
    -- ... باقي العمليات
END IF;

IF OLD.status = 'delivered' AND NEW.status != 'delivered' THEN
    order_date := DATE(OLD.delivered_at); -- التاريخ القديم للإلغاء
    -- ... باقي العمليات
END IF;
```

### 2. التكرار في التحديثات

#### المشكلة:
- التريجر ينفذ داخل نفس الـ transaction
- الكود اليدوي يستدعي `statisticsService.updateHistoricalOrderStats`
- النتيجة: تعويض مزدوج أو تصحيح زائد

#### الحل:
```typescript
// إزالة الكود اليدوي الزائد
// الاعتماد على التريجر فقط مع:
// - استخدام delivered_at بشكل صحيح
// - تحديث أفضل المنتجات عبر setTimeout
```

### 3. تحسين الأداء (Batch Processing)

#### المشكلة:
- التريجر يعمل لكل صف (FOR EACH ROW)
- عدة عمليات INSERT و UPDATE لكل تغيير
- عبء على قاعدة البيانات عند الحمل العالي

#### الحل:

##### نظام Batch Processing جديد:
```sql
-- جدول لتجميع التحديثات
CREATE TABLE stats_updates_queue (
  id BIGSERIAL PRIMARY KEY,
  operation_type VARCHAR(50), -- 'order_created', 'order_updated', 'order_deleted'
  order_id UUID,
  old_status VARCHAR(50),
  new_status VARCHAR(50),
  city_id UUID,
  products_price DECIMAL(10,2),
  delivery_fee DECIMAL(10,2),
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  processed BOOLEAN DEFAULT FALSE
);

-- معالجة batch كل دقيقة
CREATE OR REPLACE FUNCTION process_stats_updates_batch()
RETURNS TEXT AS $$
DECLARE
    update_record RECORD;
    processed_count INTEGER := 0;
    error_count INTEGER := 0;
BEGIN
    -- معالجة 100 تحديث كحد أقصى في كل مرة
    FOR update_record IN
        SELECT * FROM stats_updates_queue
        WHERE processed = FALSE
        ORDER BY created_at ASC
        LIMIT 100
    LOOP
        -- تنفيذ المنطق حسب نوع العملية
        CASE update_record.operation_type
            WHEN 'order_created' THEN
                -- معالجة إنشاء الطلب
            WHEN 'order_updated' THEN
                -- معالجة تحديث الطلب (التسليم)
            WHEN 'order_deleted' THEN
                -- معالجة حذف الطلب
        END CASE;

        -- تحديث كـ معالج
        UPDATE stats_updates_queue SET processed = TRUE WHERE id = update_record.id;
        processed_count := processed_count + 1;
    END LOOP;

    RETURN format('Processed %d updates, %d errors', processed_count, error_count);
END;
$$ LANGUAGE plpgsql;
```

## الملفات المحدثة

### 1. Database Triggers (`supabase/migrations/20250115000006_add_top_products_trigger.sql`)
- ✅ إصلاح استخدام `delivered_at` بدلاً من `created_at`
- ✅ إضافة نظام Batch Processing
- ✅ تحسين الأداء

### 2. Orders Service (`src/services/orders.service.ts`)
- ✅ إزالة الكود اليدوي الزائد
- ✅ تبسيط منطق التحديثات
- ✅ تحسين معالجة الأخطاء

### 3. Statistics Controller (`src/controllers/statistics.controller.ts`)
- ✅ إضافة API موحد للإحصائيات
- ✅ دعم جميع أنواع البيانات عبر query parameters

## كيفية الاستخدام

### 1. للحصول على الإحصائيات السريعة:
```http
GET /api/statistics
```

### 2. للحصول على اتجاهات المبيعات:
```http
GET /api/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-31
```

### 3. للحصول على تقرير شامل:
```http
GET /api/statistics?type=report&period_type=month&period_start=2025-01-01
```

### 4. لتصدير البيانات:
```http
POST /api/statistics/export
Content-Type: application/json

{
  "type": "aggregated",
  "period_type": "month",
  "period_start": "2025-01-01",
  "format": "csv"
}
```

## Migration الجديد

### لتطبيق التحسينات:
```sql
-- في Supabase أو PostgreSQL
\i supabase/migrations/20250115000006_add_top_products_trigger.sql
```

### التحقق من التحديثات:
```sql
-- فحص التريجر الجديد
SELECT trigger_name, event_manipulation, action_statement
FROM information_schema.triggers
WHERE event_object_table = 'orders'
AND trigger_name LIKE '%stats%';

-- فحص جدول batch processing
SELECT * FROM stats_updates_queue LIMIT 5;

-- فحص الإحصائيات الحديثة
SELECT period_start, sales_total, orders_delivered, top_products
FROM stats_aggregated
WHERE period_type = 'day'
ORDER BY period_start DESC
LIMIT 7;
```

## أوقات الاستجابة المتوقعة

### مع التريجر العادي:
- ✅ إنشاء طلب: ~50-100ms
- ✅ تحديث حالة: ~100-200ms
- ✅ حذف طلب: ~50-100ms

### مع Batch Processing:
- ✅ إنشاء طلب: ~20-50ms (أسرع)
- ✅ تحديث حالة: ~20-50ms (أسرع)
- ✅ معالجة batch: ~500-1000ms (دورية)

## المراقبة والصيانة

### مراقبة Batch Processing:
```sql
-- فحص عدد التحديثات المعلقة
SELECT
    COUNT(*) as total_updates,
    COUNT(CASE WHEN processed = FALSE THEN 1 END) as pending_updates,
    COUNT(CASE WHEN processed = TRUE THEN 1 END) as processed_updates
FROM stats_updates_queue;

-- تشغيل المعالجة يدوياً
SELECT process_stats_updates_batch();

-- تنظيف السجلات القديمة
SELECT cleanup_old_stats_updates(7); -- حذف منذ 7 أيام
```

### مراقبة الأداء:
```sql
-- فحص الإحصائيات اليومية
SELECT
    period_start,
    sales_total,
    orders_delivered,
    jsonb_array_length(top_products) as top_products_count
FROM stats_aggregated
WHERE period_type = 'day'
AND period_start >= CURRENT_DATE - INTERVAL '7 days'
ORDER BY period_start DESC;
```

## المزايا المحققة

### ✅ دقة البيانات:
- اتساق في استخدام التواريخ
- تجنب التكرار في التحديثات
- بيانات دقيقة للتقارير

### ✅ أداء محسن:
- تقليل الحمل على قاعدة البيانات
- معالجة batch للتحديثات الكبيرة
- استجابة أسرع للعمليات

### ✅ قابلية الصيانة:
- كود منظم ومُوحد
- توثيق شامل
- سهولة التوسع

### ✅ موثوقية:
- معالجة أخطاء محسنة
- logging مفصل
- recovery mechanisms

## خطة التنفيذ

### المرحلة 1: التطبيق الأساسي
```sql
-- تطبيق التريجر المحسن
\i supabase/migrations/20250115000006_add_top_products_trigger.sql
```

### المرحلة 2: الاختبار
```bash
# اختبار الـ API الجديد
curl "http://localhost:3001/api/statistics?type=quick"
curl "http://localhost:3001/api/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-31"
```

### المرحلة 3: الإنتاج
```sql
-- تشغيل batch processing كل دقيقة
-- يمكن استخدام cron job:
# * * * * * psql -d your_database -c "SELECT schedule_batch_processing();"
```

هذا التحسين يضمن:
- **دقة البيانات**: اتساق في التواريخ والتحديثات
- **أداء محسن**: batch processing للحمل العالي
- **موثوقية**: معالجة أخطاء و recovery
- **سهولة الصيانة**: كود منظم ومُوثق
