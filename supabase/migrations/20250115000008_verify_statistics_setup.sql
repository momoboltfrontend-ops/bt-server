-- التحقق من إعداد الإحصائيات والتأكد من توافقها
-- ===================================

-- التحقق من وجود الجداول المطلوبة
DO $$
BEGIN
    -- فحص جدول stats_aggregated
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_name = 'stats_aggregated'
    ) THEN
        RAISE EXCEPTION 'Table stats_aggregated does not exist!';
    END IF;

    -- فحص جدول stats_by_dim
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_name = 'stats_by_dim'
    ) THEN
        RAISE EXCEPTION 'Table stats_by_dim does not exist!';
    END IF;

    -- فحص جدول statistics
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_name = 'statistics'
    ) THEN
        RAISE EXCEPTION 'Table statistics does not exist!';
    END IF;

    RAISE NOTICE 'All statistics tables exist ✓';
END $$;

-- التحقق من الأعمدة المطلوبة في stats_aggregated
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'stats_aggregated'
        AND column_name = 'top_products'
    ) THEN
        ALTER TABLE stats_aggregated ADD COLUMN top_products JSONB DEFAULT '[]'::jsonb;
        RAISE NOTICE 'Added top_products column to stats_aggregated ✓';
    END IF;
END $$;

-- إنشاء indexes إذا لم تكن موجودة
CREATE INDEX IF NOT EXISTS idx_stats_aggregated_period
ON stats_aggregated(period_type, period_start);

CREATE INDEX IF NOT EXISTS idx_stats_by_dim_lookup
ON stats_by_dim(period_type, period_start, dim_type, dim_id);

-- التحقق من عدم وجود triggers (للتأكد من أننا نعمل بدون triggers)
DO $$
DECLARE
    trigger_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO trigger_count
    FROM information_schema.triggers
    WHERE event_object_table = 'orders'
    AND trigger_name LIKE '%stats%';

    IF trigger_count > 0 THEN
        RAISE WARNING 'Found % statistics triggers on orders table. Manual statistics updates should be used instead.', trigger_count;
    ELSE
        RAISE NOTICE 'No statistics triggers found on orders table ✓';
    END IF;
END $$;

-- إدراج بيانات تجريبية للاختبار
INSERT INTO stats_aggregated (
    period_type, period_start, new_orders, orders_delivered, sales_total
) VALUES (
    'day', CURRENT_DATE, 0, 0, 0.00
) ON CONFLICT (period_type, period_start) DO NOTHING;

INSERT INTO stats_by_dim (
    period_type, period_start, dim_type, dim_id, orders_total, sales_total
) VALUES (
    'day', CURRENT_DATE, 'city', '550e8400-e29b-41d4-a716-446655440000', 0, 0.00
) ON CONFLICT (period_type, period_start, dim_type, dim_id) DO NOTHING;

-- إضافة تعليقات على الجداول
COMMENT ON TABLE stats_aggregated IS 'إحصائيات مجمعة حسب الفترة الزمنية - تُحدث يدوياً في الكود';
COMMENT ON TABLE stats_by_dim IS 'إحصائيات حسب البُعد (مدينة، فئة، إداري) - تُحدث يدوياً في الكود';
COMMENT ON TABLE statistics IS 'إحصائيات عامة بسيطة - تُحدث يدوياً في الكود';

-- إضافة بيانات تجريبية للاختبار
INSERT INTO statistics (key, value) VALUES
    ('orders_total', 0),
    ('orders_delivered_total', 0),
    ('total_sales', 0)
ON CONFLICT (key) DO NOTHING;

-- رسالة تأكيد
DO $$
BEGIN
    RAISE NOTICE 'Statistics system verification completed successfully ✓';
    RAISE NOTICE 'System is configured for manual statistics updates (no triggers)';
    RAISE NOTICE 'All required tables and indexes are in place';
END $$;
