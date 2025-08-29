# Unified Statistics API

## نظرة عامة

تم تطوير API موحد للإحصائيات لتقليل عدد الـ routes وتبسيط الاستخدام. بدلاً من 15+ route مختلف، أصبح لدينا 3 routes أساسية فقط:

- `GET /api/statistics` - لجلب البيانات
- `POST /api/statistics/export` - للتصدير
- `POST /api/statistics/update` - للتحديثات

## المزايا

### ✅ تقليل التعقيد
- **قبل**: 15+ routes منفصلة
- **بعد**: 3 routes موحدة فقط

### ✅ سهولة الاستخدام
- استخدام query parameters بدلاً من URL paths
- validation موحد باستخدام Zod
- responses موحدة

### ✅ قابلية التوسع
- إضافة أنواع جديدة بسهولة
- معالجة أخطاء موحدة
- documentation شامل

## API Endpoints

### 1. GET /api/statistics

#### الاستخدام الأساسي
```http
GET /api/statistics
Authorization: Bearer <token>
```

**الرد:**
```json
{
  "success": true,
  "data": {
    "sales_monthly_amount": 15000.00,
    "sales_today": 2500.50,
    "orders_today": 45,
    "orders_delivered_today": 32
  }
}
```

#### جلب الإحصائيات المجمعة
```http
GET /api/statistics?type=aggregated&period_type=day&period_start=2025-01-01&limit=10
```

**الرد:**
```json
{
  "success": true,
  "data": [
    {
      "period_type": "day",
      "period_start": "2025-01-01",
      "sales_total": 2500.50,
      "new_orders": 45,
      "orders_delivered": 32,
      "top_products": [...]
    }
  ],
  "pagination": {
    "limit": 10,
    "offset": 0,
    "total": 1
  }
}
```

#### جلب الاتجاهات
```http
GET /api/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-07
```

**الرد:**
```json
{
  "success": true,
  "data": [
    {
      "period_start": "2025-01-01",
      "sales_total": 2500.50,
      "orders_total": 45
    },
    {
      "period_start": "2025-01-02",
      "sales_total": 3200.75,
      "orders_total": 52
    }
  ]
}
```

#### جلب تقرير شامل
```http
GET /api/statistics?type=report&period_type=month&period_start=2025-01-01
```

#### جلب أفضل المنتجات
```http
GET /api/statistics?type=top-products&period_type=day&period_start=2025-01-01
```

**الرد:**
```json
{
  "success": true,
  "data": [
    {
      "product_id": "uuid-1",
      "product_name": "منتج 1",
      "orders_count": 25,
      "total_sales": 1250.00
    },
    {
      "product_id": "uuid-2",
      "product_name": "منتج 2",
      "orders_count": 18,
      "total_sales": 900.00
    }
  ]
}
```

#### مقارنة بين فترتين
```http
GET /api/statistics?type=comparison&period_type=month&period_start=2025-01-01&compare_with=2024-12-01
```

#### جلب أفضل الأداء
```http
GET /api/statistics?type=top-performers&period_type=month&period_start=2025-01-01&dim_type=city&limit=5
```

#### فحص حالة النظام
```http
GET /api/statistics?type=health
```

### 2. POST /api/statistics/export

#### تصدير البيانات
```http
POST /api/statistics/export
Authorization: Bearer <token>
Content-Type: application/json

{
  "type": "aggregated",
  "period_type": "month",
  "period_start": "2025-01-01",
  "format": "json"
}
```

**الرد:** ملف يتم تحميله تلقائياً

#### تصدير الاتجاهات
```http
POST /api/statistics/export
Content-Type: application/json

{
  "type": "trends",
  "period_type": "day",
  "period_start": "2025-01-01",
  "period_end": "2025-01-31",
  "format": "csv",
  "filters": {
    "dim_type": "city",
    "dim_id": "city-uuid"
  }
}
```

### 3. POST /api/statistics/update

#### تحديث إحصائيات طلبية تاريخية
```http
POST /api/statistics/update
Authorization: Bearer <token>
Content-Type: application/json

{
  "type": "historical-order",
  "data": {
    "date": "2025-01-01",
    "city_id": "city-uuid",
    "sales_amount": -500.00,
    "orders_delta": 0,
    "orders_delivered_delta": -1,
    "admin_id": "admin-uuid"
  }
}
```

#### تحديث أفضل المنتجات
```http
POST /api/statistics/update
Authorization: Bearer <token>
Content-Type: application/json

{
  "type": "top-products",
  "data": {
    "period_type": "day",
    "period_start": "2025-01-01"
  }
}
```

## Query Parameters المفصلة

### المعلمات الأساسية

| المعامل | النوع | مطلوب | الوصف |
|---------|------|--------|-------|
| `type` | string | اختياري | نوع البيانات المطلوبة (افتراضي: 'quick') |
| `period_type` | string | حسب النوع | نوع الفترة: 'day', 'week', 'month', 'quarter', 'year' |
| `period_start` | string | حسب النوع | تاريخ بداية الفترة (YYYY-MM-DD) |
| `period_end` | string | اختياري | تاريخ نهاية الفترة (YYYY-MM-DD) |
| `dim_type` | string | اختياري | نوع البُعد: 'city', 'category', 'admin' |
| `dim_id` | string | اختياري | معرف البُعد |
| `compare_with` | string | للمقارنات | تاريخ المقارنة (YYYY-MM-DD) |
| `limit` | number | اختياري | عدد النتائج (افتراضي: 10) |
| `offset` | number | اختياري | بداية النتائج (افتراضي: 0) |

