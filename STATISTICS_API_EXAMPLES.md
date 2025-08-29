# Statistics API Examples

## جدول المحتويات
1. [الإحصائيات السريعة](#الإحصائيات-السريعة)
2. [الإحصائيات المجمعة](#الإحصائيات-المجمعة)
3. [الاتجاهات والتحليلات](#الاتجاهات-والتحليلات)
4. [التقارير الشاملة](#التقارير-الشاملة)
5. [المقارنات](#المقارنات)
6. [أفضل الأداء](#أفضل-الأداء)
7. [أفضل المنتجات](#أفضل-المنتجات)
8. [التصدير](#التصدير)
9. [التحديثات](#التحديثات)
10. [أمثلة متقدمة](#أمثلة-متقدمة)

## الإحصائيات السريعة

### جلب جميع الإحصائيات السريعة
```http
GET /api/statistics
Authorization: Bearer <token>
```

**الرد:**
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

### جلب إحصائيات صحة النظام
```http
GET /api/statistics?type=health
```

**الرد:**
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

## الإحصائيات المجمعة

### إحصائيات يومية لفترة محددة
```http
GET /api/statistics?type=aggregated&period_type=day&period_start=2025-01-01&period_end=2025-01-07
```

**الرد:**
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
      ],
      "created_at": "2025-01-01T00:00:00.000Z",
      "updated_at": "2025-01-01T23:59:59.000Z"
    }
  ],
  "pagination": {
    "limit": 10,
    "offset": 0,
    "total": 7
  }
}
```

### إحصائيات شهرية مع pagination
```http
GET /api/statistics?type=aggregated&period_type=month&limit=3&offset=0
```

### إحصائيات حسب المدينة
```http
GET /api/statistics?type=dimensional&period_type=month&dim_type=city&period_start=2025-01-01
```

**الرد:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "period_type": "month",
      "period_start": "2025-01-01",
      "dim_type": "city",
      "dim_id": "city-uuid-1",
      "orders_total": 150,
      "sales_total": 7500.00,
      "created_at": "2025-01-01T00:00:00.000Z",
      "updated_at": "2025-01-01T23:59:59.000Z"
    }
  ]
}
```

## الاتجاهات والتحليلات

### اتجاهات المبيعات اليومية
```http
GET /api/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-31
```

**الرد:**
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
    },
    {
      "period_start": "2025-01-03",
      "sales_total": 1850.25,
      "orders_total": 38
    }
  ]
}
```

### اتجاهات شهرية للسنة
```http
GET /api/statistics?type=trends&period_type=month&period_start=2025-01-01&period_end=2025-12-31
```

### اتجاهات حسب مدينة محددة
```http
GET /api/statistics?type=trends&period_type=week&period_start=2025-01-01&period_end=2025-01-31&dim_type=city&dim_id=city-uuid
```

## التقارير الشاملة

### تقرير يومي شامل
```http
GET /api/statistics?type=report&period_type=day&period_start=2025-01-27
```

**الرد:**
```json
{
  "success": true,
  "data": {
    "aggregated": {
      "period_type": "day",
      "period_start": "2025-01-27",
      "sales_total": 1250.50,
      "new_orders": 8,
      "orders_delivered": 6,
      "orders_cancelled": 1,
      "orders_returned": 0,
      "new_customers": 3,
      "top_products": [...]
    },
    "comparison": {
      "current": {...},
      "previous": {...},
      "growth": {
        "sales_total": 15.5,
        "new_orders": 12.0,
        "orders_delivered": 20.0
      }
    },
    "top_cities": [
      {
        "dim_id": "city-uuid-1",
        "orders_total": 25,
        "sales_total": 1250.00
      }
    ],
    "top_categories": [...],
    "admin_performance": [...],
    "trends": [...],
    "has_data": true,
    "period_info": {
      "requested_period": "2025-01-27",
      "is_future": false,
      "is_current": true
    }
  }
}
```

### تقرير شهري
```http
GET /api/statistics?type=report&period_type=month&period_start=2025-01-01
```

### تقرير الفترة الحالية
```http
GET /api/statistics?type=current-report&period_type=month
```

## المقارنات

### مقارنة شهر مع الشهر السابق
```http
GET /api/statistics?type=comparison&period_type=month&period_start=2025-01-01&compare_with=2024-12-01
```

**الرد:**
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

### مقارنة أسبوعية
```http
GET /api/statistics?type=comparison&period_type=week&period_start=2025-01-20&compare_with=2025-01-13
```

## أفضل الأداء

### أفضل المدن للشهر الحالي
```http
GET /api/statistics?type=top-performers&period_type=month&period_start=2025-01-01&dim_type=city&limit=5
```

**الرد:**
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

### أفضل الفئات للأسبوع
```http
GET /api/statistics?type=top-performers&period_type=week&period_start=2025-01-20&dim_type=category&limit=10
```

### أداء الإداريين لليوم
```http
GET /api/statistics?type=top-performers&period_type=day&period_start=2025-01-27&dim_type=admin&limit=5
```

## أفضل المنتجات

### أفضل المنتجات لليوم الحالي
```http
GET /api/statistics?type=top-products
```

**الرد:**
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
    },
    {
      "product_id": "product-uuid-3",
      "product_name": "سماعات Sony",
      "orders_count": 12,
      "total_sales": 2400.00
    }
  ]
}
```

### أفضل المنتجات لفترة محددة
```http
GET /api/statistics?type=top-products&period_type=week&period_start=2025-01-20
```

## التصدير

### تصدير الإحصائيات المجمعة كـ JSON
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

**Response:** ملف JSON يتم تحميله تلقائياً

### تصدير الاتجاهات كـ CSV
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
    "dim_id": "riyadh-uuid"
  }
}
```

**Response:** ملف CSV يتم تحميله تلقائياً

### تصدير تقرير شامل
```http
POST /api/statistics/export
Content-Type: application/json

{
  "type": "report",
  "period_type": "month",
  "period_start": "2025-01-01",
  "format": "json"
}
```

## التحديثات

### تحديث إحصائيات طلبية تاريخية
```http
POST /api/statistics/update
Authorization: Bearer <token>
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

**الرد:**
```json
{
  "success": true,
  "message": "Historical order statistics updated successfully"
}
```

### تحديث أفضل المنتجات
```http
POST /api/statistics/update
Authorization: Bearer <token>
Content-Type: application/json

{
  "type": "top-products",
  "data": {
    "period_type": "day",
    "period_start": "2025-01-27"
  }
}
```

**الرد:**
```json
{
  "success": true,
  "message": "Updated top products for day 2025-01-27"
}
```

## أمثلة متقدمة

### Dashboard Data (دمج متعدد)
```javascript
// جلب جميع البيانات المطلوبة للـ dashboard
const dashboardData = await Promise.all([
  api.get('/statistics'), // الإحصائيات السريعة
  api.get('/statistics?type=top-products'), // أفضل المنتجات
  api.get('/statistics?type=top-performers&period_type=month&period_start=2025-01-01&dim_type=city&limit=3'), // أفضل المدن
  api.get('/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-07') // اتجاهات الأسبوع
]);
```

### تقرير شهري شامل مع مقارنة
```javascript
// جلب التقرير الشهري مع المقارنة
const [report, comparison] = await Promise.all([
  api.get('/statistics?type=report&period_type=month&period_start=2025-01-01'),
  api.get('/statistics?type=comparison&period_type=month&period_start=2025-01-01&compare_with=2024-12-01')
]);
```

### تحليل أداء المنتج
```javascript
// تحليل أداء منتج محدد
const productTrends = await api.get('/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-31&dim_type=category&dim_id=category-uuid');

// أفضل المنتجات في فئة محددة
const topProductsInCategory = await api.get('/statistics?type=top-products&period_type=month&period_start=2025-01-01&dim_type=category&dim_id=category-uuid');
```

### تصدير تقارير دورية
```javascript
// تصدير تقرير شهري تلقائياً
const exportMonthlyReport = async (year, month) => {
  const periodStart = `${year}-${month.toString().padStart(2, '0')}-01`;

  await api.post('/statistics/export', {
    type: 'report',
    period_type: 'month',
    period_start: periodStart,
    format: 'csv'
  });
};

// استخدام
await exportMonthlyReport(2025, 1); // تصدير تقرير يناير 2025
```

### مراقبة الأداء اليومي
```javascript
// مراقبة الأداء اليومي مع مقارنة بالأمس
const today = new Date();
const yesterday = new Date(today);
yesterday.setDate(yesterday.getDate() - 1);

const [todayStats, comparison] = await Promise.all([
  api.get('/statistics?type=report&period_type=day&period_start=today.toISOString().split('T')[0]'),
  api.get('/statistics?type=comparison&period_type=day&period_start=today.toISOString().split('T')[0]&compare_with=yesterday.toISOString().split('T')[0]')
]);
```

### إدارة البيانات التاريخية
```javascript
// تصحيح بيانات تاريخية
const correctHistoricalData = async (date, corrections) => {
  for (const correction of corrections) {
    await api.post('/statistics/update', {
      type: 'historical-order',
      data: {
        date: date,
        city_id: correction.city_id,
        sales_amount: correction.sales_amount,
        orders_delta: correction.orders_delta,
        orders_delivered_delta: correction.orders_delivered_delta,
        admin_id: correction.admin_id
      }
    });
  }
};

// إعادة حساب أفضل المنتجات لفترة تاريخية
await api.post('/statistics/update', {
  type: 'top-products',
  data: {
    period_type: 'month',
    period_start: '2025-01-01'
  }
});
```

هذه الأمثلة تغطي جميع استخدامات الـ API الموحد وتظهر كيفية استخدامه في سيناريوهات مختلفة.
