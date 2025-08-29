-- ===================================
-- إضافة trigger لتحديث top_products
-- ===================================

-- دالة لتحديث أفضل المنتجات في الإحصائيات المجمعة
CREATE OR REPLACE FUNCTION update_top_products_stats(
    p_period_type TEXT,
    p_period_start DATE
)
RETURNS VOID AS $$
DECLARE
    top_products_data JSONB;
BEGIN
    -- جلب أفضل 10 منتجات حسب عدد الطلبات للفترة المحددة
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'product_id', p.id,
                'product_name', p.name,
                'orders_count', COUNT(oi.id),
                'total_sales', COALESCE(SUM(oi.price * oi.quantity), 0)
            ) ORDER BY COUNT(oi.id) DESC, SUM(oi.price * oi.quantity) DESC
        ), 
        '[]'::jsonb
    )
    INTO top_products_data
    FROM products p
    JOIN order_items oi ON p.id = oi.product_id
    JOIN orders o ON oi.order_id = o.id
    WHERE o.status = 'delivered'
    AND DATE(o.delivered_at) = p_period_start
    GROUP BY p.id, p.name
    LIMIT 10;
    
    -- تحديث الإحصائيات المجمعة مع أفضل المنتجات
    UPDATE stats_aggregated 
    SET 
        top_products = top_products_data,
        updated_at = NOW()
    WHERE period_type = p_period_type 
    AND period_start = p_period_start;
    
    -- إذا لم تكن هناك إحصائيات موجودة، قم بإنشاؤها
    IF NOT FOUND THEN
        INSERT INTO stats_aggregated (
            period_type, period_start, 
            top_products, created_at, updated_at
        ) VALUES (
            p_period_type, p_period_start,
            top_products_data, NOW(), NOW()
        );
    END IF;
END;
$$ LANGUAGE plpgsql;

-- دالة محسنة لتحديث إحصائيات الطلبات مع أفضل المنتجات
CREATE OR REPLACE FUNCTION trigger_orders_stats_enhanced()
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
        total_amount := (NEW.products_price + NEW.delivery_fee);

        -- إذا تغيرت الحالة من غير delivered إلى delivered
        IF OLD.status != 'delivered' AND NEW.status = 'delivered' THEN
            -- استخدام delivered_at بدلاً من created_at للتسليم
            order_date := DATE(NEW.delivered_at);
            PERFORM update_statistic('orders_delivered_total', 1);
            PERFORM update_aggregated_stats('day', order_date, 0, 1, 0, 0, total_amount, 0);
            PERFORM update_dimensional_stats('day', order_date, 'city', NEW.city_id, 0, total_amount);

            -- تحديث أفضل المنتجات عند التسليم
            PERFORM update_top_products_stats('day', order_date);
        END IF;

        -- إذا تغيرت الحالة من delivered إلى غير delivered
        IF OLD.status = 'delivered' AND NEW.status != 'delivered' THEN
            -- استخدام delivered_at القديم للإلغاء
            order_date := DATE(OLD.delivered_at);
            PERFORM update_statistic('orders_delivered_total', -1);
            PERFORM update_aggregated_stats('day', order_date, 0, -1, 0, 0, -total_amount, 0);
            PERFORM update_dimensional_stats('day', order_date, 'city', NEW.city_id, 0, -total_amount);

            -- إعادة حساب أفضل المنتجات
            PERFORM update_top_products_stats('day', order_date);
        END IF;

        -- الحالات الأخرى تستخدم created_at
        order_date := DATE(NEW.created_at);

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
        total_amount := (OLD.products_price + OLD.delivery_fee);

        -- إذا كان الطلب مُسلم، قلل من إحصائيات التسليم
        IF OLD.status = 'delivered' THEN
            -- استخدام delivered_at للتسليم
            order_date := DATE(OLD.delivered_at);
            PERFORM update_statistic('orders_delivered_total', -1);
            PERFORM update_aggregated_stats('day', order_date, 0, -1, 0, 0, -total_amount, 0);
            PERFORM update_dimensional_stats('day', order_date, 'city', OLD.city_id, 0, -total_amount);

            -- إعادة حساب أفضل المنتجات
            PERFORM update_top_products_stats('day', order_date);
        ELSE
            -- الحالات الأخرى تستخدم created_at
            order_date := DATE(OLD.created_at);
        END IF;

        -- تقليل العدد الكلي للطلبات
        PERFORM update_statistic('orders_total', -1);
        PERFORM update_aggregated_stats('day', order_date, -1, 0, 0, 0, 0, 0);
        PERFORM update_dimensional_stats('day', order_date, 'city', OLD.city_id, -1, 0);

        RETURN OLD;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- دالة لتحديث أفضل المنتجات لجميع الأيام الماضية
