-- ===================================
-- إنشاء Triggers للإحصائيات التلقائية
-- ===================================

-- دالة لتحديث إحصائية معينة
CREATE OR REPLACE FUNCTION update_statistic(stat_key TEXT, delta_value INTEGER DEFAULT 1)
RETURNS VOID AS $$
BEGIN
    INSERT INTO statistics (key, value)
    VALUES (stat_key, delta_value)
    ON CONFLICT (key) 
    DO UPDATE SET 
        value = statistics.value + delta_value;
END;
$$ LANGUAGE plpgsql;

-- دالة لتحديث إحصائيات الطلبات المجمعة
CREATE OR REPLACE FUNCTION update_aggregated_stats(
    p_period_type TEXT,
    p_period_start DATE,
    p_new_orders INTEGER DEFAULT 0,
    p_orders_delivered INTEGER DEFAULT 0,
    p_orders_cancelled INTEGER DEFAULT 0,
    p_orders_returned INTEGER DEFAULT 0,
    p_sales_total DECIMAL DEFAULT 0,
    p_new_customers INTEGER DEFAULT 0
)
RETURNS VOID AS $$
BEGIN
    INSERT INTO stats_aggregated (
        period_type, period_start, 
        new_orders, orders_delivered, orders_cancelled, orders_returned,
        sales_total, new_customers,
        created_at, updated_at
    )
    VALUES (
        p_period_type, p_period_start,
        p_new_orders, p_orders_delivered, p_orders_cancelled, p_orders_returned,
        p_sales_total, p_new_customers,
        NOW(), NOW()
    )
    ON CONFLICT (period_type, period_start)
    DO UPDATE SET
        new_orders = COALESCE(stats_aggregated.new_orders, 0) + p_new_orders,
        orders_delivered = COALESCE(stats_aggregated.orders_delivered, 0) + p_orders_delivered,
        orders_cancelled = COALESCE(stats_aggregated.orders_cancelled, 0) + p_orders_cancelled,
        orders_returned = COALESCE(stats_aggregated.orders_returned, 0) + p_orders_returned,
        sales_total = COALESCE(stats_aggregated.sales_total, 0) + p_sales_total,
        new_customers = COALESCE(stats_aggregated.new_customers, 0) + p_new_customers,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

-- دالة لتحديث إحصائيات البُعد (المدن، الفئات، الإداريين)
CREATE OR REPLACE FUNCTION update_dimensional_stats(
    p_period_type TEXT,
    p_period_start DATE,
    p_dim_type TEXT,
    p_dim_id UUID,
    p_orders_total INTEGER DEFAULT 0,
    p_sales_total DECIMAL DEFAULT 0
)
RETURNS VOID AS $$
BEGIN
    INSERT INTO stats_by_dim (
        period_type, period_start, dim_type, dim_id,
        orders_total, sales_total,
        created_at, updated_at
    )
    VALUES (
        p_period_type, p_period_start, p_dim_type, p_dim_id,
        p_orders_total, p_sales_total,
        NOW(), NOW()
    )
    ON CONFLICT (period_type, period_start, dim_type, dim_id)
    DO UPDATE SET
        orders_total = COALESCE(stats_by_dim.orders_total, 0) + p_orders_total,
        sales_total = COALESCE(stats_by_dim.sales_total, 0) + p_sales_total,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

-- ===========================================
-- Triggers للمنتجات
-- ===========================================

-- دالة trigger للمنتجات
CREATE OR REPLACE FUNCTION trigger_products_stats()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        -- زيادة عدد المنتجات
        PERFORM update_statistic('products_total', 1);
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        -- تقليل عدد المنتجات
        PERFORM update_statistic('products_total', -1);
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- إنشاء triggers للمنتجات
DROP TRIGGER IF EXISTS products_stats_insert ON products;
DROP TRIGGER IF EXISTS products_stats_delete ON products;

CREATE TRIGGER products_stats_insert
    AFTER INSERT ON products
    FOR EACH ROW
    EXECUTE FUNCTION trigger_products_stats();

CREATE TRIGGER products_stats_delete
    AFTER DELETE ON products
    FOR EACH ROW
    EXECUTE FUNCTION trigger_products_stats();

-- ===========================================
-- Triggers للفئات
-- ===========================================

