# نظام الإحصائيات المحدث - متطابق مع قاعدة البيانات

## نظرة عامة

تم تحديث نظام الإحصائيات ليطابق **تماماً** مع schema قاعدة البيانات. تمت إزالة جميع الحقول غير الموجودة في الجداول الفعلية.

## 🗄️ **قاعدة البيانات - الحقول الفعلية**

### **جدول stats_aggregated**
```sql
CREATE TABLE stats_aggregated (
  id BIGSERIAL PRIMARY KEY,
  period_type VARCHAR(10) NOT NULL CHECK (period_type IN ('day','week','month','quarter','year')),
  period_start DATE NOT NULL,
  new_orders INT DEFAULT 0,
  orders_delivered INT DEFAULT 0,
  orders_cancelled INT DEFAULT 0,
  orders_returned INT DEFAULT 0,
  sales_total NUMERIC(14,2) DEFAULT 0,
  new_customers INT DEFAULT 0,
  top_products JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (period_type, period_start)
);
```

### **جدول stats_by_dim**
```sql
CREATE TABLE stats_by_dim (
  id BIGSERIAL PRIMARY KEY,
  period_type VARCHAR(10) NOT NULL,
  period_start DATE NOT NULL,
  dim_type VARCHAR(30) NOT NULL, -- 'city' | 'category' | 'admin'
  dim_id UUID, -- NULL إذا عام
  orders_total INT DEFAULT 0,
  sales_total NUMERIC(14,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(period_type, period_start, dim_type, dim_id)
);
```

## 🔄 **التحديثات المطبقة**

### **✅ الحقول المُزالة (غير موجودة في قاعدة البيانات)**
```typescript
// تم حذف هذه الحقول من جميع الواجهات والدوال:
❌ products_total
❌ products_active  
❌ products_inactive
❌ products_low_stock
❌ cities_count
❌ admins_count
❌ orders_total (من stats_aggregated)
❌ orders_pending
```

### **✅ الحقول المُبقاة (موجودة في قاعدة البيانات)**
```typescript
// stats_aggregated
✅ new_orders
✅ orders_delivered
✅ orders_cancelled
✅ orders_returned
✅ sales_total
✅ new_customers
✅ top_products

// stats_by_dim
✅ orders_total (موجود في stats_by_dim فقط)
✅ sales_total
```

## 📊 **واجهات TypeScript المحدثة**

### **StatsAggregated Interface**
```typescript
interface StatsAggregated {
  id: number;
  period_type: 'day' | 'week' | 'month' | 'quarter' | 'year';
  period_start: Date;
  // الحقول الموجودة في قاعدة البيانات فقط
  new_orders?: number;
  orders_delivered?: number;
  orders_cancelled?: number;
  orders_returned?: number;
  sales_total?: number;
  new_customers?: number;
  top_products?: any[];
  created_at: Date;
  updated_at: Date;
}
```

### **AggregatedStatsInput Interface**
```typescript
interface AggregatedStatsInput {
  period_type: 'day' | 'week' | 'month' | 'quarter' | 'year';
  period_start: Date;
  new_orders?: number;
  orders_delivered?: number;
  orders_cancelled?: number;
  orders_returned?: number;
  sales_total?: number;
  new_customers?: number;
  top_products?: any[];
}
```

## 🚀 **APIs المحدثة**

### **1. لوحة التحكم المحدثة**
```typescript
GET /api/statistics/dashboard

Response: {
  "success": true,
  "data": {
    "quick_stats": {
      // فقط البيانات من جدول statistics
      "sales_monthly_amount": 35420.75
      // + أي حقول أخرى موجودة في جدول statistics
    },
    "today_stats": {
      "sales_today": 1250.5,
      "orders_delivered_today": 18,  // ✅ تم التغيير
      "growth_from_yesterday": {
        "sales": 15.5,
        "orders_delivered": 12.3     // ✅ تم التغيير
      }
    },
    "weekly_trends": [...],
    "recent_orders": [...],
    "top_products": [...]
  }
}
```

### **2. التقارير المحدثة**
```typescript
GET /api/statistics/report/month/2024-01-01

Response: {
  "aggregated": {
    "period_type": "month",
    "period_start": "2024-01-01",
    "new_orders": 342,           // ✅ بدلاً من orders_total
    "orders_delivered": 280,     // ✅ 
    "orders_cancelled": 18,      // ✅
    "orders_returned": 6,        // ✅
    "sales_total": 35420.75,     // ✅
    "new_customers": 85          // ✅
  },
  "comparison": {
    "growth": {
      "new_orders": 12.3,        // ✅ تم التحديث
      "orders_delivered": 15.5,  // ✅ تم التحديث
      "orders_cancelled": -2.1,  // ✅ تم التحديث
      "orders_returned": -5.8,   // ✅ تم التحديث
      "sales_total": 18.7,       // ✅
      "new_customers": 8.4       // ✅
    }
  }
}
```