CREATE OR REPLACE FUNCTION update_all_top_products()
RETURNS TEXT AS $$
DECLARE
    date_record RECORD;
    updated_count INTEGER := 0;
BEGIN
    -- تحديث أفضل المنتجات لجميع الأيام الماضية
    FOR date_record IN 
        SELECT DISTINCT period_start 
        FROM stats_aggregated 
        WHERE period_type = 'day' 
        AND period_start < CURRENT_DATE
        ORDER BY period_start DESC
        LIMIT 30  -- آخر 30 يوم فقط لتجنب التحميل الزائد
    LOOP
        PERFORM update_top_products_stats('day', date_record.period_start);
        updated_count := updated_count + 1;
    END LOOP;
    
    RETURN 'Updated top products for ' || updated_count || ' days';
END;
$$ LANGUAGE plpgsql;

-- دالة لتحديث أفضل المنتجات لليوم الحالي
CREATE OR REPLACE FUNCTION update_today_top_products()
RETURNS TEXT AS $$
BEGIN
    PERFORM update_top_products_stats('day', CURRENT_DATE);
    RETURN 'Updated top products for today';
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- تحديث Triggers الموجودة
-- ===================================

-- إسقاط الـ triggers القديمة
DROP TRIGGER IF EXISTS orders_stats_insert ON orders;
DROP TRIGGER IF EXISTS orders_stats_update ON orders;
DROP TRIGGER IF EXISTS orders_stats_delete ON orders;

-- إنشاء الـ triggers الجديدة
CREATE TRIGGER orders_stats_insert
    AFTER INSERT ON orders
    FOR EACH ROW
    EXECUTE FUNCTION trigger_orders_stats_enhanced();

CREATE TRIGGER orders_stats_update
    AFTER UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION trigger_orders_stats_enhanced();

CREATE TRIGGER orders_stats_delete
    AFTER DELETE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION trigger_orders_stats_enhanced();

-- ===================================
-- نظام Batch Processing للأداء
-- ===================================

-- جدول لتجميع تحديثات الإحصائيات مؤقتاً
CREATE TABLE IF NOT EXISTS stats_updates_queue (
  id BIGSERIAL PRIMARY KEY,
  operation_type VARCHAR(50) NOT NULL, -- 'order_created', 'order_updated', 'order_deleted'
  order_id UUID,
  old_status VARCHAR(50),
  new_status VARCHAR(50),
  city_id UUID,
  products_price DECIMAL(10,2),
  delivery_fee DECIMAL(10,2),
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  processed BOOLEAN DEFAULT FALSE
);

-- فهرس للأداء
CREATE INDEX IF NOT EXISTS idx_stats_updates_queue_processed_created
ON stats_updates_queue(processed, created_at);

-- دالة لمعالجة batch التحديثات
CREATE OR REPLACE FUNCTION process_stats_updates_batch()
RETURNS TEXT AS $$
DECLARE
    update_record RECORD;
    processed_count INTEGER := 0;
    error_count INTEGER := 0;
