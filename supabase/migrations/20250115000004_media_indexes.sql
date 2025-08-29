-- ===================================
-- فهارس محسنة للوسائط
-- ===================================

-- فهرس للبحث عن وسائط المنتج
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_media_product_id 
ON media (product_id);

-- فهرس للصور الرئيسية
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_media_main_images 
ON media (product_id, is_main) 
WHERE is_main = true;

-- فهرس للبحث حسب النوع
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_media_type 
ON media (type, product_id);

-- فهرس للبحث حسب تاريخ الإنشاء
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_media_created_at 
ON media (created_at DESC);

-- ===================================
-- دوال مساعدة للوسائط
-- ===================================

-- دالة للحصول على الصورة الرئيسية للمنتج
CREATE OR REPLACE FUNCTION get_product_main_image(p_product_id UUID)
RETURNS TABLE (
    media_id UUID,
    url TEXT,
    public_id TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        id as media_id,
        url,
        public_id
    FROM media
    WHERE product_id = p_product_id 
      AND is_main = true
      AND type = 'image'
    LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- دالة للحصول على جميع صور المنتج
CREATE OR REPLACE FUNCTION get_product_media(p_product_id UUID)
RETURNS TABLE (
    media_id UUID,
    url TEXT,
    public_id TEXT,
    type TEXT,
    is_main BOOLEAN,
    created_at TIMESTAMP
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        id as media_id,
        url,
        public_id,
        type,
        is_main,
        created_at
    FROM media
    WHERE product_id = p_product_id
    ORDER BY is_main DESC, created_at DESC;
END;
$$ LANGUAGE plpgsql;

-- دالة لتحديث الصورة الرئيسية
CREATE OR REPLACE FUNCTION update_product_main_image(
    p_product_id UUID,
    p_media_id UUID
)
RETURNS VOID AS $$
BEGIN
    -- التحقق من أن الصورة تنتمي للمنتج
    IF NOT EXISTS (
        SELECT 1 FROM media 
        WHERE id = p_media_id AND product_id = p_product_id
    ) THEN
        RAISE EXCEPTION 'Media does not belong to this product';
    END IF;

    -- تحديث الصور
    UPDATE media 
    SET is_main = false 
    WHERE product_id = p_product_id;

    UPDATE media 
    SET is_main = true 
    WHERE id = p_media_id;
END;
$$ LANGUAGE plpgsql;

-- دالة لحذف وسائط المنتج
CREATE OR REPLACE FUNCTION delete_product_media(
    p_product_id UUID,
    p_media_ids UUID[]
)
RETURNS TABLE (
    deleted_id UUID,
    public_id TEXT
) AS $$
BEGIN
    RETURN QUERY
    DELETE FROM media 
    WHERE product_id = p_product_id 
      AND id = ANY(p_media_ids)
      AND is_main = false  -- لا يمكن حذف الصورة الرئيسية
    RETURNING id as deleted_id, public_id;
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- Triggers للوسائط
-- ===================================

-- دالة للتأكد من وجود صورة رئيسية واحدة فقط
CREATE OR REPLACE FUNCTION check_main_image()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.is_main = true THEN
        -- تحديث الصور الأخرى لنفس المنتج
        UPDATE media 
        SET is_main = false 
        WHERE product_id = NEW.product_id 
          AND id != NEW.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger للتحقق من الصورة الرئيسية
DROP TRIGGER IF EXISTS trg_check_main_image ON media;
CREATE TRIGGER trg_check_main_image
    BEFORE INSERT OR UPDATE OF is_main
    ON media
    FOR EACH ROW
    WHEN (NEW.is_main = true)
    EXECUTE FUNCTION check_main_image();

-- ===================================
-- تنظيف وتحسين الجداول
-- ===================================

-- تحليل الجداول
ANALYZE media;

-- إعادة بناء الفهارس
REINDEX TABLE media;
