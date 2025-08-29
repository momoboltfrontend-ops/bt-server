# API Endpoints Reference

## نظرة عامة

تم توحيد جميع endpoints الإحصائيات في API موحد يستخدم query parameters للفلاتر بدلاً من paths متعددة.

## Base URL
```
http://localhost:3001/api/statistics
```

## Authentication
جميع الـ requests تحتاج إلى Bearer token:
```http
Authorization: Bearer <your_token>
```

---

## 1. GET /api/statistics

### الوصف
جلب البيانات الإحصائية مع فلاتر متعددة

### Query Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `type` | enum | No | `quick` | نوع البيانات |
| `period_type` | enum | No | - | نوع الفترة |
| `period_start` | date | No | - | تاريخ البداية |
| `period_end` | date | No | - | تاريخ النهاية |
| `dim_type` | enum | No | - | نوع البُعد |
| `dim_id` | uuid | No | - | معرف البُعد |
| `compare_with` | date | No | - | تاريخ المقارنة |
| `limit` | number | No | `10` | عدد النتائج |
| `offset` | number | No | `0` | بداية النتائج |

### Types المتاحة

#### 1.1 Quick Statistics
```http
GET /api/statistics?type=quick
```

**Response:**
```json
{
  "success": true,
  "data": {
    "sales_monthly_amount": 45250.75,
    "sales_today": 1250.50,
    "orders_today": 8,
    "orders_delivered_today": 6,
    "products_total": 156,
    "categories_total": 12,
    "cities_total": 8,
    "admins_total": 5
  }
}
```

#### 1.2 Aggregated Statistics
```http
GET /api/statistics?type=aggregated&period_type=day&period_start=2025-01-01&limit=10
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "period_type": "day",
      "period_start": "2025-01-01",
      "new_orders": 45,
      "orders_delivered": 42,
      "orders_cancelled": 2,
      "orders_returned": 1,
      "sales_total": 2250.75,
      "new_customers": 12,
      "top_products": [
        {
          "product_id": "uuid-1",
          "product_name": "هاتف ذكي",
          "orders_count": 15,
          "total_sales": 750.00
        }
      ]
    }
  ],
  "pagination": {
    "limit": 10,
    "offset": 0,
    "total": 31
  }
}
```

#### 1.3 Dimensional Statistics
```http
GET /api/statistics?type=dimensional&period_type=month&dim_type=city&period_start=2025-01-01
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "period_type": "month",
      "period_start": "2025-01-01",
      "dim_type": "city",
      "dim_id": "riyadh-uuid",
      "orders_total": 150,
      "sales_total": 7500.00
    }
  ]
}
```

#### 1.4 Trends (اتجاهات)
```http
GET /api/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-31
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "period_start": "2025-01-01",
      "sales_total": 2250.75,
      "orders_total": 45
    },
    {
      "period_start": "2025-01-02",
      "sales_total": 3200.50,
      "orders_total": 52
    }
  ]
}
```

#### 1.5 Report (تقرير شامل)
```http
GET /api/statistics?type=report&period_type=month&period_start=2025-01-01
```

**Response:**
```json
{
  "success": true,
  "data": {
    "aggregated": {
      "period_type": "month",
      "period_start": "2025-01-01",
      "sales_total": 45250.75,
      "new_orders": 450,
      "orders_delivered": 420,
      "orders_cancelled": 15,
      "orders_returned": 10,
      "new_customers": 125,
      "top_products": [...]
    },
    "comparison": {
      "current": {...},
      "previous": {...},
      "growth": {
        "sales_total": 17.7,
        "new_orders": 18.4,
        "orders_delivered": 20.0
      }
    },
    "top_cities": [...],
    "top_categories": [...],
    "admin_performance": [...],
    "trends": [...],
    "has_data": true,
    "period_info": {
      "requested_period": "2025-01-01",
      "is_future": false,
      "is_current": true
    }
  }
}
```

#### 1.6 Comparison (مقارنة)
```http
GET /api/statistics?type=comparison&period_type=month&period_start=2025-01-01&compare_with=2024-12-01
```

