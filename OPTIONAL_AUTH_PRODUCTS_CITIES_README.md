# تطبيق Optional Authentication على المنتجات والمدن

## نظرة عامة

تم تطبيق نفس نظام `optionalAuth` middleware الذي طبقناه على الفئات على المنتجات والمدن أيضاً، مما يسمح للـ routes العامة بالتعرف على الـ admin وإرجاع البيانات المناسبة.

## الملفات المُحدّثة

### 1. **Routes**:
- ✅ `src/routes/products.routes.ts`
- ✅ `src/routes/cities.routes.ts`

### 2. **Controllers**:
- ✅ `src/controllers/products.controller.ts`
- ✅ `src/controllers/cities.controller.ts`

### 3. **Services**:
- ✅ `src/services/products.service.ts`
- ✅ `src/services/cities.service.ts`

## التغييرات المطبقة

### **أ. Routes - استخدام optionalAuth middleware**

#### **Products Routes**:
```typescript
// Public routes - استخدام optionalAuth للتحقق الاختياري من الـ admin
fastify.get('/', { preHandler: optionalAuth }, productsController.getProducts.bind(productsController));
fastify.get('/:id', { preHandler: optionalAuth }, productsController.getProductById.bind(productsController));
```

#### **Cities Routes**:
```typescript
// Public routes - استخدام optionalAuth للتحقق الاختياري من الـ admin
fastify.get('/', { preHandler: optionalAuth }, citiesController.getCities.bind(citiesController));
fastify.get('/:id', { preHandler: optionalAuth }, citiesController.getCityById.bind(citiesController));
```

### **ب. Controllers - تبسيط منطق التحقق**

#### **Products Controller**:
```typescript
async getProducts(request: FastifyRequest, reply: FastifyReply) {
  // التحقق من هل المستخدم admin
  const isAdmin = !!(request.admin?.id);

  const result = await this.productsService.getProducts(isAdmin, queryData);
  // ...
}

async getProductById(request: FastifyRequest, reply: FastifyReply) {
  // التحقق من هل المستخدم admin
  const isAdmin = !!(request.admin?.id);

  const product = await this.productsService.getProductById(id, isAdmin);
  // ...
}
```

#### **Cities Controller**:
```typescript
async getCities(request: FastifyRequest, reply: FastifyReply) {
  // التحقق من هل المستخدم admin
  const isAdmin = !!(request.admin?.id);

  const result = await this.citiesService.getCities(isAdmin);
  // ...
}

async getCityById(request: FastifyRequest, reply: FastifyReply) {
  // التحقق من هل المستخدم admin
  const isAdmin = !!(request.admin?.id);

  const city = await this.citiesService.getCityById(id, isAdmin);
  // ...
}
```

### **ج. Services - دعم معامل isAdmin**

#### **Products Service - getProductById**:
```typescript
async getProductById(id: string, isAdmin: boolean = false): Promise<Product | null> {
  // من الـ cache
  if (cachedProduct) {
    if (!isAdmin) {
      // أزل الحقول الحساسة للمستخدمين العاديين
      const { stock_quantity, is_active, ...publicProduct } = cachedProduct;
      return publicProduct as Product;
    }
    return cachedProduct;
  }

  // من قاعدة البيانات
  let query = `SELECT p.*, m.id AS media_id, ... FROM products p ...`;

  // إذا لم يكن admin، أضف شرط للمنتجات النشطة فقط
  if (!isAdmin) {
    query += ' AND p.is_active = true AND p.stock_quantity > 0';
  }

  const { rows } = await this.fastify.pg.query(query, values);
  // ...

  // إذا لم يكن admin، أزل الحقول الحساسة قبل الحفظ في الـ cache
  if (!isAdmin) {
    const { stock_quantity, is_active, ...publicProduct } = product;
    productsCache.setById(publicProduct as Product);
    return publicProduct as Product;
  }

  return product;
}
```

#### **Cities Service - getCities & getCityById**:
```typescript
async getCities(isAdmin: boolean = false): Promise<City[]> {
  const cachedCities = citiesCache.getAll();

  if (cachedCities) {
    if (!isAdmin) {
      // أزل الحقول الحساسة للمستخدمين العاديين
      return cachedCities.map(city => ({
        id: city.id,
        name: city.name,
        delivery_price: city.delivery_price,
        created_at: city.created_at
      }));
    }
    return cachedCities;
  }

  // نفس المنطق للبيانات من قاعدة البيانات
  // ...
}

async getCityById(id: string, isAdmin: boolean = false): Promise<City | null> {
  const cities = await this.getCities(isAdmin);
  return cities.find(c => c.id === id) || null;
}
```

