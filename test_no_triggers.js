#!/usr/bin/env node

/**
 * اختبار النظام بدون Triggers
 * يتحقق من عدم وجود أي triggers أو دوال قاعدة بيانات
 */

const { Client } = require('pg');

async function testNoTriggers() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL || 'postgresql://localhost:5432/postgres'
    });

    try {
        await client.connect();
        console.log('🔍 فحص النظام بدون Triggers...\n');

        // 1. فحص عدم وجود triggers
        console.log('📊 فحص الـ Triggers:');
        const triggerQuery = `
            SELECT
                event_object_table,
                trigger_name,
                event_manipulation,
                action_timing
            FROM information_schema.triggers
            WHERE event_object_table IN ('orders', 'products', 'categories', 'cities', 'admins', 'order_items')
            AND trigger_name LIKE '%stats%'
            ORDER BY event_object_table, trigger_name;
        `;

        const triggers = await client.query(triggerQuery);
        if (triggers.rows.length === 0) {
            console.log('✅ لا توجد triggers للإحصائيات');
        } else {
            console.log('❌ وُجدت triggers:');
            triggers.rows.forEach(trigger => {
                console.log(`  - ${trigger.trigger_name} على ${trigger.event_object_table}`);
            });
        }

        // 2. فحص عدم وجود دوال
        console.log('\n🔧 فحص دوال قاعدة البيانات:');
        const functionQuery = `
            SELECT
                routine_name,
                routine_type
            FROM information_schema.routines
            WHERE routine_name LIKE '%stats%'
            AND routine_name LIKE '%trigger%'
            AND routine_type = 'FUNCTION'
            ORDER BY routine_name;
        `;

        const functions = await client.query(functionQuery);
        if (functions.rows.length === 0) {
            console.log('✅ لا توجد دوال إحصائيات');
        } else {
            console.log('❌ وُجدت دوال:');
            functions.rows.forEach(func => {
                console.log(`  - ${func.routine_name} (${func.routine_type})`);
            });
        }

        // 3. فحص الجداول الأساسية
        console.log('\n📋 فحص الجداول الأساسية:');
        const tables = ['statistics', 'stats_aggregated', 'stats_by_dim'];

        for (const table of tables) {
            const tableQuery = `
                SELECT COUNT(*) as count
                FROM information_schema.tables
                WHERE table_name = $1;
            `;
            const result = await client.query(tableQuery, [table]);

            if (result.rows[0].count > 0) {
                console.log(`✅ جدول ${table} موجود`);
            } else {
                console.log(`❌ جدول ${table} مفقود`);
            }
        }

        // 4. فحص البيانات التجريبية
        console.log('\n📊 فحص البيانات الأساسية:');
        const statsQuery = 'SELECT key, value FROM statistics ORDER BY key;';
        const stats = await client.query(statsQuery);

        if (stats.rows.length > 0) {
            console.log('✅ توجد إحصائيات أساسية:');
            stats.rows.forEach(stat => {
                console.log(`  - ${stat.key}: ${stat.value}`);
            });
        } else {
            console.log('⚠️ لا توجد إحصائيات أساسية (قد تحتاج إلى إعادة حسابها)');
        }

        // 5. فحص تعليقات قاعدة البيانات
        console.log('\n📝 فحص تعليقات قاعدة البيانات:');
        const commentQuery = `
            SELECT obj_description(oid, 'pg_database') as comment
            FROM pg_database
            WHERE datname = current_database();
        `;
        const comment = await client.query(commentQuery);

        if (comment.rows[0]?.comment?.includes('no triggers')) {
            console.log('✅ تعليق قاعدة البيانات يؤكد عدم استخدام triggers');
        } else {
            console.log('⚠️ تعليق قاعدة البيانات قديم أو مفقود');
        }

        console.log('\n' + '='.repeat(50));
        console.log('🎉 تم الانتهاء من فحص النظام!');
        console.log('=' + '='.repeat(49));

        if (triggers.rows.length === 0 && functions.rows.length === 0) {
            console.log('\n✅ النتيجة: النظام نظيف بدون triggers!');
            console.log('🚀 يمكنك البدء في استخدام النظام الجديد.');
        } else {
            console.log('\n❌ النتيجة: لا يزال هناك triggers أو دوال قاعدة بيانات!');
            console.log('🔧 قم بتشغيل migration الجديد لإزالتها.');
        }

    } catch (error) {
        console.error('❌ خطأ في الاتصال بقاعدة البيانات:', error.message);
        console.log('\n🔧 تأكد من:');
        console.log('  - تشغيل قاعدة البيانات');
        console.log('  - صحة connection string');
        console.log('  - وجود قاعدة البيانات المطلوبة');
    } finally {
        await client.end();
    }
}

// تشغيل الاختبار
if (require.main === module) {
    testNoTriggers().catch(console.error);
}

module.exports = { testNoTriggers };
