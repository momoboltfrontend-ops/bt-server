/*
  # Drop Statistics Tables Migration

  هذا الميجريشن يحذف جداول الإحصائيات التالية:
  - statistics
  - stats_aggregated
  - stats_by_dim

  لأن الإحصائيات تُحسب الآن مباشرة من الجداول الأساسية
*/

-- إزالة السياسات أولاً
DROP POLICY IF EXISTS "Admins can read all stats" ON stats_aggregated;
DROP POLICY IF EXISTS "Admins can manage stats" ON stats_aggregated;
DROP POLICY IF EXISTS "Admins can view stats_by_dim" ON stats_by_dim;
DROP POLICY IF EXISTS "Admins can manage stats_by_dim" ON stats_by_dim;

-- إزالة الفهارس
DROP INDEX IF EXISTS idx_stats_period;
DROP INDEX IF EXISTS idx_stats_by_dim;

-- إزالة الجداول
DROP TABLE IF EXISTS statistics CASCADE;
DROP TABLE IF EXISTS stats_aggregated CASCADE;
DROP TABLE IF EXISTS stats_by_dim CASCADE;

-- إزالة RLS من الجداول (في حالة وجودها)
-- هذا سيتم تجاهله إذا كانت الجداول غير موجودة
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'statistics') THEN
        ALTER TABLE statistics DISABLE ROW LEVEL SECURITY;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'stats_aggregated') THEN
        ALTER TABLE stats_aggregated DISABLE ROW LEVEL SECURITY;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'stats_by_dim') THEN
        ALTER TABLE stats_by_dim DISABLE ROW LEVEL SECURITY;
    END IF;
END $$;

-- رسالة تأكيد
DO $$
BEGIN
    RAISE NOTICE 'Statistics tables dropped successfully. All statistics are now calculated directly from base tables.';
END $$;