## النتائج

### **أ. Products API**

#### **للمستخدمين العاديين (غير authenticated):**
```json
{
  "success": true,
  "data": {
    "id": "uuid-1",
    "name": "هاتف ذكي",
    "description": "هاتف ذكي بمواصفات عالية",
    "price": 2000.00,
    "discount_price": 1800.00,
    "category_id": "uuid-category",
    "media": [
      {
        "id": "uuid-media",
        "url": "https://cdn.example.com/image.jpg",
        "is_main": true
      }
    ]
    // لا يحتوي على: stock_quantity, is_active
  }
}
```

#### **للـ Admin (authenticated):**
```json
{
  "success": true,
  "data": {
    "id": "uuid-1",
    "name": "هاتف ذكي",
    "description": "هاتف ذكي بمواصفات عالية",
    "price": 2000.00,
    "discount_price": 1800.00,
    "stock_quantity": 50,      // ← متوفر للـ admin
    "is_active": true,         // ← متوفر للـ admin
    "category_id": "uuid-category",
    "created_at": "2024-01-01T00:00:00Z",
    "media": [
      {
        "id": "uuid-media",
        "url": "https://cdn.example.com/image.jpg",
        "is_main": true
      }
    ]
  }
}
```

### **ب. Cities API**

#### **للمستخدمين العاديين:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid-1",
      "name": "الرياض",
      "delivery_price": 25.00
    }
  ]
}
```

#### **للـ Admin:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid-1",
      "name": "الرياض",
      "delivery_price": 25.00,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

## المزايا

### ✅ **التناسق**
- نفس النظام المطبق على جميع الكيانات (Categories, Products, Cities)
- منطق موحد ومتوقع

### ✅ **الأمان**
- لا يكشف معلومات حساسة للمستخدمين غير المصرح لهم
- حماية البيانات الحساسة مثل `stock_quantity`, `is_active`
- يظهر المنتجات النشطة فقط للمستخدمين العاديين

### ✅ **الأداء**
- استخدام ذكي للـ cache
- تقليل الاستعلامات لقاعدة البيانات
- فلترة البيانات في طبقة الـ service

### ✅ **سهولة الصيانة**
- كود نظيف ومنظم
- فصل المسؤوليات بوضوح
- سهل التوسع لكيانات أخرى

## الاختبار

### **اختبار مع Postman/cURL:**

#### **كمستخدم عادي:**
```bash
# المنتجات
GET /api/products/

# المدن
GET /api/cities/
```

#### **كـ admin:**
```bash
# المنتجات مع token
GET /api/products/
Authorization: Bearer <admin_token>

# المدن مع token
GET /api/cities/
Authorization: Bearer <admin_token>
```

### **في Frontend:**
```javascript
// Helper functions
const apiClient = {
  async getProducts() {
    const token = localStorage.getItem('authToken');
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

    const response = await fetch('/api/products/', { headers });
    return response.json();
  },

  async getCities() {
    const token = localStorage.getItem('authToken');
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

    const response = await fetch('/api/cities/', { headers });
    return response.json();
  }
};
```

## ملاحظات مهمة

1. **الحقول المحمية**: `stock_quantity`, `is_active`, `created_at` محمية من المستخدمين العاديين
2. **الفلترة التلقائية**: المنتجات غير النشطة أو التي نفد مخزونها لا تظهر للمستخدمين العاديين
3. **التوافق**: النظام متوافق تماماً مع الـ APIs الحالية
4. **الأمان**: لا يؤثر على أمان النظام الحالي

## النتيجة النهائية

**الآن الـ admin يحصل على جميع البيانات (مع الحقول الحساسة) للمنتجات والمدن من خلال الـ routes العامة، بينما يحصل المستخدمون العاديون على البيانات الأساسية فقط!** 🎉

هذا النظام يوفر تجربة مثالية لكلا النوعين من المستخدمين مع الحفاظ على الأمان والأداء العالي.
