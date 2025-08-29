-- إزالة جميع Triggers ودوال قاعدة البيانات - النظام النهائي بدون triggers
-- ===================================

-- إسقاط جميع triggers المرتبطة بالإحصائيات
DROP TRIGGER IF EXISTS orders_stats_insert ON orders;
DROP TRIGGER IF EXISTS orders_stats_update ON orders;
DROP TRIGGER IF EXISTS orders_stats_delete ON orders;
DROP TRIGGER IF EXISTS order_items_category_stats_insert ON order_items;
DROP TRIGGER IF EXISTS order_items_category_stats_update ON order_items;
DROP TRIGGER IF EXISTS order_items_category_stats_delete ON order_items;
DROP TRIGGER IF EXISTS products_stats_insert ON products;
DROP TRIGGER IF EXISTS products_stats_delete ON products;
DROP TRIGGER IF EXISTS categories_stats_insert ON categories;
DROP TRIGGER IF EXISTS categories_stats_delete ON categories;
DROP TRIGGER IF EXISTS cities_stats_insert ON cities;
DROP TRIGGER IF EXISTS cities_stats_delete ON cities;
DROP TRIGGER IF EXISTS admins_stats_insert ON admins;
DROP TRIGGER IF EXISTS admins_stats_delete ON admins;
DROP TRIGGER IF EXISTS orders_stats_optimized_insert ON orders;
DROP TRIGGER IF EXISTS orders_stats_optimized_update ON orders;
DROP TRIGGER IF EXISTS orders_stats_optimized_delete ON orders;
DROP TRIGGER IF EXISTS orders_category_stats_optimized ON orders;
DROP TRIGGER IF EXISTS products_stats_optimized_insert ON products;
DROP TRIGGER IF EXISTS products_stats_optimized_delete ON products;

-- إسقاط جميع الدوال المرتبطة بـ triggers
DROP FUNCTION IF EXISTS trigger_orders_stats() CASCADE;
DROP FUNCTION IF EXISTS trigger_orders_stats_enhanced() CASCADE;
DROP FUNCTION IF EXISTS trigger_orders_stats_batch() CASCADE;
DROP FUNCTION IF EXISTS trigger_orders_stats_optimized() CASCADE;
DROP FUNCTION IF EXISTS trigger_products_stats() CASCADE;
DROP FUNCTION IF EXISTS trigger_categories_stats() CASCADE;
DROP FUNCTION IF EXISTS trigger_cities_stats() CASCADE;
DROP FUNCTION IF EXISTS trigger_admins_stats() CASCADE;
DROP FUNCTION IF EXISTS trigger_products_stats_optimized() CASCADE;
DROP FUNCTION IF EXISTS update_category_stats_from_order_items() CASCADE;
DROP FUNCTION IF EXISTS update_category_stats_optimized() CASCADE;
DROP FUNCTION IF EXISTS update_top_products_stats(TEXT, DATE) CASCADE;
DROP FUNCTION IF EXISTS update_top_products_stats_batch() CASCADE;

-- إسقاط دوال batch processing
DROP TABLE IF EXISTS stats_updates_queue CASCADE;
DROP FUNCTION IF EXISTS process_stats_updates_batch() CASCADE;
DROP FUNCTION IF EXISTS cleanup_old_stats_updates(INTEGER) CASCADE;
DROP FUNCTION IF EXISTS schedule_batch_processing() CASCADE;

-- إسقاط دوال الإحصائيات المحسنة
DROP FUNCTION IF EXISTS update_statistic(TEXT, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS update_statistic_optimized(TEXT, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS update_aggregated_stats(TEXT, DATE, INTEGER, INTEGER, INTEGER, INTEGER, DECIMAL, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS update_aggregated_stats_optimized(TEXT, DATE, INTEGER, INTEGER, INTEGER, INTEGER, DECIMAL, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS update_dimensional_stats(TEXT, DATE, TEXT, UUID, INTEGER, DECIMAL) CASCADE;
DROP FUNCTION IF EXISTS update_dimensional_stats_optimized(TEXT, DATE, TEXT, UUID, INTEGER, DECIMAL) CASCADE;
DROP FUNCTION IF EXISTS get_monthly_sales_success() CASCADE;
DROP FUNCTION IF EXISTS get_monthly_sales_optimized() CASCADE;
DROP FUNCTION IF EXISTS recalculate_all_statistics() CASCADE;
DROP FUNCTION IF EXISTS update_today_top_products() CASCADE;
DROP FUNCTION IF EXISTS update_all_top_products() CASCADE;
DROP FUNCTION IF EXISTS cleanup_old_stats(DATE, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS get_quick_stats_cached() CASCADE;

-- إزالة indexes المحسنة غير المستخدمة
DROP INDEX IF EXISTS idx_stats_aggregated_period_date;
DROP INDEX IF EXISTS idx_stats_aggregated_date_only;
DROP INDEX IF EXISTS idx_stats_by_dim_lookup;
DROP INDEX IF EXISTS idx_stats_by_dim_city_today;
DROP INDEX IF EXISTS idx_orders_created_status;
DROP INDEX IF EXISTS idx_orders_city_date;
DROP INDEX IF EXISTS idx_order_items_product_lookup;

-- إنشاء indexes الأساسية فقط
CREATE INDEX IF NOT EXISTS idx_stats_period ON stats_aggregated(period_type, period_start);
CREATE INDEX IF NOT EXISTS idx_stats_by_dim ON stats_by_dim(period_type, period_start, dim_type, dim_id);

-- تحديث تعليق قاعدة البيانات
COMMENT ON DATABASE CURRENT_DATABASE IS 'Statistics updated manually in application code only, no triggers or stored procedures used';

-- تحديث تعليقات الجداول
COMMENT ON TABLE stats_aggregated IS 'إحصائيات مجمعة حسب الفترة الزمنية - تُحدث يدوياً في الكود فقط';
COMMENT ON TABLE stats_by_dim IS 'إحصائيات حسب البُعد (مدينة، فئة، إداري) - تُحدث يدوياً في الكود فقط';
COMMENT ON TABLE statistics IS 'إحصائيات عامة بسيطة - تُحدث يدوياً في الكود فقط';

-- التحقق من تنفيذ الإزالة بنجاح
DO $$
DECLARE
    trigger_count INTEGER;
    function_count INTEGER;
BEGIN
    -- فحص عدم وجود triggers
    SELECT COUNT(*) INTO trigger_count
    FROM information_schema.triggers
    WHERE event_object_table IN ('orders', 'products', 'categories', 'cities', 'admins', 'order_items')
    AND trigger_name LIKE '%stats%';

    -- فحص عدم وجود دوال
    SELECT COUNT(*) INTO function_count
    FROM information_schema.routines
    WHERE routine_name LIKE '%stats%'
    AND routine_name LIKE '%trigger%'
    AND routine_type = 'FUNCTION';

    IF trigger_count = 0 AND function_count = 0 THEN
        RAISE NOTICE '✅ SUCCESS: All triggers and statistics functions have been removed successfully!';
        RAISE NOTICE '✅ The system now operates without any database triggers or stored procedures.';
        RAISE NOTICE '✅ Statistics are updated manually through application code only.';
    ELSE
        RAISE WARNING '⚠️ WARNING: Some triggers or functions may still exist (% triggers, % functions)', trigger_count, function_count;
    END IF;
END $$;