BEGIN
    -- معالجة التحديثات غير المعالجة
    FOR update_record IN
        SELECT * FROM stats_updates_queue
        WHERE processed = FALSE
        ORDER BY created_at ASC
        LIMIT 100  -- معالجة 100 تحديث كحد أقصى في كل مرة
    LOOP
        BEGIN
            -- تنفيذ المنطق حسب نوع العملية
            CASE update_record.operation_type
                WHEN 'order_created' THEN
                    -- معالجة إنشاء الطلب
                    PERFORM update_statistic('orders_total', 1);
                    PERFORM update_aggregated_stats('day', DATE(update_record.created_at), 1, 0, 0, 0, 0, 0);
                    PERFORM update_dimensional_stats('day', DATE(update_record.created_at), 'city', update_record.city_id, 1, 0);

                WHEN 'order_updated' THEN
                    -- معالجة تحديث الطلب (التسليم)
                    IF update_record.old_status != 'delivered' AND update_record.new_status = 'delivered' THEN
                        PERFORM update_statistic('orders_delivered_total', 1);
                        PERFORM update_aggregated_stats('day', DATE(update_record.delivered_at),
                            0, 1, 0, 0, (update_record.products_price + update_record.delivery_fee), 0);
                        PERFORM update_dimensional_stats('day', DATE(update_record.delivered_at), 'city',
                            update_record.city_id, 0, (update_record.products_price + update_record.delivery_fee));
                        PERFORM update_top_products_stats('day', DATE(update_record.delivered_at));
                    END IF;

                WHEN 'order_deleted' THEN
                    -- معالجة حذف الطلب
                    PERFORM update_statistic('orders_total', -1);
                    PERFORM update_aggregated_stats('day', DATE(update_record.created_at), -1, 0, 0, 0, 0, 0);
                    PERFORM update_dimensional_stats('day', DATE(update_record.created_at), 'city', update_record.city_id, -1, 0);

                    IF update_record.new_status = 'delivered' THEN
                        PERFORM update_statistic('orders_delivered_total', -1);
                        PERFORM update_aggregated_stats('day', DATE(update_record.delivered_at),
                            0, -1, 0, 0, -(update_record.products_price + update_record.delivery_fee), 0);
                        PERFORM update_dimensional_stats('day', DATE(update_record.delivered_at), 'city',
                            update_record.city_id, 0, -(update_record.products_price + update_record.delivery_fee));
                        PERFORM update_top_products_stats('day', DATE(update_record.delivered_at));
                    END IF;
            END CASE;

            -- تحديث كـ معالج
            UPDATE stats_updates_queue SET processed = TRUE WHERE id = update_record.id;
            processed_count := processed_count + 1;

        EXCEPTION WHEN OTHERS THEN
            -- تسجيل الخطأ ومتابعة المعالجة
            RAISE WARNING 'Error processing stats update %: %', update_record.id, SQLERRM;
            error_count := error_count + 1;
        END;
    END LOOP;

    RETURN format('Processed %d updates, %d errors', processed_count, error_count);
END;
$$ LANGUAGE plpgsql;

-- دالة لتنظيف السجلات القديمة المعالجة
CREATE OR REPLACE FUNCTION cleanup_old_stats_updates(days_old INTEGER DEFAULT 7)
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM stats_updates_queue
    WHERE processed = TRUE
    AND created_at < NOW() - INTERVAL '1 day' * days_old;

    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- إنشاء trigger بديل يستخدم batch processing
CREATE OR REPLACE FUNCTION trigger_orders_stats_batch()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO stats_updates_queue (
            operation_type, order_id, new_status, city_id,
            products_price, delivery_fee, delivered_at
        ) VALUES (
            'order_created', NEW.id, NEW.status, NEW.city_id,
            NEW.products_price, NEW.delivery_fee, NEW.delivered_at
        );

    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO stats_updates_queue (
            operation_type, order_id, old_status, new_status, city_id,
            products_price, delivery_fee, delivered_at
        ) VALUES (
            'order_updated', NEW.id, OLD.status, NEW.status, NEW.city_id,
            NEW.products_price, NEW.delivery_fee, NEW.delivered_at
        );

    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO stats_updates_queue (
            operation_type, order_id, old_status, new_status, city_id,
            products_price, delivery_fee, delivered_at
        ) VALUES (
            'order_deleted', OLD.id, OLD.status, 'deleted', OLD.city_id,
            OLD.products_price, OLD.delivery_fee, OLD.delivered_at
        );
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- دالة لتشغيل المعالجة الدورية كل دقيقة
CREATE OR REPLACE FUNCTION schedule_batch_processing()
RETURNS VOID AS $$
BEGIN
    -- هذه الدالة يمكن استدعاؤها من cron job أو scheduler
    -- مثال: SELECT schedule_batch_processing();
    PERFORM process_stats_updates_batch();
    PERFORM cleanup_old_stats_updates(7);
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- تشغيل التحديثات
-- ===================================

-- تحديث أفضل المنتجات لليوم الحالي
SELECT update_today_top_products();

-- تحديث أفضل المنتجات للأيام الماضية (اختياري - يمكن تشغيله يدوياً)
-- SELECT update_all_top_products();

-- ===================================
-- تعليقات توضيحية
-- ===================================

