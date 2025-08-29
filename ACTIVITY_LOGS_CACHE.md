# Activity Logs Cache System

## نظرة عامة

تم إنشاء نظام cache متكامل لسجل النشاطات لتحسين الأداء وتقليل الحمل على قاعدة البيانات. النظام يدعم التخزين المؤقت الذكي مع إمكانية التحديث التلقائي عند إضافة سجلات جديدة.

## الميزات الرئيسية

### 1. التخزين المؤقت الذكي
- تخزين مؤقت لجميع سجلات النشاطات
- تخزين مؤقت حسب الإدارة (admin)
- تخزين مؤقت حسب الجدول (table)
- تخزين مؤقت حسب نوع الحدث (event type)
- تخزين مؤقت للسجلات الحديثة (آخر 24 ساعة)

### 2. إدارة Cache
- تحديث تلقائي عند إضافة سجلات جديدة
- إمكانية مسح cache يدوياً
- إحصائيات cache
- تسخين cache (warm up)

### 3. TTL (Time To Live)
- مدة صلاحية cache: 7 أيام
- تجديد تلقائي للـ TTL

## API Endpoints

### 1. الحصول على سجلات النشاطات
```http
GET /activity-logs
```

**Query Parameters:**
- `admin_id`: معرف الإدارة
- `table_name`: اسم الجدول
- `event_type`: نوع الحدث
- `limit`: عدد النتائج (افتراضي: 50)
- `offset`: عدد السجلات للتخطي (افتراضي: 0)

### 2. الحصول على السجلات الحديثة
```http
GET /activity-logs/recent?limit=20
```

### 3. الحصول على سجلات إدارة محددة
```http
GET /activity-logs/admin/{admin_id}/recent?limit=10
```

### 4. الحصول على إحصائيات سجلات النشاطات
```http
GET /activity-logs/stats
```

### 5. إدارة Cache

#### الحصول على إحصائيات Cache
```http
GET /activity-logs/cache/stats
```

#### مسح Cache
```http
DELETE /activity-logs/cache
```

#### تسخين Cache
```http
POST /activity-logs/cache/warm-up
```

## استخدام Cache في الكود

### 1. إنشاء سجل نشاط جديد
```typescript
// سيتم تحديث cache تلقائياً
await activityLogsService.log({
  admin_id: 'admin-123',
  event_type: 'create',
  table_name: 'products',
  record_id: 'product-456',
  new_values: { name: 'New Product' },
  ip_address: '192.168.1.1',
  user_agent: 'Mozilla/5.0...'
});
```

### 2. الحصول على سجلات النشاطات
```typescript
// سيحاول الحصول من cache أولاً
const result = await activityLogsService.getActivityLogs({
  admin_id: 'admin-123',
  limit: 50,
  offset: 0
});
```

### 3. الحصول على السجلات الحديثة
```typescript
const recentLogs = await activityLogsService.getRecentActivityLogs(20);
```

### 4. الحصول على سجلات إدارة محددة
```typescript
const adminLogs = await activityLogsService.getAdminRecentActivityLogs('admin-123', 10);
```

### 5. إدارة Cache
```typescript
// مسح cache
activityLogsService.clearCache();

// الحصول على إحصائيات cache
const cacheStats = activityLogsService.getCacheStats();

// تسخين cache
await activityLogsService.warmUpCache();
```

## Cache Keys

النظام يستخدم المفاتيح التالية للتخزين المؤقت:

- `activity_logs:all` - جميع السجلات
- `activity_logs:id:{id}` - سجل محدد
- `activity_logs:admin:{admin_id}` - سجلات إدارة محددة
- `activity_logs:table:{table_name}` - سجلات جدول محدد
- `activity_logs:event:{event_type}` - سجلات نوع حدث محدد
- `activity_logs:count` - عدد السجلات
- `activity_logs:recent` - السجلات الحديثة
- `activity_logs:admin_recent:{admin_id}` - سجلات حديثة لإدارة محددة
- `activity_logs:stats` - إحصائيات

## Tags

النظام يستخدم tags لإدارة Cache:

- `activity_logs` - جميع سجلات النشاطات
- `log:{id}` - سجل محدد
- `admin:{admin_id}` - سجلات إدارة محددة
- `table:{table_name}` - سجلات جدول محدد
- `event:{event_type}` - سجلات نوع حدث محدد
- `recent` - السجلات الحديثة
- `stats` - الإحصائيات

## التحديث التلقائي

عند إضافة سجل نشاط جديد، يتم تحديث Cache تلقائياً:

1. إضافة السجل الجديد إلى cache
2. مسح cache المتعلق بالإدارة
3. مسح cache المتعلق بالجدول (إن وجد)
4. مسح cache المتعلق بنوع الحدث
5. مسح cache السجلات الحديثة
6. تحديث عداد السجلات

## الأداء

### قبل Cache
- استعلام قاعدة البيانات لكل طلب
- وقت استجابة بطيء
- حمل عالي على قاعدة البيانات

### بعد Cache
- استجابة سريعة للبيانات المخزنة مؤقتاً
- تقليل الحمل على قاعدة البيانات
- تحسين الأداء العام

## المراقبة

يمكن مراقبة أداء Cache من خلال:

1. إحصائيات Cache
2. معدل النجاح (Hit Rate)
3. عدد المفاتيح المخزنة
4. وقت الاستجابة

## أفضل الممارسات

1. **استخدام Cache بحكمة**: لا تخزن بيانات تتغير بشكل متكرر
2. **مراقبة الأداء**: راقب إحصائيات Cache بانتظام
3. **مسح Cache عند الحاجة**: امسح Cache عند تحديث البيانات المهمة
4. **تسخين Cache**: استخدم warm-up لتحسين الأداء الأولي
5. **إدارة TTL**: اضبط مدة صلاحية Cache حسب احتياجاتك