**Response:**
```json
{
  "success": true,
  "data": {
    "current": {
      "period_type": "month",
      "period_start": "2025-01-01",
      "sales_total": 45250.75,
      "new_orders": 450,
      "orders_delivered": 420
    },
    "previous": {
      "period_type": "month",
      "period_start": "2024-12-01",
      "sales_total": 38500.50,
      "new_orders": 380,
      "orders_delivered": 350
    },
    "growth": {
      "sales_total": 17.7,
      "new_orders": 18.4,
      "orders_delivered": 20.0
    }
  }
}
```

#### 1.7 Top Performers (أفضل الأداء)
```http
GET /api/statistics?type=top-performers&period_type=month&period_start=2025-01-01&dim_type=city&limit=5
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "period_type": "month",
      "period_start": "2025-01-01",
      "dim_type": "city",
      "dim_id": "riyadh-uuid",
      "orders_total": 150,
      "sales_total": 7500.00
    },
    {
      "id": 2,
      "period_type": "month",
      "period_start": "2025-01-01",
      "dim_type": "city",
      "dim_id": "jeddah-uuid",
      "orders_total": 120,
      "sales_total": 6200.00
    }
  ]
}
```

#### 1.8 Top Products (أفضل المنتجات)
```http
GET /api/statistics?type=top-products&period_type=day&period_start=2025-01-27
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "product_id": "product-uuid-1",
      "product_name": "هاتف ذكي Samsung",
      "orders_count": 15,
      "total_sales": 7500.00
    },
    {
      "product_id": "product-uuid-2",
      "product_name": "لابتوب Dell",
      "orders_count": 8,
      "total_sales": 4800.00
    }
  ]
}
```

#### 1.9 Health Check
```http
GET /api/statistics?type=health
```

**Response:**
```json
{
  "success": true,
  "data": {
    "system_status": "healthy",
    "current_time": "2025-01-27T10:30:00.000Z",
    "current_date": "2025-01-27",
    "current_month": "2025-01-01",
    "available_periods": ["day", "week", "month", "quarter", "year"],
    "sample_endpoints": {
      "current_month": "/api/statistics/report/month/2025-01-01",
      "today": "/api/statistics/report/day/2025-01-27",
      "current_report": "/api/statistics/current-report/month"
    },
    "basic_stats": {
      "sales_monthly_amount": 45250.75,
      "orders_today": 8
    },
    "database_connection": "ok"
  }
}
```

#### 1.10 Current Report (التقرير الحالي)
```http
GET /api/statistics?type=current-report&period_type=month
```

---

## 2. POST /api/statistics/export

### الوصف
تصدير البيانات الإحصائية

### Body Parameters

```json
{
  "type": "aggregated" | "trends" | "report",
  "period_type": "day" | "week" | "month" | "quarter" | "year",
  "period_start": "2025-01-01",
  "format": "json" | "csv",
  "filters": {
    "dim_type": "city" | "category" | "admin",
    "dim_id": "uuid",
    "period_end": "2025-01-31"
  }
}
```

### أمثلة

#### تصدير الإحصائيات المجمعة كـ CSV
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

**Response:** ملف CSV يتم تحميله تلقائياً

#### تصدير الاتجاهات كـ JSON
```http
POST /api/statistics/export
Content-Type: application/json

{
  "type": "trends",
  "period_type": "day",
  "period_start": "2025-01-01",
  "period_end": "2025-01-31",
  "format": "json",
  "filters": {
    "dim_type": "city",
    "dim_id": "riyadh-uuid"
  }
}
```

---

## 3. POST /api/statistics/update

### الوصف
تحديث البيانات الإحصائية (للاستخدام الداخلي)

### Body Parameters

```json
{
  "type": "historical-order" | "top-products",
  "data": {
    // For historical-order
    "date": "2025-01-01",
    "city_id": "city-uuid",
    "sales_amount": -250.00,
    "orders_delta": 0,
    "orders_delivered_delta": -1,
    "admin_id": "admin-uuid",

    // For top-products
    "period_type": "day" | "week" | "month",
    "period_start": "2025-01-01"
  }
}
```

### أمثلة

#### تحديث إحصائيات طلبية تاريخية
```http
POST /api/statistics/update
Content-Type: application/json

{
  "type": "historical-order",
  "data": {
    "date": "2025-01-27",
    "city_id": "riyadh-uuid",
    "sales_amount": -250.00,
    "orders_delta": 0,
    "orders_delivered_delta": -1,
    "admin_id": "admin-uuid"
  }
}
```