COMMENT ON FUNCTION update_top_products_stats IS 'تحديث أفضل المنتجات في الإحصائيات المجمعة';
COMMENT ON FUNCTION trigger_orders_stats_enhanced IS 'Trigger محسن للطلبات مع تحديث أفضل المنتجات';
COMMENT ON FUNCTION update_all_top_products IS 'تحديث أفضل المنتجات لجميع الأيام الماضية';
COMMENT ON FUNCTION update_today_top_products IS 'تحديث أفضل المنتجات لليوم الحالي';  و -- ===================================


-- -- إضافة trigger لتحديث top_products
-- -- ===================================

-- -- دالة لتحديث أفضل المنتجات في الإحصائيات المجمعة
-- CREATE OR REPLACE FUNCTION update_top_products_stats(
--     p_period_type TEXT,
--     p_period_start DATE
-- )
-- RETURNS VOID AS $$
-- DECLARE
--     top_products_data JSONB;
-- BEGIN
--     -- جلب أفضل 10 منتجات حسب عدد الطلبات للفترة المحددة
--     SELECT COALESCE(
--         jsonb_agg(
--             jsonb_build_object(
--                 'product_id', p.id,
--                 'product_name', p.name,
--                 'orders_count', COUNT(oi.id),
--                 'total_sales', COALESCE(SUM(oi.price * oi.quantity), 0)
--             ) ORDER BY COUNT(oi.id) DESC, SUM(oi.price * oi.quantity) DESC
--         ), 
--         '[]'::jsonb
--     )
--     INTO top_products_data
--     FROM products p
--     JOIN order_items oi ON p.id = oi.product_id
--     JOIN orders o ON oi.order_id = o.id
--     WHERE o.status = 'delivered'
--     AND DATE(o.delivered_at) = p_period_start
--     GROUP BY p.id, p.name
--     LIMIT 10;
    
--     -- تحديث الإحصائيات المجمعة مع أفضل المنتجات
--     UPDATE stats_aggregated 
--     SET 
--         top_products = top_products_data,
--         updated_at = NOW()
--     WHERE period_type = p_period_type 
--     AND period_start = p_period_start;
    
--     -- إذا لم تكن هناك إحصائيات موجودة، قم بإنشاؤها
--     IF NOT FOUND THEN
--         INSERT INTO stats_aggregated (
--             period_type, period_start, 
--             top_products, created_at, updated_at
--         ) VALUES (
--             p_period_type, p_period_start,
--             top_products_data, NOW(), NOW()
--         );
--     END IF;
-- END;
-- $$ LANGUAGE plpgsql;

-- -- دالة محسنة لتحديث إحصائيات الطلبات مع أفضل المنتجات
-- CREATE OR REPLACE FUNCTION trigger_orders_stats_enhanced()
-- RETURNS TRIGGER AS $$
-- DECLARE
--     order_date DATE;
--     total_amount DECIMAL;
-- BEGIN
--     IF TG_OP = 'INSERT' THEN
--         order_date := DATE(NEW.created_at);

--         -- تحديث إحصائيات الطلبات الجديدة
--         PERFORM update_statistic('orders_total', 1);
--         PERFORM update_aggregated_stats('day', order_date, 1, 0, 0, 0, 0, 0);
--         PERFORM update_dimensional_stats('day', order_date, 'city', NEW.city_id, 1, 0);

--         RETURN NEW;

--     ELSIF TG_OP = 'UPDATE' THEN
--         total_amount := (NEW.products_price + NEW.delivery_fee);

--         -- إذا تغيرت الحالة من غير delivered إلى delivered
--         IF OLD.status != 'delivered' AND NEW.status = 'delivered' THEN
--             -- استخدام delivered_at بدلاً من created_at للتسليم
--             order_date := DATE(NEW.delivered_at);
--             PERFORM update_statistic('orders_delivered_total', 1);
--             PERFORM update_aggregated_stats('day', order_date, 0, 1, 0, 0, total_amount, 0);
--             PERFORM update_dimensional_stats('day', order_date, 'city', NEW.city_id, 0, total_amount);

--             -- تحديث أفضل المنتجات عند التسليم
--             PERFORM update_top_products_stats('day', order_date);
--         END IF;

