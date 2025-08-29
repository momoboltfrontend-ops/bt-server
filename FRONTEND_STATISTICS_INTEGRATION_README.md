# دليل تكامل Frontend مع Statistics APIs

## نظرة عامة

تم إنشاء نظام APIs متكامل وfrontend service لتسهيل استخدام إحصائيات المتجر في الواجهة الأمامية.

## 🏗️ **البنية المعمارية**

### **Backend APIs:**

```
┌─────────────────────────────────────────────────────────────┐
│                    Statistics Routes                        │
├─────────────────────────────────────────────────────────────┤
│  GET /api/statistics/dashboard     - بيانات Dashboard       │
│  GET /api/statistics/trends        - اتجاهات المبيعات      │
│  GET /api/statistics/current-report/:period - تقرير حالي   │
│  GET /api/statistics/top-products  - أفضل المنتجات         │
│  GET /api/statistics/products-stats - إحصائيات المنتجات    │
│  GET /api/statistics/export        - تصدير البيانات        │
│  GET /api/statistics/              - API موحد              │
└─────────────────────────────────────────────────────────────┘
```

### **Frontend Service:**

```
┌─────────────────────────────────────────────────────────────┐
│              Frontend Statistics Service                    │
├─────────────────────────────────────────────────────────────┤
│  statisticsService.getDashboardData()                       │
│  statisticsService.getSalesTrends()                         │
│  statisticsService.getCurrentReport()                       │
│  statisticsService.getTopProducts()                         │
│  statisticsService.getProductsStats()                       │
│  statisticsService.exportStatistics()                       │
└─────────────────────────────────────────────────────────────┘
```

## 📁 **الملفات المُنشأة**

### **Backend:**
- `src/routes/statistics.routes.ts` - routes المحدثة
- `src/controllers/statistics.controller.ts` - controller محدث
- `src/services/statistics.service.ts` - service محدث

### **Frontend:**
- `frontend-statistics-service.ts` - service للـ frontend

## 🔧 **كيفية الاستخدام في Frontend**

### **1. استيراد الـ Service:**

```typescript
// في أي component
import { statisticsService, DashboardData, SalesTrend, TopProduct } from '@/services/frontend-statistics-service';
```

### **2. استخدام في Component:**

```typescript
'use client';

import { useState, useEffect } from 'react';
import { statisticsService, DashboardData, SalesTrend } from '@/services/frontend-statistics-service';

export default function DashboardComponent() {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [salesTrends, setSalesTrends] = useState<SalesTrend[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);

      // جلب بيانات Dashboard
      const data = await statisticsService.getDashboardData();
      setDashboardData(data);

      // جلب اتجاهات المبيعات للشهر الحالي
      const trends = await statisticsService.getSalesTrends('month');
      setSalesTrends(trends);

    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      <h1>Dashboard</h1>
      <p>Sales Today: {dashboardData?.sales_today}</p>
      <p>Orders Today: {dashboardData?.orders_today}</p>
      {/* ... باقي البيانات */}
    </div>
  );
}
```

## 🎯 **الدوال المتاحة**

### **1. `getDashboardData()` - بيانات Dashboard**

```typescript
const dashboardData = await statisticsService.getDashboardData();

// النتيجة:
{
  "sales_today": 2500.50,
  "orders_today": 45,
  "orders_delivered_today": 38,
  "sales_monthly_amount": 75000.00,
  "orders_total": 1250,
  "products_total": 150,
  "products_active": 120,
  "products_out_of_stock": 5,
  "cities_today": [
    {
      "city_id": "city-1",
      "city_name": "الرياض",
      "sales": 1200.00,
      "orders": 25,
      "orders_delivered": 22
    }
  ],
  "products_stats": {
    "total_products": 150,
    "active_products": 120,
    "out_of_stock_products": 5,
    "top_selling_products": [
      {
        "product_id": "prod-1",
        "product_name": "هاتف ذكي",
        "orders_count": 45,
        "total_sales": 22500.00
      }
    ]
  },
  "generated_at": "2024-01-15T10:30:00Z"
}
```

### **2. `getSalesTrends()` - اتجاهات المبيعات**