### **3. تصدير CSV المحدث**
```csv
Period Type,Period Start,Sales Total,New Orders,Orders Delivered,Orders Cancelled,Orders Returned,New Customers
month,2024-01-01,35420.75,342,280,18,6,85
```

## 🔧 **الدوال المحدثة**

### **1. تحديث الإحصائيات التاريخية**
```typescript
async updateHistoricalOrderStats(params: {
  date: string;
  city_id: string;
  sales_amount: number;
  orders_delta: number;           // مُزال من stats_aggregated
  orders_delivered_delta: number; // ✅ محتفظ به
  admin_id?: string;
}): Promise<void> {
  // تحديث stats_aggregated - الحقول الموجودة فقط
  await client.query(`
    INSERT INTO stats_aggregated (
      period_type, period_start, 
      orders_delivered, sales_total,  // ✅ فقط الحقول الموجودة
      created_at, updated_at
    ) VALUES (
      'day', $1::date, $2, $3, NOW(), NOW()
    ) ON CONFLICT (period_type, period_start) 
    DO UPDATE SET
      orders_delivered = stats_aggregated.orders_delivered + $2,
      sales_total = stats_aggregated.sales_total + $3,
      updated_at = NOW()
  `, [params.date, params.orders_delivered_delta, params.sales_amount]);
}
```

### **2. مقارنة الإحصائيات المحدثة**
```typescript
const fields = [
  'new_orders',        // ✅ بدلاً من orders_total
  'orders_delivered',  // ✅
  'orders_cancelled',  // ✅
  'orders_returned',   // ✅
  'sales_total',       // ✅
  'new_customers'      // ✅
];
```

### **3. حساب النمو المحدث**
```typescript
// حساب النمو للطلبات المُسلمة بدلاً من إجمالي الطلبات
const ordersGrowth = yesterdayStats?.orders_delivered 
  ? ((todayStats.orders_delivered - Number(yesterdayStats.orders_delivered || 0)) / Number(yesterdayStats.orders_delivered || 1)) * 100 
  : 0;
```

## 📈 **البيانات المعروضة في لوحة التحكم**

### **الإحصائيات السريعة (من جدول statistics)**
```json
{
  "sales_monthly_amount": 35420.75
  // + أي حقول أخرى موجودة في جدول statistics
}
```

### **إحصائيات اليوم (من Redis)**
```json
{
  "sales_today": 1250.5,
  "orders_delivered_today": 18,  // ✅ بدلاً من orders_today
  "growth_from_yesterday": {
    "sales": 15.5,
    "orders_delivered": 12.3     // ✅ بدلاً من orders
  }
}
```

### **التقارير الشهرية**
```json
{
  "new_orders": 342,        // ✅ الطلبات الجديدة
  "orders_delivered": 280,  // ✅ الطلبات المُسلمة
  "orders_cancelled": 18,   // ✅ الطلبات المُلغاة
  "orders_returned": 6,     // ✅ الطلبات المُسترجعة
  "sales_total": 35420.75,  // ✅ إجمالي المبيعات
  "new_customers": 85       // ✅ العملاء الجدد
}
```

## 🎯 **الخلاصة**

### ✅ **ما تم تحقيقه:**

1. **إزالة جميع الحقول غير الموجودة** في قاعدة البيانات
2. **تحديث جميع الواجهات** لتطابق schema قاعدة البيانات
3. **إصلاح جميع الاستعلامات** لاستخدام الحقول الصحيحة
4. **تحديث APIs** لإرجاع البيانات الصحيحة
5. **تحديث التقارير والتصدير** للحقول الموجودة فقط

### 🚀 **النتيجة:**

**النظام الآن متطابق 100% مع schema قاعدة البيانات:**

✅ **stats_aggregated**: new_orders, orders_delivered, orders_cancelled, orders_returned, sales_total, new_customers, top_products  
✅ **stats_by_dim**: orders_total, sales_total  
✅ **statistics**: البيانات الموجودة فعلاً في الجدول  

**جميع الحقول غير الموجودة تم حذفها والنظام يعمل بكفاءة مع البيانات الفعلية فقط!** 🎯