-- دالة trigger للفئات
CREATE OR REPLACE FUNCTION trigger_categories_stats()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM update_statistic('categories_total', 1);
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        PERFORM update_statistic('categories_total', -1);
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- إنشاء triggers للفئات
DROP TRIGGER IF EXISTS categories_stats_insert ON categories;
DROP TRIGGER IF EXISTS categories_stats_delete ON categories;

CREATE TRIGGER categories_stats_insert
    AFTER INSERT ON categories
    FOR EACH ROW
    EXECUTE FUNCTION trigger_categories_stats();

CREATE TRIGGER categories_stats_delete
    AFTER DELETE ON categories
    FOR EACH ROW
    EXECUTE FUNCTION trigger_categories_stats();

-- ===========================================
-- Triggers للمدن
-- ===========================================

-- دالة trigger للمدن
CREATE OR REPLACE FUNCTION trigger_cities_stats()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM update_statistic('cities_total', 1);
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        PERFORM update_statistic('cities_total', -1);
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- إنشاء triggers للمدن
DROP TRIGGER IF EXISTS cities_stats_insert ON cities;
DROP TRIGGER IF EXISTS cities_stats_delete ON cities;

CREATE TRIGGER cities_stats_insert
    AFTER INSERT ON cities
    FOR EACH ROW
    EXECUTE FUNCTION trigger_cities_stats();

CREATE TRIGGER cities_stats_delete
    AFTER DELETE ON cities
    FOR EACH ROW
    EXECUTE FUNCTION trigger_cities_stats();

-- ===========================================
-- Triggers للإداريين
-- ===========================================

-- دالة trigger للإداريين
CREATE OR REPLACE FUNCTION trigger_admins_stats()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM update_statistic('admins_total', 1);
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        PERFORM update_statistic('admins_total', -1);
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- إنشاء triggers للإداريين
DROP TRIGGER IF EXISTS admins_stats_insert ON admins;
DROP TRIGGER IF EXISTS admins_stats_delete ON admins;

CREATE TRIGGER admins_stats_insert
    AFTER INSERT ON admins
    FOR EACH ROW
    EXECUTE FUNCTION trigger_admins_stats();

CREATE TRIGGER admins_stats_delete
    AFTER DELETE ON admins
    FOR EACH ROW
    EXECUTE FUNCTION trigger_admins_stats();

-- ===========================================
-- Triggers للطلبات - الأكثر تعقيداً
-- ===========================================

-- دالة trigger للطلبات
CREATE OR REPLACE FUNCTION trigger_orders_stats()
RETURNS TRIGGER AS $$
DECLARE
    order_date DATE;
    total_amount DECIMAL;
BEGIN
    IF TG_OP = 'INSERT' THEN
        order_date := DATE(NEW.created_at);
        
        -- تحديث إحصائيات الطلبات الجديدة
        PERFORM update_statistic('orders_total', 1);
        PERFORM update_aggregated_stats('day', order_date, 1, 0, 0, 0, 0, 0);
        PERFORM update_dimensional_stats('day', order_date, 'city', NEW.city_id, 1, 0);
        
        RETURN NEW;
        
    ELSIF TG_OP = 'UPDATE' THEN
        order_date := DATE(NEW.created_at);
        total_amount := (NEW.products_price + NEW.delivery_fee);
        
        -- إذا تغيرت الحالة من غير delivered إلى delivered
        IF OLD.status != 'delivered' AND NEW.status = 'delivered' THEN
            PERFORM update_statistic('orders_delivered_total', 1);
            PERFORM update_aggregated_stats('day', order_date, 0, 1, 0, 0, total_amount, 0);
            PERFORM update_dimensional_stats('day', order_date, 'city', NEW.city_id, 0, total_amount);
        END IF;
        
        -- إذا تغيرت الحالة من delivered إلى غير delivered
        IF OLD.status = 'delivered' AND NEW.status != 'delivered' THEN
            PERFORM update_statistic('orders_delivered_total', -1);
            PERFORM update_aggregated_stats('day', order_date, 0, -1, 0, 0, -total_amount, 0);
            PERFORM update_dimensional_stats('day', order_date, 'city', NEW.city_id, 0, -total_amount);
        END IF;
        
        -- إذا تغيرت الحالة إلى cancelled
        IF OLD.status != 'cancelled' AND NEW.status = 'cancelled' THEN
            PERFORM update_aggregated_stats('day', order_date, 0, 0, 1, 0, 0, 0);
        END IF;
        
        -- إذا تغيرت الحالة إلى returned
        IF OLD.status != 'returned' AND NEW.status = 'returned' THEN
            PERFORM update_aggregated_stats('day', order_date, 0, 0, 0, 1, 0, 0);
        END IF;
        
        RETURN NEW;
        
    ELSIF TG_OP = 'DELETE' THEN
        order_date := DATE(OLD.created_at);
        total_amount := (OLD.products_price + OLD.delivery_fee);
        
        -- تقليل العدد الكلي للطلبات
        PERFORM update_statistic('orders_total', -1);
        PERFORM update_aggregated_stats('day', order_date, -1, 0, 0, 0, 0, 0);
        PERFORM update_dimensional_stats('day', order_date, 'city', OLD.city_id, -1, 0);
        
        -- إذا كان الطلب مُسلم، قلل من إحصائيات التسليم
        IF OLD.status = 'delivered' THEN
            PERFORM update_statistic('orders_delivered_total', -1);
            PERFORM update_aggregated_stats('day', order_date, 0, -1, 0, 0, -total_amount, 0);
            PERFORM update_dimensional_stats('day', order_date, 'city', OLD.city_id, 0, -total_amount);
        END IF;
        
        RETURN OLD;
    END IF;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- إنشاء triggers للطلبات
