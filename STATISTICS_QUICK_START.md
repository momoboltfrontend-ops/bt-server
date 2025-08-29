# Statistics API Quick Start

## 🚀 البدء السريع في 5 دقائق

### 1. جرب الإحصائيات السريعة
```http
GET /api/statistics
```

**النتيجة:**
```json
{
  "success": true,
  "data": {
    "sales_monthly_amount": 45250.75,
    "sales_today": 1250.50,
    "orders_today": 8,
    "orders_delivered_today": 6
  }
}
```

### 2. جرب الاتجاهات
```http
GET /api/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-07
```

### 3. جرب أفضل المنتجات
```http
GET /api/statistics?type=top-products
```

---

## 📊 أكثر الاستخدامات شيوعاً

### إحصائيات اليوم
```http
GET /api/statistics?type=report&period_type=day&period_start=2025-01-27
```

### إحصائيات الشهر
```http
GET /api/statistics?type=report&period_type=month&period_start=2025-01-01
```

### مقارنة شهر مع السابق
```http
GET /api/statistics?type=comparison&period_type=month&period_start=2025-01-01&compare_with=2024-12-01
```

### أفضل المدن
```http
GET /api/statistics?type=top-performers&period_type=month&period_start=2025-01-01&dim_type=city&limit=5
```

---

## 💻 استخدام في الكود

### JavaScript/React
```javascript
// إنشاء instance من API
const api = axios.create({
  baseURL: 'http://localhost:3001/api',
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

// جلب البيانات
const fetchDashboardData = async () => {
  try {
    const [quickStats, topProducts, trends] = await Promise.all([
      api.get('/statistics'),
      api.get('/statistics?type=top-products'),
      api.get('/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-07')
    ]);

    return {
      quick: quickStats.data.data,
      products: topProducts.data.data,
      trends: trends.data.data
    };
  } catch (error) {
    console.error('Failed to fetch dashboard data:', error);
  }
};
```

### TypeScript مع React Query
```typescript
import { useQuery } from '@tanstack/react-query';

const useDashboardStats = () => {
  return useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const response = await api.get('/statistics');
      return response.data.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};

const useTrends = (startDate: string, endDate: string) => {
  return useQuery({
    queryKey: ['trends', startDate, endDate],
    queryFn: async () => {
      const response = await api.get(
        `/statistics?type=trends&period_type=day&period_start=${startDate}&period_end=${endDate}`
      );
      return response.data.data;
    },
  });
};
```

---

## 📈 الرسوم البيانية الشائعة

### خط اتجاه المبيعات
```javascript
const salesTrends = await api.get('/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-31');

// تحويل البيانات للمخطط
const chartData = salesTrends.data.data.map(item => ({
  date: item.period_start,
  sales: item.sales_total,
  orders: item.orders_total
}));
```

### دائرة أفضل المنتجات
```javascript
const topProducts = await api.get('/statistics?type=top-products');

// تحويل لدائرة
const pieData = topProducts.data.data.map(product => ({
  name: product.product_name,
  value: product.total_sales,
  count: product.orders_count
}));
```

### شريط أفضل المدن
```javascript
const topCities = await api.get('/statistics?type=top-performers&period_type=month&period_start=2025-01-01&dim_type=city&limit=5');

// تحويل لشريط
const barData = topCities.data.data.map(city => ({
  city: city.dim_id, // يمكن استبدال باسم المدينة
  sales: city.sales_total,
  orders: city.orders_total
}));
```

---

## 🔧 استكشاف الأخطاء

### خطأ: "Invalid query parameters"
```json
{
  "success": false,
  "message": "Invalid query parameters",
  "errors": [
    {
      "code": "invalid_type",
      "path": ["type"],
      "message": "Invalid enum value. Expected 'quick' | 'aggregated' | ..."
    }
  ]
}
```

**الحل:** تأكد من أن `type` صحيح من القائمة المسموحة.

### خطأ: "period_start and period_end are required for trends"
```json
{
  "success": false,
  "message": "period_start and period_end are required for trends"
}
```

**الحل:** أضف التواريخ المطلوبة:
```http
GET /api/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-31
```

### خطأ: "Invalid period start date"
```json
{
  "success": false,
  "message": "Invalid period start date format. Use YYYY-MM-DD format"
}
```

**الحل:** استخدم تنسيق التاريخ الصحيح: `YYYY-MM-DD`

---

## 🎯 أفضل الممارسات

### 1. استخدام Cache
```javascript
// استخدم React Query أو SWR للتخزين المؤقت
const { data, isLoading, error } = useQuery({
  queryKey: ['stats', type, period],
  queryFn: () => fetchStats(type, period),
  staleTime: 5 * 60 * 1000, // 5 دقائق
});
```

### 2. تحميل البيانات بالتوازي
```javascript
// تحميل متعدد لتحسين الأداء
const [quickStats, trends, topProducts] = await Promise.all([
  api.get('/statistics'),
  api.get('/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-07'),
  api.get('/statistics?type=top-products')
]);
```

### 3. معالجة الأخطاء
```javascript
try {
  const response = await api.get('/statistics?type=trends&period_type=day');
  if (response.data.success) {
    setData(response.data.data);
  } else {
    setError(response.data.message);
  }
} catch (error) {
  setError('Failed to fetch statistics');
  console.error(error);
}
```

### 4. تحسين الأداء
```javascript
// استخدم pagination للبيانات الكبيرة
const response = await api.get('/statistics?type=aggregated&limit=50&offset=0');

// استخدم date ranges معقولة
// تجنب: period_start=2020-01-01&period_end=2025-12-31
// استخدم: period_start=2025-01-01&period_end=2025-01-31
```

---

## 📝 ملاحظات مهمة

### حدود الـ API:
- **Rate Limit**: 100 طلب/دقيقة للـ GET
- **Date Range**: حد أقصى 365 يوم للـ trends
- **Results Limit**: 1000 سجل كحد أقصى

### أنواع البيانات المدعومة:
- **Period Types**: `day`, `week`, `month`, `quarter`, `year`
- **Dimension Types**: `city`, `category`, `admin`
- **Export Formats**: `json`, `csv`

### Migration من الإصدار القديم:
```javascript
// القديم (15+ routes)
const weeklyTrends = await api.get('/statistics/weeklyTrends');
const aggregated = await api.get('/statistics/aggregated?period_type=day');

// الجديد (3 routes موحدة)
const weeklyTrends = await api.get('/statistics?type=trends&period_type=day&period_start=2025-01-01&period_end=2025-01-07');
const aggregated = await api.get('/statistics?type=aggregated&period_type=day');
```

---

## 🎉 تهانينا!

أنت الآن جاهز لاستخدام نظام الإحصائيات المحسن! 🚀

### الخطوات التالية:
1. **[اقرأ المرجع الكامل](API_ENDPOINTS_REFERENCE.md)**
2. **[جرب الأمثلة التفصيلية](STATISTICS_API_EXAMPLES.md)**
3. **[تعلم عن التحسينات](STATISTICS_SYSTEM_IMPROVEMENTS.md)**

### تحتاج مساعدة؟
- 📖 [التوثيق الكامل](UNIFIED_STATISTICS_API.md)
- 🐛 [استكشاف الأخطاء](STATISTICS_SYSTEM_IMPROVEMENTS.md#استكشاف-الأخطاء)
- 📊 [أمثلة متقدمة](STATISTICS_API_EXAMPLES.md#أمثلة-متقدمة)