--         -- إذا تغيرت الحالة من delivered إلى غير delivered
--         IF OLD.status = 'delivered' AND NEW.status != 'delivered' THEN
--             -- استخدام delivered_at القديم للإلغاء
--             order_date := DATE(OLD.delivered_at);
--             PERFORM update_statistic('orders_delivered_total', -1);
--             PERFORM update_aggregated_stats('day', order_date, 0, -1, 0, 0, -total_amount, 0);
--             PERFORM update_dimensional_stats('day', order_date, 'city', NEW.city_id, 0, -total_amount);

--             -- إعادة حساب أفضل المنتجات
--             PERFORM update_top_products_stats('day', order_date);
--         END IF;

--         -- الحالات الأخرى تستخدم created_at
--         order_date := DATE(NEW.created_at);

--         -- إذا تغيرت الحالة إلى cancelled
--         IF OLD.status != 'cancelled' AND NEW.status = 'cancelled' THEN
--             PERFORM update_aggregated_stats('day', order_date, 0, 0, 1, 0, 0, 0);
--         END IF;

--         -- إذا تغيرت الحالة إلى returned
--         IF OLD.status != 'returned' AND NEW.status = 'returned' THEN
--             PERFORM update_aggregated_stats('day', order_date, 0, 0, 0, 1, 0, 0);
--         END IF;

--         RETURN NEW;

--     ELSIF TG_OP = 'DELETE' THEN
--         total_amount := (OLD.products_price + OLD.delivery_fee);

--         -- إذا كان الطلب مُسلم، قلل من إحصائيات التسليم
--         IF OLD.status = 'delivered' THEN
--             -- استخدام delivered_at للتسليم
--             order_date := DATE(OLD.delivered_at);
--             PERFORM update_statistic('orders_delivered_total', -1);
--             PERFORM update_aggregated_stats('day', order_date, 0, -1, 0, 0, -total_amount, 0);
--             PERFORM update_dimensional_stats('day', order_date, 'city', OLD.city_id, 0, -total_amount);

--             -- إعادة حساب أفضل المنتجات
--             PERFORM update_top_products_stats('day', order_date);
--         ELSE
--             -- الحالات الأخرى تستخدم created_at
--             order_date := DATE(OLD.created_at);
--         END IF;

--         -- تقليل العدد الكلي للطلبات
--         PERFORM update_statistic('orders_total', -1);
--         PERFORM update_aggregated_stats('day', order_date, -1, 0, 0, 0, 0, 0);
--         PERFORM update_dimensional_stats('day', order_date, 'city', OLD.city_id, -1, 0);

--         RETURN OLD;
--     END IF;

--     RETURN NULL;
-- END;
-- $$ LANGUAGE plpgsql;

-- -- دالة لتحديث أفضل المنتجات لجميع الأيام الماضية
-- CREATE OR REPLACE FUNCTION update_all_top_products()
-- RETURNS TEXT AS $$
-- DECLARE
--     date_record RECORD;
--     updated_count INTEGER := 0;
-- BEGIN
--     -- تحديث أفضل المنتجات لجميع الأيام الماضية
--     FOR date_record IN 
--         SELECT DISTINCT period_start 
--         FROM stats_aggregated 
--         WHERE period_type = 'day' 
--         AND period_start < CURRENT_DATE
--         ORDER BY period_start DESC
--         LIMIT 30  -- آخر 30 يوم فقط لتجنب التحميل الزائد
--     LOOP
--         PERFORM update_top_products_stats('day', date_record.period_start);
--         updated_count := updated_count + 1;
--     END LOOP;
    
--     RETURN 'Updated top products for ' || updated_count || ' days';
-- END;
-- $$ LANGUAGE plpgsql;

-- -- دالة لتحديث أفضل المنتجات لليوم الحالي
-- CREATE OR REPLACE FUNCTION update_today_top_products()
-- RETURNS TEXT AS $$
-- BEGIN
--     PERFORM update_top_products_stats('day', CURRENT_DATE);
--     RETURN 'Updated top products for today';
-- END;
-- $$ LANGUAGE plpgsql;

-- -- ===================================
-- -- تحديث Triggers الموجودة
-- -- ===================================

-- -- إسقاط الـ triggers القديمة
-- DROP TRIGGER IF EXISTS orders_stats_insert ON orders;
-- DROP TRIGGER IF EXISTS orders_stats_update ON orders;
-- DROP TRIGGER IF EXISTS orders_stats_delete ON orders;

-- -- إنشاء الـ triggers الجديدة
-- CREATE TRIGGER orders_stats_insert
--     AFTER INSERT ON orders
--     FOR EACH ROW
--     EXECUTE FUNCTION trigger_orders_stats_enhanced();