```typescript
// جلب اتجاهات الشهر الحالي
const trends = await statisticsService.getSalesTrends('month');

// جلب اتجاهات مع تواريخ محددة
const trends = await statisticsService.getSalesTrends(
  'day',
  '2024-01-01',
  '2024-01-15'
);

// النتيجة:
[
  {
    "period_start": "2024-01-01T00:00:00Z",
    "sales_total": 2500.50,
    "orders_total": 45
  },
  {
    "period_start": "2024-01-02T00:00:00Z",
    "sales_total": 3200.75,
    "orders_total": 52
  }
]
```

### **3. `getCurrentReport()` - التقرير الحالي**

```typescript
// تقرير الشهر الحالي
const report = await statisticsService.getCurrentReport('month');

// النتيجة:
{
  "data": {
    "aggregated": {
      "sales_total": 75000.00,
      "orders_delivered": 850,
      "new_orders": 1250,
      // ... باقي البيانات
    },
    "comparison": {
      "current": { /* بيانات الشهر الحالي */ },
      "previous": { /* بيانات الشهر الماضي */ },
      "growth": {
        "sales_total": 15.5,
        "orders_delivered": 12.3
      }
    },
    "top_cities": [ /* أفضل المدن */ ],
    "top_categories": [ /* أفضل الفئات */ ],
    "admin_performance": [ /* أداء الإدارات */ ],
    "trends": [ /* الاتجاهات */ ],
    "has_data": true,
    "period_info": {
      "requested_period": "2024-01",
      "is_future": false,
      "is_current": true
    }
  }
}
```

### **4. `getTopProducts()` - أفضل المنتجات**

```typescript
// أفضل المنتجات لليوم
const topProducts = await statisticsService.getTopProducts();

// أفضل المنتجات لفترة محددة
const topProducts = await statisticsService.getTopProducts({
  period_type: 'month',
  period_start: '2024-01-01',
  limit: 10
});

// النتيجة:
[
  {
    "product_id": "prod-1",
    "product_name": "هاتف ذكي",
    "orders_count": 45,
    "total_sales": 22500.00
  },
  {
    "product_id": "prod-2",
    "product_name": "لابتوب",
    "orders_count": 32,
    "total_sales": 128000.00
  }
]
```

### **5. `getProductsStats()` - إحصائيات المنتجات**

```typescript
const productsStats = await statisticsService.getProductsStats();

// النتيجة:
{
  "total_products": 150,
  "active_products": 120,
  "out_of_stock_products": 5,
  "top_selling_products": [
    {
      "product_id": "prod-1",
      "product_name": "هاتف ذكي",
      "orders_count": 45,
      "total_sales": 22500.00
    }
  ]
}
```

### **6. `exportStatistics()` - تصدير البيانات**

```typescript
// تصدير تقرير شامل CSV
const blob = await statisticsService.exportStatistics({
  type: 'comprehensive',
  format: 'csv',
  period_type: 'month'
});

// تحميل الملف
const url = window.URL.createObjectURL(blob);
const link = document.createElement('a');
link.href = url;
link.download = 'report.csv';
link.click();
```

## 📊 **أمثلة عملية**

### **استخدام مع React Hooks:**

```typescript
// Custom Hook للإحصائيات
const useStatistics = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);

      const dashboardData = await statisticsService.getDashboardData();
      const trends = await statisticsService.getSalesTrends('month');

      setData({ dashboard: dashboardData, trends });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return { data, loading, error, reload: loadData };
};

// استخدام في Component
const Dashboard = () => {
  const { data, loading, error, reload } = useStatistics();

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <div>
      <h1>Sales: {data?.dashboard?.sales_today}</h1>
      <button onClick={reload}>Reload</button>
    </div>
  );
};
```

### **استخدام مع Error Handling:**

```typescript
const loadStatistics = async () => {
  try {
    const [dashboard, trends, topProducts] = await Promise.allSettled([
      statisticsService.getDashboardData(),
      statisticsService.getSalesTrends('month'),
      statisticsService.getTopProducts()
    ]);

    // التعامل مع كل promise منفصل
    if (dashboard.status === 'fulfilled') {
      setDashboardData(dashboard.value);
    } else {
      console.error('Dashboard error:', dashboard.reason);
      // يمكن عرض رسالة خطأ للمستخدم
    }

    if (trends.status === 'fulfilled') {
      setTrends(trends.value);
    } else {
      console.error('Trends error:', trends.reason);
    }

    if (topProducts.status === 'fulfilled') {
      setTopProducts(topProducts.value);
    } else {
      console.error('Top products error:', topProducts.reason);
    }

  } catch (error) {
    console.error('General error:', error);
  }
};
```

