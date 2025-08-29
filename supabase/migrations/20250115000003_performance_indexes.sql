-- ===================================
-- فهارس محسنة للأداء العالي
-- ===================================

-- فهارس للجدول statistics (العدادات الأساسية)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_statistics_key_hash 
ON statistics USING hash (key);

-- فهارس محسنة للطلبات
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_status_created_date 
ON orders (status, DATE(created_at)) WHERE status IN ('pending', 'delivered');

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_delivered_date 
ON orders (DATE(created_at)) WHERE status = 'delivered';

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_city_status_date 
ON orders (city_id, status, DATE(created_at));

-- فهارس لعناصر الطلبات (للمنتجات الأكثر مبيعاً)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_order_items_product_date 
ON order_items (product_id, (SELECT DATE(created_at) FROM orders WHERE orders.id = order_items.order_id));

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_order_items_order_created 
ON order_items (order_id) INCLUDE (product_id, quantity, price);

-- فهارس للمنتجات (للاستعلامات السريعة)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_category_active 
ON products (category_id) WHERE deleted_at IS NULL;

-- فهارس محسنة للإحصائيات المجمعة
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stats_agg_type_date_desc 
ON stats_aggregated (period_type, period_start DESC) 
INCLUDE (new_orders, orders_delivered, sales_total);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stats_agg_current_month 
ON stats_aggregated (period_start) 
WHERE period_type = 'day' AND period_start >= DATE_TRUNC('month', CURRENT_DATE);

-- فهارس للإحصائيات البعدية
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stats_dim_city_current 
ON stats_by_dim (dim_id, period_start DESC) 
WHERE period_type = 'day' AND dim_type = 'city' AND period_start >= CURRENT_DATE - INTERVAL '7 days';

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stats_dim_category_sales 
ON stats_by_dim (dim_type, sales_total DESC, period_start DESC) 
WHERE dim_type = 'category' AND sales_total > 0;

-- فهارس للمدن والفئات (للـ JOINs السريعة)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_cities_name_active 
ON cities (name) WHERE deleted_at IS NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_categories_name_active 
ON categories (name) WHERE deleted_at IS NULL;

-- ===================================
-- إحصائيات الجداول المحدثة
-- ===================================

-- تحديث إحصائيات PostgreSQL للاستعلامات المحسنة
ANALYZE statistics;
ANALYZE stats_aggregated;
ANALYZE stats_by_dim;
ANALYZE orders;
ANALYZE order_items;
ANALYZE products;
ANALYZE cities;
ANALYZE categories;

-- ===================================
-- Views محسنة للاستعلامات الشائعة
-- ===================================

-- View للإحصائيات اليومية السريعة
CREATE OR REPLACE VIEW v_today_quick_stats AS
SELECT 
    COALESCE(sa.new_orders, 0) as today_orders,
    COALESCE(sa.orders_delivered, 0) as today_delivered,
    COALESCE(sa.sales_total, 0) as today_sales,
    COALESCE(sa.orders_cancelled, 0) as today_cancelled,
    COALESCE(sa.orders_returned, 0) as today_returned
FROM stats_aggregated sa
WHERE sa.period_type = 'day' AND sa.period_start = CURRENT_DATE;

-- View لأفضل المدن اليوم
CREATE OR REPLACE VIEW v_top_cities_today AS
SELECT 
    sbd.dim_id::uuid as city_id,
    c.name as city_name,
    COALESCE(sbd.orders_total, 0) as orders,
    COALESCE(sbd.sales_total, 0) as sales
FROM stats_by_dim sbd
JOIN cities c ON c.id = sbd.dim_id::uuid
WHERE sbd.period_type = 'day' 
  AND sbd.period_start = CURRENT_DATE
  AND sbd.dim_type = 'city'
  AND (sbd.orders_total > 0 OR sbd.sales_total > 0)
ORDER BY sbd.sales_total DESC, sbd.orders_total DESC;

-- View لأفضل الفئات اليوم
CREATE OR REPLACE VIEW v_top_categories_today AS
SELECT 
    sbd.dim_id::uuid as category_id,
    cat.name as category_name,
    COALESCE(sbd.sales_total, 0) as sales
FROM stats_by_dim sbd
JOIN categories cat ON cat.id = sbd.dim_id::uuid
WHERE sbd.period_type = 'day' 
  AND sbd.period_start = CURRENT_DATE
  AND sbd.dim_type = 'category'
  AND sbd.sales_total > 0
ORDER BY sbd.sales_total DESC;

-- View للاتجاهات الأسبوعية
CREATE OR REPLACE VIEW v_week_trends AS
SELECT 
    period_start as date,
    COALESCE(new_orders, 0) as orders,
    COALESCE(sales_total, 0) as sales,
    COALESCE(orders_delivered, 0) as delivered
FROM stats_aggregated 
WHERE period_type = 'day' 
  AND period_start >= CURRENT_DATE - INTERVAL '6 days'
  AND period_start <= CURRENT_DATE
