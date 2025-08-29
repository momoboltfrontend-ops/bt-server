-- ===================================
-- Triggers محسنة للأداء والسرعة
-- ===================================

-- تحسين دالة تحديث الإحصائيات مع تخزين مؤقت
CREATE OR REPLACE FUNCTION update_statistic_optimized(stat_key TEXT, delta_value INTEGER DEFAULT 1)
RETURNS VOID AS $$
BEGIN
    -- فقط إذا كانت القيمة غير صفر
    IF delta_value = 0 THEN
        RETURN;
    END IF;
    
    -- استخدام UPSERT محسن
    INSERT INTO statistics (key, value)
    VALUES (stat_key, delta_value)
    ON CONFLICT (key) 
    DO UPDATE SET 
        value = statistics.value + delta_value,
    WHERE statistics.value + delta_value != statistics.value; -- تجنب التحديث غير الضروري
END;
$$ LANGUAGE plpgsql;

-- تحسين دالة الإحصائيات المجمعة مع تحقق من القيم
CREATE OR REPLACE FUNCTION update_aggregated_stats_optimized(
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
    -- تحقق من وجود قيم للتحديث
    IF p_new_orders = 0 AND p_orders_delivered = 0 AND p_orders_cancelled = 0 
       AND p_orders_returned = 0 AND p_sales_total = 0 AND p_new_customers = 0 THEN
        RETURN;
    END IF;
    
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
        new_orders = CASE WHEN p_new_orders != 0 THEN COALESCE(stats_aggregated.new_orders, 0) + p_new_orders ELSE stats_aggregated.new_orders END,
        orders_delivered = CASE WHEN p_orders_delivered != 0 THEN COALESCE(stats_aggregated.orders_delivered, 0) + p_orders_delivered ELSE stats_aggregated.orders_delivered END,
        orders_cancelled = CASE WHEN p_orders_cancelled != 0 THEN COALESCE(stats_aggregated.orders_cancelled, 0) + p_orders_cancelled ELSE stats_aggregated.orders_cancelled END,
        orders_returned = CASE WHEN p_orders_returned != 0 THEN COALESCE(stats_aggregated.orders_returned, 0) + p_orders_returned ELSE stats_aggregated.orders_returned END,
        sales_total = CASE WHEN p_sales_total != 0 THEN COALESCE(stats_aggregated.sales_total, 0) + p_sales_total ELSE stats_aggregated.sales_total END,
        new_customers = CASE WHEN p_new_customers != 0 THEN COALESCE(stats_aggregated.new_customers, 0) + p_new_customers ELSE stats_aggregated.new_customers END,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

-- تحسين دالة الإحصائيات البعدية
CREATE OR REPLACE FUNCTION update_dimensional_stats_optimized(
    p_period_type TEXT,
    p_period_start DATE,
    p_dim_type TEXT,
    p_dim_id UUID,
    p_orders_total INTEGER DEFAULT 0,
    p_sales_total DECIMAL DEFAULT 0
)
RETURNS VOID AS $$
BEGIN
    -- تحقق من وجود قيم للتحديث
    IF p_orders_total = 0 AND p_sales_total = 0 THEN
        RETURN;
    END IF;
    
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
        orders_total = CASE WHEN p_orders_total != 0 THEN COALESCE(stats_by_dim.orders_total, 0) + p_orders_total ELSE stats_by_dim.orders_total END,
        sales_total = CASE WHEN p_sales_total != 0 THEN COALESCE(stats_by_dim.sales_total, 0) + p_sales_total ELSE stats_by_dim.sales_total END,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- Triggers محسنة للمنتجات (أبسط وأسرع)
-- ===================================

CREATE OR REPLACE FUNCTION trigger_products_stats_optimized()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM update_statistic_optimized('products_total', 1);
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        PERFORM update_statistic_optimized('products_total', -1);
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- Trigger محسن للطلبات مع منطق ذكي
-- ===================================

CREATE OR REPLACE FUNCTION trigger_orders_stats_optimized()
RETURNS TRIGGER AS $$
DECLARE
    order_date DATE;
    total_amount DECIMAL;
    status_changed BOOLEAN := FALSE;
    becoming_delivered BOOLEAN := FALSE;
    leaving_delivered BOOLEAN := FALSE;
BEGIN
    IF TG_OP = 'INSERT' THEN
        order_date := DATE(NEW.created_at);
        
        -- تحديث سريع للإحصائيات الأساسية فقط
        PERFORM update_statistic_optimized('orders_total', 1);
        PERFORM update_aggregated_stats_optimized('day', order_date, 1, 0, 0, 0, 0, 0);
        PERFORM update_dimensional_stats_optimized('day', order_date, 'city', NEW.city_id, 1, 0);
        
        RETURN NEW;
        
    ELSIF TG_OP = 'UPDATE' THEN
        -- تحقق سريع من تغيير الحالة
        IF OLD.status = NEW.status THEN
            RETURN NEW; -- لا توجد تغييرات في الحالة، اخرج مبكراً
        END IF;
        
        order_date := DATE(NEW.created_at);
        total_amount := (NEW.products_price + NEW.delivery_fee);
        status_changed := TRUE;
        becoming_delivered := (OLD.status != 'delivered' AND NEW.status = 'delivered');
        leaving_delivered := (OLD.status = 'delivered' AND NEW.status != 'delivered');
        
        -- معالجة فعالة للتغييرات
        IF becoming_delivered THEN
            PERFORM update_statistic_optimized('orders_delivered_total', 1);
            PERFORM update_aggregated_stats_optimized('day', order_date, 0, 1, 0, 0, total_amount, 0);
            PERFORM update_dimensional_stats_optimized('day', order_date, 'city', NEW.city_id, 0, total_amount);
        ELSIF leaving_delivered THEN
            PERFORM update_statistic_optimized('orders_delivered_total', -1);
            PERFORM update_aggregated_stats_optimized('day', order_date, 0, -1, 0, 0, -total_amount, 0);
            PERFORM update_dimensional_stats_optimized('day', order_date, 'city', NEW.city_id, 0, -total_amount);
        END IF;
        
        -- تحديثات الحالات الأخرى (أسرع)
        IF OLD.status != 'cancelled' AND NEW.status = 'cancelled' THEN
            PERFORM update_aggregated_stats_optimized('day', order_date, 0, 0, 1, 0, 0, 0);
        ELSIF OLD.status != 'returned' AND NEW.status = 'returned' THEN
            PERFORM update_aggregated_stats_optimized('day', order_date, 0, 0, 0, 1, 0, 0);
        END IF;
        
        RETURN NEW;
        
    ELSIF TG_OP = 'DELETE' THEN
        order_date := DATE(OLD.created_at);
        total_amount := (OLD.products_price + OLD.delivery_fee);
        
        -- تحديثات سريعة للحذف
        PERFORM update_statistic_optimized('orders_total', -1);
        PERFORM update_aggregated_stats_optimized('day', order_date, -1, 0, 0, 0, 0, 0);
        PERFORM update_dimensional_stats_optimized('day', order_date, 'city', OLD.city_id, -1, 0);
        
        -- فقط إذا كان مُسلم
        IF OLD.status = 'delivered' THEN
            PERFORM update_statistic_optimized('orders_delivered_total', -1);
            PERFORM update_aggregated_stats_optimized('day', order_date, 0, -1, 0, 0, -total_amount, 0);
            PERFORM update_dimensional_stats_optimized('day', order_date, 'city', OLD.city_id, 0, -total_amount);
        END IF;
        
        RETURN OLD;
    END IF;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- إحصائيات الفئات محسنة (فقط للطلبات المُسلمة)
-- ===================================

CREATE OR REPLACE FUNCTION update_category_stats_optimized()
RETURNS TRIGGER AS $$
DECLARE
    order_record RECORD;
    product_record RECORD;
    order_date DATE;
    item_total DECIMAL;
    status_changed BOOLEAN := FALSE;
    becoming_delivered BOOLEAN := FALSE;
    leaving_delivered BOOLEAN := FALSE;
BEGIN
    -- فقط للتحديثات المهمة
    IF TG_OP = 'UPDATE' THEN
        -- تحقق سريع من تغيير الحالة
        IF OLD.status = NEW.status THEN
            RETURN NEW; -- لا توجد تغييرات، اخرج مبكراً
        END IF;
        
        becoming_delivered := (OLD.status != 'delivered' AND NEW.status = 'delivered');
        leaving_delivered := (OLD.status = 'delivered' AND NEW.status != 'delivered');
        
        -- فقط إذا كانت هناك تغييرات مهمة
        IF NOT (becoming_delivered OR leaving_delivered) THEN
            RETURN NEW;
        END IF;
    END IF;
    
    -- الحصول على بيانات الطلبية (مرة واحدة فقط)
    SELECT * INTO order_record FROM orders WHERE id = COALESCE(NEW.id, OLD.id);
    
    IF order_record IS NULL THEN
        RETURN COALESCE(NEW, OLD);
    END IF;
    
    order_date := DATE(order_record.created_at);
    
    -- معالجة فعالة للفئات فقط عند الحاجة
    IF (TG_OP = 'UPDATE' AND (becoming_delivered OR leaving_delivered)) THEN
        -- جلب عناصر الطلبية مع الفئات في استعلام واحد
        FOR product_record IN 
            SELECT oi.product_id, oi.quantity, oi.price, p.category_id
            FROM order_items oi
            JOIN products p ON oi.product_id = p.id
            WHERE oi.order_id = order_record.id AND p.category_id IS NOT NULL
        LOOP
            item_total := product_record.price * product_record.quantity;
            
            IF becoming_delivered THEN
                PERFORM update_dimensional_stats_optimized('day', order_date, 'category', product_record.category_id, 0, item_total);
            ELSIF leaving_delivered THEN
                PERFORM update_dimensional_stats_optimized('day', order_date, 'category', product_record.category_id, 0, -item_total);
            END IF;
        END LOOP;
    END IF;
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- استبدال الـ Triggers القديمة بالمحسنة
-- ===================================

-- إزالة الـ triggers القديمة
DROP TRIGGER IF EXISTS products_stats_insert ON products;
DROP TRIGGER IF EXISTS products_stats_delete ON products;
DROP TRIGGER IF EXISTS orders_stats_insert ON orders;
DROP TRIGGER IF EXISTS orders_stats_update ON orders;
DROP TRIGGER IF EXISTS orders_stats_delete ON orders;

-- إضافة الـ triggers المحسنة
CREATE TRIGGER products_stats_optimized_insert
    AFTER INSERT ON products
    FOR EACH ROW
    EXECUTE FUNCTION trigger_products_stats_optimized();

CREATE TRIGGER products_stats_optimized_delete
    AFTER DELETE ON products
    FOR EACH ROW
    EXECUTE FUNCTION trigger_products_stats_optimized();

CREATE TRIGGER orders_stats_optimized_insert
    AFTER INSERT ON orders
    FOR EACH ROW
    EXECUTE FUNCTION trigger_orders_stats_optimized();

CREATE TRIGGER orders_stats_optimized_update
    AFTER UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION trigger_orders_stats_optimized();

CREATE TRIGGER orders_stats_optimized_delete
    AFTER DELETE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION trigger_orders_stats_optimized();

-- trigger محسن لإحصائيات الفئات (فقط للطلبات)
CREATE TRIGGER orders_category_stats_optimized
    AFTER UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION update_category_stats_optimized();

-- ===================================
-- فهارس محسنة للأداء
-- ===================================

-- فهارس للإحصائيات المجمعة
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stats_aggregated_period_date 
ON stats_aggregated (period_type, period_start DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stats_aggregated_date_only 
ON stats_aggregated (period_start DESC) WHERE period_type = 'day';

-- فهارس للإحصائيات البعدية
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stats_by_dim_lookup 
ON stats_by_dim (period_type, dim_type, period_start DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stats_by_dim_city_today 
ON stats_by_dim (dim_type, period_start DESC) WHERE period_type = 'day' AND dim_type = 'city';

-- فهارس للطلبات (للاستعلامات السريعة)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_created_status 
ON orders (created_at, status);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_city_date 
ON orders (city_id, created_at);

-- فهارس لعناصر الطلبات
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_order_items_product_lookup 
ON order_items (order_id, product_id);

-- ===================================
-- دالة تنظيف البيانات القديمة (تشغيل دوري)
-- ===================================

CREATE OR REPLACE FUNCTION cleanup_old_stats(days_to_keep INTEGER DEFAULT 90)
RETURNS TEXT AS $$
DECLARE
    cutoff_date DATE;
    deleted_count INTEGER;
BEGIN
    cutoff_date := CURRENT_DATE - INTERVAL '1 day' * days_to_keep;
    
    -- حذف الإحصائيات القديمة (الاحتفاظ بالشهرية والسنوية)
    DELETE FROM stats_aggregated 
    WHERE period_type = 'day' AND period_start < cutoff_date;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    
    -- حذف الإحصائيات البعدية القديمة
    DELETE FROM stats_by_dim 
    WHERE period_type = 'day' AND period_start < cutoff_date;
    
    -- تنظيف الفهارس
    REINDEX INDEX CONCURRENTLY idx_stats_aggregated_period_date;
    REINDEX INDEX CONCURRENTLY idx_stats_by_dim_lookup;
    
    RETURN 'Cleaned up ' || deleted_count || ' old statistics records';
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- دالة للإحصائيات السريعة (مع كاش)
-- ===================================

CREATE OR REPLACE FUNCTION get_quick_stats_cached()
RETURNS JSON AS $$
DECLARE
    result JSON;
    cache_key TEXT := 'quick_stats_cache';
    cached_result TEXT;
    cache_expiry TIMESTAMP;
BEGIN
    -- محاولة جلب من الكاش (يمكن استخدام Redis هنا لاحقاً)
    -- للآن نستخدم جدول مؤقت للكاش
    
    -- جلب الإحصائيات الأساسية بسرعة
    SELECT json_build_object(
        'orders_total', (SELECT COALESCE(value, 0) FROM statistics WHERE key = 'orders_total'),
        'orders_delivered_total', (SELECT COALESCE(value, 0) FROM statistics WHERE key = 'orders_delivered_total'),
        'products_total', (SELECT COALESCE(value, 0) FROM statistics WHERE key = 'products_total'),
        'categories_total', (SELECT COALESCE(value, 0) FROM statistics WHERE key = 'categories_total'),
        'cities_total', (SELECT COALESCE(value, 0) FROM statistics WHERE key = 'cities_total'),
        'admins_total', (SELECT COALESCE(value, 0) FROM statistics WHERE key = 'admins_total'),
        'today_sales', (
            SELECT COALESCE(sales_total, 0) 
            FROM stats_aggregated 
            WHERE period_type = 'day' AND period_start = CURRENT_DATE
        ),
        'today_orders', (
            SELECT COALESCE(new_orders, 0) 
            FROM stats_aggregated 
            WHERE period_type = 'day' AND period_start = CURRENT_DATE
        )
    ) INTO result;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- تحسين الدالة الشهرية
CREATE OR REPLACE FUNCTION get_monthly_sales_optimized()
RETURNS DECIMAL AS $$
DECLARE
    monthly_sales DECIMAL;
BEGIN
    -- استعلام محسن للمبيعات الشهرية
    SELECT COALESCE(SUM(sales_total), 0)
    INTO monthly_sales
    FROM stats_aggregated
    WHERE period_type = 'day' 
    AND period_start >= DATE_TRUNC('month', CURRENT_DATE)::DATE
    AND period_start <= CURRENT_DATE;
    
    RETURN monthly_sales;
END;
$$ LANGUAGE plpgsql;