## 🔐 **المصادقة والأمان**

### **الـ Service يدعم تلقائياً:**

```typescript
// جلب token من localStorage
private getAuthToken(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('authToken');
  }
  return null;
}

// إرسال token في كل طلب
const response = await fetch(url, {
  headers: {
    'Authorization': token ? `Bearer ${token}` : '',
    'Content-Type': 'application/json',
  },
});
```

### **معالجة الأخطاء:**

```typescript
// معالجة أنواع مختلفة من الأخطاء
private handleApiError(error: any): never {
  if (error.response) {
    const status = error.response.status;

    if (status === 401) {
      // إعادة توجيه للدخول
      window.location.href = '/login';
      throw new Error('Unauthorized access');
    }

    if (status === 403) {
      throw new Error('Insufficient permissions');
    }

    if (status === 404) {
      throw new Error('Resource not found');
    }

    throw new Error(error.response.data?.message || 'API Error');
  }

  if (error.request) {
    throw new Error('Network error - please check your connection');
  }

  throw new Error(error.message || 'An unexpected error occurred');
}
```

## 📈 **أداء وتحسينات**

### **Caching Strategy:**
- ✅ **Backend Caching:** Redis + Memory cache
- ✅ **Frontend Caching:** React Query أو SWR
- ✅ **Smart Cache:** إبطال تلقائي عند التعديل

### **Performance Tips:**

```typescript
// استخدام React Query
import { useQuery } from '@tanstack/react-query';

const useDashboardData = () => {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: () => statisticsService.getDashboardData(),
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
  });
};

// استخدام مع Parallel Loading
const loadAllData = async () => {
  const [dashboard, trends, products] = await Promise.all([
    statisticsService.getDashboardData(),
    statisticsService.getSalesTrends('month'),
    statisticsService.getTopProducts()
  ]);

  return { dashboard, trends, products };
};
```

## 🧪 **اختبار الـ APIs**

### **اختبار يدوي:**

```bash
# Dashboard Data
curl -H "Authorization: Bearer YOUR_TOKEN" \
     http://localhost:3001/api/statistics/dashboard

# Sales Trends
curl -H "Authorization: Bearer YOUR_TOKEN" \
     "http://localhost:3001/api/statistics/trends?period_type=month"

# Current Report
curl -H "Authorization: Bearer YOUR_TOKEN" \
     http://localhost:3001/api/statistics/current-report/month

# Top Products
curl -H "Authorization: Bearer YOUR_TOKEN" \
     http://localhost:3001/api/statistics/top-products

# Products Stats
curl -H "Authorization: Bearer YOUR_TOKEN" \
     http://localhost:3001/api/statistics/products-stats
```

## 📋 **قائمة التحقق**

### **✅ تم إنجاز:**

- [x] إنشاء APIs لجميع الإحصائيات المطلوبة
- [x] إنشاء frontend service موحد
- [x] دعم المصادقة والأمان
- [x] معالجة شاملة للأخطاء
- [x] دعم Caching في الـ backend
- [x] توثيق شامل للاستخدام
- [x] أمثلة عملية للاستخدام

### **🚀 جاهز للإنتاج:**

- [x] **أداء محسن** مع caching متعدد الطبقات
- [x] **موثوقية عالية** مع error handling شامل
- [x] **أمان محسن** مع مصادقة JWT
- [x] **قابلية الصيانة** مع كود منظم ومُوثق
- [x] **سهولة الاستخدام** مع service موحد

## 🎉 **الخلاصة**

تم إنشاء نظام **متكامل ومتقدم** للإحصائيات يوفر:

- **🚀 APIs سريعة وموثوقة** مع caching ذكي
- **🔧 Frontend Service سهل الاستخدام** مع TypeScript
- **📊 بيانات شاملة ومفصلة** لجميع جوانب المتجر
- **🔒 أمان ومصادقة** متقدمة
- **📈 أداء ممتاز** مع تحسينات مستمرة

**النظام جاهز تماماً للاستخدام في الإنتاج!** ✨