### أنواع البيانات المتاحة

| النوع | الوصف | المعلمات المطلوبة |
|-------|--------|-------------------|
| `quick` | إحصائيات سريعة | لا شيء |
| `aggregated` | إحصائيات مجمعة | period_type |
| `dimensional` | إحصائيات حسب البُعد | period_type, dim_type |
| `trends` | اتجاهات المبيعات | period_type, period_start, period_end |
| `report` | تقرير شامل | period_type, period_start |
| `comparison` | مقارنة فترتين | period_type, period_start, compare_with |
| `top-performers` | أفضل الأداء | period_type, period_start, dim_type |
| `top-products` | أفضل المنتجات | period_type, period_start (اختياري) |
| `health` | حالة النظام | لا شيء |
| `current-report` | تقرير الفترة الحالية | period_type |

## أمثلة استخدام في الكود

### JavaScript/React

```javascript
// جلب الإحصائيات السريعة
const quickStats = await api.get('/statistics');

// جلب اتجاهات الأسبوع الماضي
const trends = await api.get('/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-07');

// جلب تقرير الشهر الحالي
const report = await api.get('/statistics?type=report&period_type=month&period_start=2025-01-01');

// جلب أفضل المنتجات لليوم
const topProducts = await api.get('/statistics?type=top-products');

// تصدير البيانات
await api.post('/statistics/export', {
  type: 'aggregated',
  period_type: 'month',
  period_start: '2025-01-01',
  format: 'csv'
});
```

### cURL

```bash
# جلب الإحصائيات السريعة
curl -X GET "http://localhost:3001/api/statistics" \
  -H "Authorization: Bearer YOUR_TOKEN"

# جلب اتجاهات الأسبوع
curl -X GET "http://localhost:3001/api/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-07" \
  -H "Authorization: Bearer YOUR_TOKEN"

# تصدير البيانات
curl -X POST "http://localhost:3001/api/statistics/export" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "aggregated",
    "period_type": "month",
    "period_start": "2025-01-01",
    "format": "csv"
  }'
```

## معالجة الأخطاء

جميع الـ responses تتبع نفس التنسيق:

```json
{
  "success": false,
  "message": "Invalid query parameters",
  "errors": [
    {
      "code": "invalid_type",
      "expected": "enum",
      "received": "string",
      "path": ["type"],
      "message": "Invalid enum value. Expected 'quick' | 'aggregated' | ...'"
    }
  ]
}
```

## الأداء

### تحسينات الأداء:
- **Caching**: استخدام Redis للنتائج المتكررة
- **Pagination**: دعم limit/offset للنتائج الكبيرة
- **Filtering**: معالجة الفلاتر في قاعدة البيانات
- **Compression**: ضغط الردود الكبيرة

### أوقات الاستجابة المتوقعة:
- **Quick Stats**: < 100ms
- **Aggregated**: < 200ms
- **Trends**: < 500ms
- **Reports**: < 1s
- **Export**: < 2s (حسب حجم البيانات)

## Migration من الـ API القديم

### قبل (15+ routes):
```javascript
// كان يتطلب routes مختلفة
const weeklyTrends = await api.get('/statistics/weeklyTrends');
const aggregated = await api.get('/statistics/aggregated?period_type=day');
const report = await api.get('/statistics/report/month/2025-01-01');
```

### بعد (3 routes موحدة):
```javascript
// نفس النتائج بـ route واحد
const weeklyTrends = await api.get('/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-07');
const aggregated = await api.get('/statistics?type=aggregated&period_type=day');
const report = await api.get('/statistics?type=report&period_type=month&period_start=2025-01-01');
```

## الأمان

- **Authentication**: مطلوب لجميع الـ requests
- **Authorization**: تحقق من الصلاحيات حسب النوع
- **Validation**: Zod validation لجميع المدخلات
- **Rate Limiting**: تحديد لعدد الطلبات
- **Input Sanitization**: تنظيف المدخلات

## التطوير المستقبلي

### ممكن إضافة:
- **Real-time**: WebSocket للتحديثات المباشرة
- **Advanced Filtering**: فلاتر أكثر تعقيداً
- **Custom Reports**: تقارير مخصصة
- **Analytics**: تحليلات متقدمة
- **Machine Learning**: تنبؤات ذكية

### API versioning:
```http
GET /api/v1/statistics
GET /api/v2/statistics  # للتحديثات المستقبلية
```

هذا الـ API الموحد يوفر:
- ✅ **تبسيط**: 3 routes بدلاً من 15+
- ✅ **مرونة**: دعم جميع أنواع البيانات
- ✅ **أداء**: caching و pagination
- ✅ **أمان**: validation و authorization
- ✅ **سهولة**: documentation شامل