**Response:**
```json
{
  "success": true,
  "message": "Historical order statistics updated successfully"
}
```

#### تحديث أفضل المنتجات
```http
POST /api/statistics/update
Content-Type: application/json

{
  "type": "top-products",
  "data": {
    "period_type": "day",
    "period_start": "2025-01-27"
  }
}
```

**Response:**
```json
{
  "success": true,
  "message": "Updated top products for day 2025-01-27"
}
```

---

## أنواع البيانات والحقول

### Enums

#### Period Types
```typescript
type PeriodType = 'day' | 'week' | 'month' | 'quarter' | 'year';
```

#### Dimension Types
```typescript
type DimType = 'city' | 'category' | 'admin';
```

#### Statistics Types
```typescript
type StatisticsType =
  | 'quick'
  | 'aggregated'
  | 'dimensional'
  | 'trends'
  | 'report'
  | 'comparison'
  | 'top-performers'
  | 'top-products'
  | 'health'
  | 'current-report';
```

#### Export Types
```typescript
type ExportType = 'aggregated' | 'trends' | 'report';
```

#### Formats
```typescript
type ExportFormat = 'json' | 'csv';
```

### Response Format

جميع الـ responses تتبع نفس التنسيق:

#### Success Response
```json
{
  "success": true,
  "data": {...},
  "pagination": {...} // optional
}
```

#### Error Response
```json
{
  "success": false,
  "message": "Error description",
  "errors": [...] // optional, for validation errors
}
```

---

## أمثلة باستخدام cURL

### جلب الإحصائيات السريعة
```bash
curl -X GET "http://localhost:3001/api/statistics" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### جلب اتجاهات الشهر
```bash
curl -X GET "http://localhost:3001/api/statistics?type=trends&period_type=month&period_start=2025-01-01&period_end=2025-12-31" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### جلب أفضل المدن
```bash
curl -X GET "http://localhost:3001/api/statistics?type=top-performers&period_type=month&period_start=2025-01-01&dim_type=city&limit=5" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### تصدير البيانات
```bash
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

---

## أمثلة باستخدام JavaScript/React

```javascript
// جلب الإحصائيات السريعة
const quickStats = await api.get('/statistics');

// جلب اتجاهات الأسبوع الماضي
const trends = await api.get('/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-07');

// جلب تقرير الشهر الحالي
const report = await api.get('/statistics?type=report&period_type=month&period_start=2025-01-01');

// جلب أفضل المنتجات
const topProducts = await api.get('/statistics?type=top-products');

// تصدير البيانات
const exportResponse = await api.post('/statistics/export', {
  type: 'aggregated',
  period_type: 'month',
  period_start: '2025-01-01',
  format: 'csv'
});
```

---

## معالجة الأخطاء

### Validation Errors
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

### Business Logic Errors
```json
{
  "success": false,
  "message": "period_start and period_end are required for trends"
}
```

### System Errors
```json
{
  "success": false,
  "message": "Failed to get statistics"
}
```

---

## حدود وتقييدات

### Rate Limits
- **GET requests**: 100 طلب/دقيقة لكل IP
- **POST requests**: 20 طلب/دقيقة لكل IP

### حجم البيانات
- **Maximum period range**: 365 يوم للـ trends
- **Maximum results**: 1000 سجل للـ aggregated
- **Default limit**: 10 سجل لكل طلب

### أنواع الملفات المسموحة
- **Export formats**: JSON, CSV
- **File size limit**: 10MB للملفات المصدرة

---

## التحديثات والتغييرات

### Version History
- **v1.0**: API موحد مع 10 أنواع من الإحصائيات
- **v1.1**: إضافة دعم التصدير والتحديثات
- **v1.2**: تحسينات الأداء و Batch Processing

### Planned Features
- **Real-time updates**: WebSocket support
- **Advanced filtering**: Custom date ranges
- **Machine learning**: Predictive analytics
- **Custom reports**: User-defined reports

هذا المرجع يغطي جميع endpoints المتاحة في نظام الإحصائيات الموحد.