-- CREATE TRIGGER orders_stats_update
--     AFTER UPDATE ON orders
--     FOR EACH ROW
--     EXECUTE FUNCTION trigger_orders_stats_enhanced();

-- CREATE TRIGGER orders_stats_delete
--     AFTER DELETE ON orders
--     FOR EACH ROW
--     EXECUTE FUNCTION trigger_orders_stats_enhanced();

-- -- ===================================
-- -- نظام Batch Processing للأداء
-- -- ===================================

-- -- جدول لتجميع تحديثات الإحصائيات مؤقتاً
-- CREATE TABLE IF NOT EXISTS stats_updates_queue (
--   id BIGSERIAL PRIMARY KEY,
--   operation_type VARCHAR(50) NOT NULL, -- 'order_created', 'order_updated', 'order_deleted'
--   order_id UUID,
--   old_status VARCHAR(50),
--   new_status VARCHAR(50),
--   city_id UUID,
--   products_price DECIMAL(10,2),
--   delivery_fee DECIMAL(10,2),
--   delivered_at TIMESTAMPTZ,
--   created_at TIMESTAMPTZ DEFAULT NOW(),
--   processed BOOLEAN DEFAULT FALSE
-- );

-- -- فهرس للأداء
-- CREATE INDEX IF NOT EXISTS idx_stats_updates_queue_processed_created
-- ON stats_updates_queue(processed, created_at);

-- -- دالة لمعالجة batch التحديثات
-- CREATE OR REPLACE FUNCTION process_stats_updates_batch()
-- RETURNS TEXT AS $$
-- DECLARE
--     update_record RECORD;
--     processed_count INTEGER := 0;
--     error_count INTEGER := 0;
-- BEGIN
--     -- معالجة التحديثات غير المعالجة
--     FOR update_record IN
--         SELECT * FROM stats_updates_queue
--         WHERE processed = FALSE
--         ORDER BY created_at ASC
--         LIMIT 100  -- معالجة 100 تحديث كحد أقصى في كل مرة
--     LOOP
--         BEGIN
--             -- تنفيذ المنطق حسب نوع العملية
--             CASE update_record.operation_type
--                 WHEN 'order_created' THEN
--                     -- معالجة إنشاء الطلب
--                     PERFORM update_statistic('orders_total', 1);
--                     PERFORM update_aggregated_stats('day', DATE(update_record.created_at), 1, 0, 0, 0, 0, 0);
--                     PERFORM update_dimensional_stats('day', DATE(update_record.created_at), 'city', update_record.city_id, 1, 0);

--                 WHEN 'order_updated' THEN
--                     -- معالجة تحديث الطلب (التسليم)
--                     IF update_record.old_status != 'delivered' AND update_record.new_status = 'delivered' THEN
--                         PERFORM update_statistic('orders_delivered_total', 1);
--                         PERFORM update_aggregated_stats('day', DATE(update_record.delivered_at),
--                             0, 1, 0, 0, (update_record.products_price + update_record.delivery_fee), 0);
--                         PERFORM update_dimensional_stats('day', DATE(update_record.delivered_at), 'city',
--                             update_record.city_id, 0, (update_record.products_price + update_record.delivery_fee));
--                         PERFORM update_top_products_stats('day', DATE(update_record.delivered_at));
--                     END IF;

--                 WHEN 'order_deleted' THEN
--                     -- معالجة حذف الطلب
--                     PERFORM update_statistic('orders_total', -1);
--                     PERFORM update_aggregated_stats('day', DATE(update_record.created_at), -1, 0, 0, 0, 0, 0);
--                     PERFORM update_dimensional_stats('day', DATE(update_record.created_at), 'city', update_record.city_id, -1, 0);

--                     IF update_record.new_status = 'delivered' THEN
--                         PERFORM update_statistic('orders_delivered_total', -1);
--                         PERFORM update_aggregated_stats('day', DATE(update_record.delivered_at),
--                             0, -1, 0, 0, -(update_record.products_price + update_record.delivery_fee), 0);
--                         PERFORM update_dimensional_stats('day', DATE(update_record.delivered_at), 'city',
--                             update_record.city_id, 0, -(update_record.products_price + update_record.delivery_fee));
--                         PERFORM update_top_products_stats('day', DATE(update_record.delivered_at));
--                     END IF;
--             END CASE;

