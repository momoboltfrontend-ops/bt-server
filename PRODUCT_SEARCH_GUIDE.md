# دليل البحث في المنتجات (Product Search Guide)

## نظرة عامة

تم تطوير نظام بحث متقدم في المنتجات يدعم البحث النصي الذكي مع فلاتر متعددة وترتيب النتائج حسب الأهمية.

## 🎯 **الميزات المتاحة**

### **1. البحث في getProducts**
- ✅ البحث في اسم المنتج والوصف
- ✅ البحث في السعر والكمية (للأرقام)
- ✅ البحث بالكلمات المنفصلة
- ✅ فلترة النتائج حسب الأهمية

### **2. البحث السريع (Quick Search)**
- ✅ بحث سريع مع اقتراحات
- ✅ ترتيب النتائج حسب الدرجة
- ✅ دعم البحث بالكلمات المنفصلة
- ✅ فلترة تلقائية للمنتجات النشطة

### **3. البحث المتقدم (Advanced Search)**
- ✅ فلاتر متعددة (الفئة، السعر، المخزون، العروض)
- ✅ ترتيب مرن (الاسم، السعر، التاريخ، الكمية)
- ✅ بحث نصي متقدم

## 📋 **الـ APIs المتاحة**

### **1. البحث في getProducts**

```http
GET /api/products?search=هاتف&category=mobile&on_sale=true&is_active=true&limit=20&offset=0
```

#### **المعاملات:**
- `search`: مصطلح البحث (حرفان على الأقل)
- `category`: فلتر الفئة
- `on_sale`: عرض المنتجات المخفضة فقط
- `is_active`: فلتر الحالة (للإدارة)
- `limit`: عدد النتائج
- `offset`: بداية الصفحة

#### **استجابة:**
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "total": 25,
    "hasMore": true,
    "offset": 0,
    "limit": 20
  },
  "search": {
    "term": "هاتف",
    "results": 25
  },
  "filters": {
    "applied": ["search", "category", "on_sale"],
    "search": "هاتف",
    "category": "mobile",
    "on_sale": true
  }
}
```

### **2. البحث السريع**

```http
GET /api/products/search/quick?q=هاتف&limit=10
```

#### **المعاملات:**
- `q`: مصطلح البحث (مطلوب، حرفان على الأقل)
- `limit`: عدد النتائج (افتراضي: 10)

#### **استجابة:**
```json
{
  "success": true,
  "data": [...],
  "search": {
    "term": "هاتف",
    "results": 15,
    "suggestions": ["هاتف سامسونج", "هاتف أيفون", "هاتف نوكيا"]
  },
  "pagination": {
    "limit": 10,
    "has_more": true
  }
}
```

## 🔍 **خوارزمية البحث**

### **نقاط البحث:**
```typescript
// البحث في بداية الاسم (أعلى درجة)
if (name.startsWith(searchTerm)) score += 100;

// البحث في الاسم بالكامل
if (name.includes(searchTerm)) score += 50;

// البحث في الوصف
if (description.includes(searchTerm)) score += 20;

// البحث بالكلمات المنفصلة
const words = searchTerm.split(/\s+/);
const wordMatches = words.filter(word =>
  name.includes(word) || description.includes(word)
).length;
score += wordMatches * 10;

// إضافة نقاط للمنتجات النشطة
if (product.is_active) score += 5;

// إضافة نقاط للمنتجات المتوفرة
if (product.stock_quantity > 0) score += 3;
```

### **أنواع البحث المدعومة:**

#### **1. البحث النصي:**
```javascript
// بحث في الاسم والوصف
GET /api/products?search=هاتف سامسونج
```

#### **2. البحث الرقمي:**
```javascript
// بحث في السعر أو الكمية
GET /api/products?search=2500
GET /api/products?search=50
```

#### **3. البحث المركب:**
```javascript
// بحث بالكلمات المنفصلة
GET /api/products?search=هاتف ذكي
```

## 🎯 **أمثلة عملية**

### **مثال 1: البحث البسيط**

```javascript
// بحث عن "هاتف"
const response = await fetch('/api/products?search=هاتف');
const data = await response.json();