ORDER BY period_start ASC;

-- ===================================
-- دوال محسنة للاستعلامات المتكررة
-- ===================================

-- دالة للحصول على الإحصائيات الأساسية بسرعة
CREATE OR REPLACE FUNCTION get_basic_stats_fast()
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT json_build_object(
        'orders_total', COALESCE((SELECT value FROM statistics WHERE key = 'orders_total'), 0),
        'orders_delivered_total', COALESCE((SELECT value FROM statistics WHERE key = 'orders_delivered_total'), 0),
        'products_total', COALESCE((SELECT value FROM statistics WHERE key = 'products_total'), 0),
        'categories_total', COALESCE((SELECT value FROM statistics WHERE key = 'categories_total'), 0),
        'cities_total', COALESCE((SELECT value FROM statistics WHERE key = 'cities_total'), 0),
        'admins_total', COALESCE((SELECT value FROM statistics WHERE key = 'admins_total'), 0)
    ) INTO result;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql STABLE;

-- دالة لأفضل المنتجات اليوم (محسنة)
CREATE OR REPLACE FUNCTION get_top_products_today_fast(p_limit INTEGER DEFAULT 10)
RETURNS TABLE(
    product_id UUID,
    product_name TEXT,
    orders_count BIGINT,
    sales_amount DECIMAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        oi.product_id,
        p.name as product_name,
        COUNT(*) as orders_count,
        SUM(oi.price * oi.quantity) as sales_amount
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    JOIN products p ON oi.product_id = p.id
    WHERE DATE(o.created_at) = CURRENT_DATE
      AND o.status = 'delivered'
    GROUP BY oi.product_id, p.name
    ORDER BY sales_amount DESC, orders_count DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE;

-- دالة للمقارنة مع الأمس
CREATE OR REPLACE FUNCTION get_growth_comparison_fast()
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    WITH today_stats AS (
        SELECT * FROM v_today_quick_stats
    ),
    yesterday_stats AS (
        SELECT 
            COALESCE(new_orders, 0) as yesterday_orders,
            COALESCE(sales_total, 0) as yesterday_sales,
            COALESCE(orders_delivered, 0) as yesterday_delivered
        FROM stats_aggregated 
        WHERE period_type = 'day' AND period_start = CURRENT_DATE - INTERVAL '1 day'
    )
    SELECT json_build_object(
        'orders_growth', CASE 
            WHEN y.yesterday_orders > 0 THEN 
                ROUND(((t.today_orders - y.yesterday_orders) * 100.0 / y.yesterday_orders), 2)
            ELSE 0 
        END,
        'sales_growth', CASE 
            WHEN y.yesterday_sales > 0 THEN 
                ROUND(((t.today_sales - y.yesterday_sales) * 100.0 / y.yesterday_sales), 2)
            ELSE 0 
        END,
        'delivered_growth', CASE 
            WHEN y.yesterday_delivered > 0 THEN 
                ROUND(((t.today_delivered - y.yesterday_delivered) * 100.0 / y.yesterday_delivered), 2)
            ELSE 0 
        END
    ) INTO result
    FROM today_stats t, yesterday_stats y;
    
    RETURN COALESCE(result, '{"orders_growth": 0, "sales_growth": 0, "delivered_growth": 0}'::json);
END;
$$ LANGUAGE plpgsql STABLE;

-- ===================================
-- إعدادات PostgreSQL للأداء
-- ===================================

-- تحسين إعدادات الاستعلامات
SET work_mem = '256MB';
SET shared_preload_libraries = 'pg_stat_statements';
SET track_activity_query_size = 2048;
SET log_min_duration_statement = 1000; -- تسجيل الاستعلامات البطيئة

-- ===================================
-- مهام الصيانة الدورية
-- ===================================

-- إنشاء دالة للصيانة الدورية
CREATE OR REPLACE FUNCTION maintenance_statistics_tables()
RETURNS TEXT AS $$
DECLARE
    result TEXT := '';
BEGIN
    -- تنظيف البيانات القديمة (أكثر من 90 يوم)
    DELETE FROM stats_aggregated 
    WHERE period_type = 'day' AND period_start < CURRENT_DATE - INTERVAL '90 days';
    
    DELETE FROM stats_by_dim 
    WHERE period_type = 'day' AND period_start < CURRENT_DATE - INTERVAL '90 days';
    
    -- إعادة بناء الفهارس
    REINDEX TABLE statistics;
    REINDEX TABLE stats_aggregated;
    REINDEX TABLE stats_by_dim;
    
    -- تحديث الإحصائيات
    ANALYZE statistics;
    ANALYZE stats_aggregated;
    ANALYZE stats_by_dim;
    
    -- تنظيف المساحة
    VACUUM ANALYZE statistics;
    VACUUM ANALYZE stats_aggregated;
    VACUUM ANALYZE stats_by_dim;
    
    result := 'Statistics tables maintenance completed successfully';
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;