DROP TRIGGER IF EXISTS orders_stats_insert ON orders;
DROP TRIGGER IF EXISTS orders_stats_update ON orders;
DROP TRIGGER IF EXISTS orders_stats_delete ON orders;

CREATE TRIGGER orders_stats_insert
    AFTER INSERT ON orders
    FOR EACH ROW
    EXECUTE FUNCTION trigger_orders_stats();

CREATE TRIGGER orders_stats_update
    AFTER UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION trigger_orders_stats();

CREATE TRIGGER orders_stats_delete
    AFTER DELETE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION trigger_orders_stats();

-- ===========================================
-- دوال مساعدة للإحصائيات
-- ===========================================

-- دالة لحساب المبيعات الشهرية
CREATE OR REPLACE FUNCTION get_monthly_sales_success()
RETURNS DECIMAL AS $$
DECLARE
    current_month_start DATE;
    monthly_sales DECIMAL;
BEGIN
    current_month_start := DATE_TRUNC('month', CURRENT_DATE)::DATE;
    
    SELECT COALESCE(SUM(sales_total), 0)
    INTO monthly_sales
    FROM stats_aggregated
    WHERE period_type = 'day' 
    AND period_start >= current_month_start
    AND period_start < (current_month_start + INTERVAL '1 month')::DATE;
    
    RETURN monthly_sales;
END;
$$ LANGUAGE plpgsql;

-- دالة لإعادة حساب جميع الإحصائيات (للاستخدام عند الحاجة)
CREATE OR REPLACE FUNCTION recalculate_all_statistics()
RETURNS TEXT AS $$
DECLARE
    products_count INTEGER;
    categories_count INTEGER;
    cities_count INTEGER;
    admins_count INTEGER;
    orders_count INTEGER;
    delivered_count INTEGER;
BEGIN
    -- حساب العدادات الأساسية
    SELECT COUNT(*) INTO products_count FROM products;
    SELECT COUNT(*) INTO categories_count FROM categories;
    SELECT COUNT(*) INTO cities_count FROM cities;
    SELECT COUNT(*) INTO admins_count FROM admins;
    SELECT COUNT(*) INTO orders_count FROM orders;
    SELECT COUNT(*) INTO delivered_count FROM orders WHERE status = 'delivered';
    
    -- تحديث جدول الإحصائيات
    INSERT INTO statistics (key, value) VALUES
        ('products_total', products_count),
        ('categories_total', categories_count),
        ('cities_total', cities_count),
        ('admins_total', admins_count),
        ('orders_total', orders_count),
        ('orders_delivered_total', delivered_count)
    ON CONFLICT (key) 
    DO UPDATE SET 
        value = EXCLUDED.value;
    
    RETURN 'Statistics recalculated successfully';
END;
$$ LANGUAGE plpgsql;

-- تشغيل إعادة الحساب لأول مرة
SELECT recalculate_all_statistics();
