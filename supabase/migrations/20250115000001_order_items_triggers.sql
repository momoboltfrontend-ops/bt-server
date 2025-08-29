-- ===================================
-- Triggers لإحصائيات المنتجات والفئات في الطلبات
-- ===================================

-- دالة لتحديث إحصائيات الفئات من خلال عناصر الطلبات
CREATE OR REPLACE FUNCTION update_category_stats_from_order_items()
RETURNS TRIGGER AS $$
DECLARE
    order_record RECORD;
    product_record RECORD;
    order_date DATE;
    item_total DECIMAL;
BEGIN
    -- الحصول على بيانات الطلبية
    SELECT * INTO order_record FROM orders WHERE id = COALESCE(NEW.order_id, OLD.order_id);
    
    IF order_record IS NULL THEN
        RETURN COALESCE(NEW, OLD);
    END IF;
    
    order_date := DATE(order_record.created_at);
    
    IF TG_OP = 'INSERT' THEN
        -- الحصول على بيانات المنتج
        SELECT * INTO product_record FROM products WHERE id = NEW.product_id;
        
        IF product_record IS NOT NULL AND product_record.category_id IS NOT NULL THEN
            item_total := NEW.price * NEW.quantity;
            
            -- تحديث إحصائيات الفئة فقط إذا كان الطلب مُسلم
            IF order_record.status = 'delivered' THEN
                PERFORM update_dimensional_stats(
                    'day', 
                    order_date, 
                    'category', 
                    product_record.category_id, 
                    0, -- orders_total (نحسبه على مستوى الطلبية وليس العنصر)
                    item_total
                );
            END IF;
        END IF;
        
        RETURN NEW;
        
    ELSIF TG_OP = 'DELETE' THEN
        -- الحصول على بيانات المنتج
        SELECT * INTO product_record FROM products WHERE id = OLD.product_id;
        
        IF product_record IS NOT NULL AND product_record.category_id IS NOT NULL THEN
            item_total := OLD.price * OLD.quantity;
            
            -- تقليل إحصائيات الفئة فقط إذا كان الطلب مُسلم
            IF order_record.status = 'delivered' THEN
                PERFORM update_dimensional_stats(
                    'day', 
                    order_date, 
                    'category', 
                    product_record.category_id, 
                    0, -- orders_total
                    -item_total
                );
            END IF;
        END IF;
        
        RETURN OLD;
        
    ELSIF TG_OP = 'UPDATE' THEN
        -- في حالة التحديث، نحتاج لإعادة حساب الفرق
        SELECT * INTO product_record FROM products WHERE id = NEW.product_id;
        
        IF product_record IS NOT NULL AND product_record.category_id IS NOT NULL THEN
            DECLARE
                old_total DECIMAL := OLD.price * OLD.quantity;
                new_total DECIMAL := NEW.price * NEW.quantity;
                delta_total DECIMAL := new_total - old_total;
            BEGIN
                -- تحديث إحصائيات الفئة فقط إذا كان الطلب مُسلم
                IF order_record.status = 'delivered' AND delta_total != 0 THEN
                    PERFORM update_dimensional_stats(
                        'day', 
                        order_date, 
                        'category', 
                        product_record.category_id, 
                        0, -- orders_total
                        delta_total
                    );
                END IF;
            END;
        END IF;
        
        RETURN NEW;
    END IF;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- إنشاء triggers لعناصر الطلبات
DROP TRIGGER IF EXISTS order_items_category_stats_insert ON order_items;
DROP TRIGGER IF EXISTS order_items_category_stats_update ON order_items;
DROP TRIGGER IF EXISTS order_items_category_stats_delete ON order_items;

CREATE TRIGGER order_items_category_stats_insert
    AFTER INSERT ON order_items
    FOR EACH ROW
    EXECUTE FUNCTION update_category_stats_from_order_items();

CREATE TRIGGER order_items_category_stats_update
    AFTER UPDATE ON order_items
    FOR EACH ROW
    EXECUTE FUNCTION update_category_stats_from_order_items();

CREATE TRIGGER order_items_category_stats_delete
    AFTER DELETE ON order_items
    FOR EACH ROW
    EXECUTE FUNCTION update_category_stats_from_order_items();

-- ===================================
-- دالة محسنة لتحديث إحصائيات الطلبات مع الفئات
-- ===================================

-- تحديث دالة trigger الطلبات لتشمل إحصائيات الفئات
CREATE OR REPLACE FUNCTION trigger_orders_stats()
RETURNS TRIGGER AS $$
DECLARE
    order_date DATE;
    total_amount DECIMAL;
    order_items_cursor CURSOR FOR 
        SELECT oi.product_id, oi.quantity, oi.price, p.category_id
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = COALESCE(NEW.id, OLD.id);
    item_record RECORD;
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
            
            -- تحديث إحصائيات الفئات للطلبات المُسلمة
            FOR item_record IN order_items_cursor LOOP
                IF item_record.category_id IS NOT NULL THEN
                    DECLARE
                        item_total DECIMAL := item_record.price * item_record.quantity;
                    BEGIN
                        PERFORM update_dimensional_stats(
                            'day', 
                            order_date, 
                            'category', 
                            item_record.category_id, 
                            0, -- orders_total (نحسبه على مستوى الطلبية)
                            item_total
                        );
                    END;
                END IF;
            END LOOP;
        END IF;
        
        -- إذا تغيرت الحالة من delivered إلى غير delivered
        IF OLD.status = 'delivered' AND NEW.status != 'delivered' THEN
            PERFORM update_statistic('orders_delivered_total', -1);
            PERFORM update_aggregated_stats('day', order_date, 0, -1, 0, 0, -total_amount, 0);
            PERFORM update_dimensional_stats('day', order_date, 'city', NEW.city_id, 0, -total_amount);
            
            -- تقليل إحصائيات الفئات
            FOR item_record IN order_items_cursor LOOP
                IF item_record.category_id IS NOT NULL THEN
                    DECLARE
                        item_total DECIMAL := item_record.price * item_record.quantity;
                    BEGIN
                        PERFORM update_dimensional_stats(
                            'day', 
                            order_date, 
                            'category', 
                            item_record.category_id, 
                            0, -- orders_total
                            -item_total
                        );
                    END;
                END IF;
            END LOOP;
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
        
        -- إذا كان الطلب مُسلم، قلل من إحصائيات التسليم والفئات
        IF OLD.status = 'delivered' THEN
            PERFORM update_statistic('orders_delivered_total', -1);
            PERFORM update_aggregated_stats('day', order_date, 0, -1, 0, 0, -total_amount, 0);
            PERFORM update_dimensional_stats('day', order_date, 'city', OLD.city_id, 0, -total_amount);
            
            -- تقليل إحصائيات الفئات
            FOR item_record IN order_items_cursor LOOP
                IF item_record.category_id IS NOT NULL THEN
                    DECLARE
                        item_total DECIMAL := item_record.price * item_record.quantity;
                    BEGIN
                        PERFORM update_dimensional_stats(
                            'day', 
                            order_date, 
                            'category', 
                            item_record.category_id, 
                            0, -- orders_total
                            -item_total
                        );
                    END;
                END IF;
            END LOOP;
        END IF;
        
        RETURN OLD;
    END IF;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- إعادة إنشاء triggers للطلبات مع التحديثات الجديدة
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