console.log(data.search); // { term: "هاتف", results: 15 }
```

### **مثال 2: البحث مع فلاتر**

```javascript
// بحث عن "هاتف سامسونج" في فئة الموبايلات مع عرض العروض فقط
const response = await fetch('/api/products?search=هاتف سامسونج&category=mobile&on_sale=true');
const data = await response.json();
```

### **مثال 3: البحث السريع مع اقتراحات**

```javascript
// بحث سريع عن "سامسونج"
const response = await fetch('/api/products/search/quick?q=سامسونج&limit=5');
const data = await response.json();

console.log(data.search.suggestions);
// ["سامسونج جالاكسي", "سامسونج نوت", "سامسونج اس"]
```

### **مثال 4: البحث الرقمي**

```javascript
// بحث عن منتجات بسعر 2500
const response = await fetch('/api/products?search=2500');
const data = await response.json();

// أو بحث عن منتجات بكمية 50
const response = await fetch('/api/products?search=50');
```

## 🔧 **استخدام في Frontend**

### **1. مكون البحث الأساسي:**

```typescript
import React, { useState, useEffect } from 'react';

const ProductSearch = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSearch = async (term: string) => {
    if (term.length < 2) {
      setResults([]);
      setSuggestions([]);
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`/api/products/search/quick?q=${encodeURIComponent(term)}`);
      const data = await response.json();

      if (data.success) {
        setResults(data.data);
        setSuggestions(data.search.suggestions);
      }
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (searchTerm) {
        handleSearch(searchTerm);
      }
    }, 300); // Debounce 300ms

    return () => clearTimeout(timeoutId);
  }, [searchTerm]);

  return (
    <div className="search-container">
      <input
        type="text"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        placeholder="البحث في المنتجات..."
        className="search-input"
      />

      {isLoading && <div className="loading">جاري البحث...</div>}

      {suggestions.length > 0 && (
        <div className="suggestions">
          <h4>اقتراحات:</h4>
          {suggestions.map((suggestion, index) => (
            <button
              key={index}
              onClick={() => setSearchTerm(suggestion)}
              className="suggestion-item"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      {results.length > 0 && (
        <div className="search-results">
          <h4>تم العثور على {results.length} منتج:</h4>
          {results.map((product) => (
            <div key={product.id} className="product-item">
              <img src={product.media?.[0]?.url} alt={product.name} />
              <div>
                <h5>{product.name}</h5>
                <p>{product.price} د.ل</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
```

### **2. مكون البحث المتقدم:**

```typescript
const AdvancedProductSearch = () => {
  const [filters, setFilters] = useState({
    query: '',
    category: '',
    priceMin: '',
    priceMax: '',
    inStock: false,
    onSale: false,
    sortBy: 'name',
    sortOrder: 'asc'
  });

  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);

  const handleAdvancedSearch = async () => {
    const params = new URLSearchParams();

    if (filters.query) params.append('query', filters.query);
    if (filters.category) params.append('category', filters.category);
    if (filters.priceMin) params.append('price_min', filters.priceMin);
    if (filters.priceMax) params.append('price_max', filters.priceMax);
    if (filters.inStock) params.append('in_stock', 'true');
    if (filters.onSale) params.append('on_sale', 'true');
    if (filters.sortBy) params.append('sort_by', filters.sortBy);
    if (filters.sortOrder) params.append('sort_order', filters.sortOrder);

    try {
      const response = await fetch(`/api/products?${params}`);
      const data = await response.json();

      if (data.success) {
        setResults(data.data);
        setTotal(data.pagination.total);
      }
    } catch (error) {
      console.error('Advanced search error:', error);
    }
  };

  return (
    <div className="advanced-search">
      <div className="search-filters">
        <input
          type="text"
          placeholder="البحث في المنتجات..."
          value={filters.query}
          onChange={(e) => setFilters({...filters, query: e.target.value})}
        />

        <select
          value={filters.category}
          onChange={(e) => setFilters({...filters, category: e.target.value})}
        >
          <option value="">جميع الفئات</option>
          <option value="electronics">إلكترونيات</option>
          <option value="clothing">ملابس</option>
        </select>

        <div className="price-range">
          <input
            type="number"
            placeholder="السعر من"
            value={filters.priceMin}
            onChange={(e) => setFilters({...filters, priceMin: e.target.value})}
          />
          <input
            type="number"
            placeholder="السعر إلى"
            value={filters.priceMax}
            onChange={(e) => setFilters({...filters, priceMax: e.target.value})}
          />
        </div>

        <label>
          <input
            type="checkbox"
            checked={filters.inStock}
            onChange={(e) => setFilters({...filters, inStock: e.target.checked})}
          />
          متوفر في المخزون
        </label>

        <label>
          <input
            type="checkbox"
            checked={filters.onSale}
            onChange={(e) => setFilters({...filters, onSale: e.target.checked})}
          />
          منتجات مخفضة
        </label>

        <select
          value={filters.sortBy}
          onChange={(e) => setFilters({...filters, sortBy: e.target.value})}
        >
          <option value="name">الاسم</option>
          <option value="price">السعر</option>
          <option value="created_at">التاريخ</option>
        </select>

        <select
          value={filters.sortOrder}
          onChange={(e) => setFilters({...filters, sortOrder: e.target.value})}
        >
          <option value="asc">تصاعدي</option>
          <option value="desc">تنازلي</option>
        </select>
      </div>

      <button onClick={handleAdvancedSearch} className="search-btn">
        بحث متقدم
      </button>

      {results.length > 0 && (
        <div className="search-results">
          <h4>تم العثور على {total} منتج:</h4>
          {/* عرض النتائج */}
        </div>
      )}
    </div>
  );
};
```

## ⚡ **تحسينات الأداء**

### **1. Debouncing:**
```typescript
// تجنب إرسال طلبات كثيرة أثناء الكتابة
useEffect(() => {
  const timeoutId = setTimeout(() => {
    if (searchTerm) {
      handleSearch(searchTerm);
    }
  }, 300);

  return () => clearTimeout(timeoutId);
}, [searchTerm]);
```

### **2. Caching:**
```typescript
// حفظ نتائج البحث الشائعة في cache
const cachedResults = searchCache.get(searchTerm);
if (cachedResults) {
  return cachedResults;
}
```

### **3. Pagination:**
```typescript
// تحميل النتائج تدريجياً
const loadMore = () => {
  const nextOffset = offset + limit;
  // تحميل المزيد من النتائج
};
```

## 🎯 **أفضل الممارسات**

### **1. تجربة المستخدم:**
- ✅ البحث أثناء الكتابة مع debouncing
- ✅ اقتراحات ذكية
- ✅ عرض عدد النتائج
- ✅ فلاتر واضحة وسهلة الاستخدام

### **2. الأداء:**
- ✅ استخدام cache للنتائج الشائعة
- ✅ تحميل تدريجي للنتائج
- ✅ ترتيب النتائج حسب الأهمية

### **3. الدقة:**
- ✅ بحث شامل (الاسم، الوصف، السعر، الكمية)
- ✅ دعم اللغة العربية والإنجليزية
- ✅ تصحيح الأخطاء الإملائية البسيطة

## 📊 **الإحصائيات والتحليلات**

### **تتبع أداء البحث:**
```typescript
// تتبع مصطلحات البحث الشائعة
const trackSearch = (term: string, results: number) => {
  analytics.track('product_search', {
    search_term: term,
    results_count: results,
    timestamp: new Date().toISOString()
  });
};
```

### **مقاييس الأداء:**
- متوسط وقت الاستجابة
- معدل نجاح البحث
- أكثر المصطلحات بحثاً
- نسبة التحويل من البحث

## ✨ **الخلاصة**

تم تطوير نظام بحث متطور يوفر:

- **🔍 بحث ذكي** مع ترتيب النتائج حسب الأهمية
- **⚡ أداء عالي** مع cache و debouncing
- **🎯 دقة** في النتائج مع دعم البحث المركب
- **📱 تجربة مستخدم ممتازة** مع اقتراحات وفلاتر
- **🔧 سهولة التكامل** مع أي واجهة أمامية

**النظام جاهز للاستخدام التجاري الفوري!** 🚀