--             -- تحديث كـ معالج
--             UPDATE stats_updates_queue SET processed = TRUE WHERE id = update_record.id;
--             processed_count := processed_count + 1;

--         EXCEPTION WHEN OTHERS THEN
--             -- تسجيل الخطأ ومتابعة المعالجة
--             RAISE WARNING 'Error processing stats update %: %', update_record.id, SQLERRM;
--             error_count := error_count + 1;
--         END;
--     END LOOP;

--     RETURN format('Processed %d updates, %d errors', processed_count, error_count);
-- END;
-- $$ LANGUAGE plpgsql;

-- -- دالة لتنظيف السجلات القديمة المعالجة
-- CREATE OR REPLACE FUNCTION cleanup_old_stats_updates(days_old INTEGER DEFAULT 7)
-- RETURNS INTEGER AS $$
-- DECLARE
--     deleted_count INTEGER;
-- BEGIN
--     DELETE FROM stats_updates_queue
--     WHERE processed = TRUE
--     AND created_at < NOW() - INTERVAL '1 day' * days_old;

--     GET DIAGNOSTICS deleted_count = ROW_COUNT;
--     RETURN deleted_count;
-- END;
-- $$ LANGUAGE plpgsql;

-- -- إنشاء trigger بديل يستخدم batch processing
-- CREATE OR REPLACE FUNCTION trigger_orders_stats_batch()
-- RETURNS TRIGGER AS $$
-- BEGIN
--     IF TG_OP = 'INSERT' THEN
--         INSERT INTO stats_updates_queue (
--             operation_type, order_id, new_status, city_id,
--             products_price, delivery_fee, delivered_at
--         ) VALUES (
--             'order_created', NEW.id, NEW.status, NEW.city_id,
--             NEW.products_price, NEW.delivery_fee, NEW.delivered_at
--         );

--     ELSIF TG_OP = 'UPDATE' THEN
--         INSERT INTO stats_updates_queue (
--             operation_type, order_id, old_status, new_status, city_id,
--             products_price, delivery_fee, delivered_at
--         ) VALUES (
--             'order_updated', NEW.id, OLD.status, NEW.status, NEW.city_id,
--             NEW.products_price, NEW.delivery_fee, NEW.delivered_at
--         );

--     ELSIF TG_OP = 'DELETE' THEN
--         INSERT INTO stats_updates_queue (
--             operation_type, order_id, old_status, new_status, city_id,
--             products_price, delivery_fee, delivered_at
--         ) VALUES (
--             'order_deleted', OLD.id, OLD.status, 'deleted', OLD.city_id,
--             OLD.products_price, OLD.delivery_fee, OLD.delivered_at
--         );
--     END IF;

--     RETURN COALESCE(NEW, OLD);
-- END;
-- $$ LANGUAGE plpgsql;

-- -- دالة لتشغيل المعالجة الدورية كل دقيقة
-- CREATE OR REPLACE FUNCTION schedule_batch_processing()
-- RETURNS VOID AS $$
-- BEGIN
--     -- هذه الدالة يمكن استدعاؤها من cron job أو scheduler
--     -- مثال: SELECT schedule_batch_processing();
--     PERFORM process_stats_updates_batch();
--     PERFORM cleanup_old_stats_updates(7);
-- END;
-- $$ LANGUAGE plpgsql;

-- -- ===================================
-- -- تشغيل التحديثات
-- -- ===================================

-- -- تحديث أفضل المنتجات لليوم الحالي
-- SELECT update_today_top_products();

-- -- تحديث أفضل المنتجات للأيام الماضية (اختياري - يمكن تشغيله يدوياً)
-- -- SELECT update_all_top_products();

-- -- ===================================
-- -- تعليقات توضيحية
-- -- ===================================

-- COMMENT ON FUNCTION update_top_products_stats IS 'تحديث أفضل المنتجات في الإحصائيات المجمعة';
-- COMMENT ON FUNCTION trigger_orders_stats_enhanced IS 'Trigger محسن للطلبات مع تحديث أفضل المنتجات';
-- COMMENT ON FUNCTION update_all_top_products IS 'تحديث أفضل المنتجات لجميع الأيام الماضية';
-- COMMENT ON FUNCTION update_today_top_products IS 'تحديث أفضل المنتجات لليوم الحالي';
