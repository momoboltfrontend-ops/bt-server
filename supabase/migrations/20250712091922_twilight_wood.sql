/*
  # E-commerce Backend Database Schema

  1. New Tables
    - `admins` - Administrator accounts with roles
    - `permissions` - Role-based access control for admins
    - `categories` - Product categories
    - `products` - Product catalog
    - `media` - Product media files (images/videos)
    - `orders` - Customer orders
    - `order_items` - Order line items
    - `activity_logs` - System activity logging

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated admin access
    - Secure session and permission management

  3. Features
    - UUID primary keys for all tables
    - Proper foreign key relationships
    - Input validation via CHECK constraints
    - Activity logging for audit trails
*/

-- 1. المسؤولون
CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('super_admin', 'admin')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. صلاحيات المسؤولين
CREATE TABLE IF NOT EXISTS permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES admins(id) ON DELETE CASCADE,
  table_name VARCHAR(50) NOT NULL,
  can_view BOOLEAN DEFAULT FALSE,
  can_add BOOLEAN DEFAULT FALSE,
  can_edit BOOLEAN DEFAULT FALSE,
  can_delete BOOLEAN DEFAULT FALSE,
  granted_by UUID REFERENCES admins(id),
  granted_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (admin_id, table_name)
);

-- 3. التصنيفات
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(150) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
  products_count int2 DEFAULT 0
);

-- 4. المنتجات
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  price DECIMAL(10, 2) NOT NULL,
  discount_price DECIMAL(10, 2),
  stock_quantity INTEGER DEFAULT 0 CHECK (stock_quantity >= 0),
  is_active BOOLEAN DEFAULT TRUE,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. الوسائط (صور وفيديوهات، مرتبطة بمنتجات)
CREATE TABLE IF NOT EXISTS media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  public_id VARCHAR(255) NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('image', 'video')),
  is_main BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. الطلبات
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name VARCHAR(100) NOT NULL,
  city_id UUID REFERENCES cities(id) ON DELETE SET NULL,
  phone_primary VARCHAR(20) NOT NULL,
  phone_secondary VARCHAR(20),

  -- update from "total_price" to >> "products_price"
  products_price DECIMAL(10, 2) NOT NULL,
  products_count INTEGER NOT NULL,
  -- update

  -- new
  delivery_fee DECIMAL(10,2) DEFAULT 0,
  delivered_at TIMESTAMPTZ DEFAULT NULL,
  -- new


  status VARCHAR(50) DEFAULT 'pending',

  created_at TIMESTAMPTZ DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ DEFAULT NULL
);
-- لتقليل التكاليف: اجمع أحداث داخل buffer وقلّل تردد worker إن أمكن.

-- 7. تفاصيل الطلب
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price DECIMAL(10, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS cities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  delivery_price DECIMAL(10, 2) NOT NULL CHECK (delivery_price >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW()
);


-- 8. سجل الأنشطة
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES admins(id),
  event_type VARCHAR(50) NOT NULL CHECK (
    event_type IN ('create', 'update', 'delete', 'login', 'logout')
  ),
  table_name VARCHAR(50),
  record_id UUID,
  old_values JSONB,
  new_values JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- الجداول التالية تم حذفها لأن الإحصائيات تُحسب مباشرة من قاعدة البيانات
-- statistics - تم حذفها
-- stats_aggregated - تم حذفها
-- stats_by_dim - تم حذفها


-- Enable RLS
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE media ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE cities ENABLE ROW LEVEL SECURITY;
-- RLS للجداول المحذوفة تم إزالتها
-- ALTER TABLE stats_aggregated ENABLE ROW LEVEL SECURITY; -- محذوف
-- ALTER TABLE stats_by_dim ENABLE ROW LEVEL SECURITY; -- محذوف


-- Create policies for admin access
CREATE POLICY "Admins can read all admin data"
  ON admins
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage permissions"
  ON permissions
  FOR ALL
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage categories"
  ON categories
  FOR ALL
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage products"
  ON products
  FOR ALL
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage media"
  ON media
  FOR ALL
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage orders"
  ON orders
  FOR ALL
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage order items"
  ON order_items
  FOR ALL
  TO authenticated
  USING (true);

CREATE POLICY "Admins can view activity logs"
  ON activity_logs
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage cities"
  ON cities
  FOR ALL
  TO authenticated
  USING (true);

-- Policies للجداول المحذوفة تم إزالتها
-- CREATE POLICY "Admins can read all stats" ON stats_aggregated ... -- محذوف
-- CREATE POLICY "Admins can manage stats" ON stats_aggregated ... -- محذوف
-- CREATE POLICY "Admins can view stats_by_dim" ON stats_by_dim ... -- محذوف
-- CREATE POLICY "Admins can manage stats_by_dim" ON stats_by_dim ... -- محذوف

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_admins_email ON admins(email);
CREATE INDEX IF NOT EXISTS idx_permissions_admin_id ON permissions(admin_id);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_media_product_id ON media(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE INDEX IF NOT EXISTS idx_activity_logs_admin_id ON activity_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_city_id ON orders(city_id);

-- Indexes للجداول المحذوفة تم إزالتها
-- CREATE INDEX IF NOT EXISTS idx_stats_period ON stats_aggregated ... -- محذوف
-- CREATE INDEX IF NOT EXISTS idx_stats_by_dim ON stats_by_dim ... -- محذوف


FUNCTION : 

CREATE OR REPLACE FUNCTION get_monthly_sales_success()
RETURNS numeric AS $$
BEGIN
  RETURN (
    SELECT COALESCE(SUM(total_price), 0)
    FROM orders
    WHERE status = 'success'
      AND created_at >= date_trunc('month', CURRENT_DATE)
      AND created_at < date_trunc('month', CURRENT_DATE + INTERVAL '1 month')
  );
END;
$$ LANGUAGE plpgsql STABLE;
