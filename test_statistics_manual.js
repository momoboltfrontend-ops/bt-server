// اختبار نظام الإحصائيات اليدوي
// تشغيل: node test_statistics_manual.js

const { Client } = require('pg');

// إعداد الاتصال بقاعدة البيانات
const client = new Client({
  host: 'localhost',
  port: 5432,
  database: 'your_database',
  user: 'your_user',
  password: 'your_password',
});

async function testStatisticsSystem() {
  try {
    await client.connect();
    console.log('✅ تم الاتصال بقاعدة البيانات');

    // 1. اختبار إدراج بيانات تجريبية
    console.log('\n📊 اختبار إدراج بيانات تجريبية...');

    const orderDate = new Date().toISOString().slice(0, 10);
    const cityId = '550e8400-e29b-41d4-a716-446655440000';
    const adminId = '660e8400-e29b-41d4-a716-446655440001';
    const totalAmount = 250.75;

    // محاكاة إنشاء طلب جديد
    await updateOrderStats(orderDate, cityId, totalAmount, 1, 0, adminId);
    console.log('✅ تم إنشاء طلب جديد وحفظ الإحصائيات');

    // محاكاة تسليم الطلب
    await updateOrderStats(orderDate, cityId, totalAmount, 0, 1, adminId);
    console.log('✅ تم تسليم الطلب وتحديث الإحصائيات');

    // 2. اختبار قراءة الإحصائيات
    console.log('\n📈 اختبار قراءة الإحصائيات...');

    const aggregatedStats = await client.query(`
      SELECT * FROM stats_aggregated
      WHERE period_type = 'day' AND period_start = $1
    `, [orderDate]);

    console.log('إحصائيات مجمعة:', aggregatedStats.rows[0]);

    const cityStats = await client.query(`
      SELECT * FROM stats_by_dim
      WHERE period_type = 'day' AND period_start = $1 AND dim_type = 'city'
    `, [orderDate]);

    console.log('إحصائيات المدينة:', cityStats.rows[0]);

    const adminStats = await client.query(`
      SELECT * FROM stats_by_dim
      WHERE period_type = 'day' AND period_start = $1 AND dim_type = 'admin'
    `, [orderDate]);

    console.log('إحصائيات الإداري:', adminStats.rows[0]);

    // 3. اختبار حذف الطلب
    console.log('\n🗑️ اختبار حذف الطلب...');
    await updateOrderStats(orderDate, cityId, -totalAmount, -1, -1, adminId);
    console.log('✅ تم حذف الطلب وتصحيح الإحصائيات');

    // 4. التحقق من النتائج النهائية
    console.log('\n🔍 التحقق من النتائج النهائية...');

    const finalStats = await client.query(`
      SELECT
        sa.new_orders,
        sa.orders_delivered,
        sa.sales_total,
        sa.top_products,
        sbd_city.orders_total as city_orders,
        sbd_city.sales_total as city_sales,
        sbd_admin.orders_total as admin_orders,
        sbd_admin.sales_total as admin_sales
      FROM stats_aggregated sa
      LEFT JOIN stats_by_dim sbd_city ON
        sbd_city.period_type = sa.period_type AND
        sbd_city.period_start = sa.period_start AND
        sbd_city.dim_type = 'city' AND
        sbd_city.dim_id = $2
      LEFT JOIN stats_by_dim sbd_admin ON
        sbd_admin.period_type = sa.period_type AND
        sbd_admin.period_start = sa.period_start AND
        sbd_admin.dim_type = 'admin' AND
        sbd_admin.dim_id = $3
      WHERE sa.period_type = 'day' AND sa.period_start = $1
    `, [orderDate, cityId, adminId]);

    console.log('النتائج النهائية:', finalStats.rows[0]);

    console.log('\n🎉 تم الانتهاء من جميع الاختبارات بنجاح!');

  } catch (error) {
    console.error('❌ خطأ في الاختبار:', error);
  } finally {
    await client.end();
  }
}

// دالة تحديث الإحصائيات (مثل تلك الموجودة في orders.service.ts)
async function updateOrderStats(orderDate, cityId, salesAmount, ordersDelta, ordersDeliveredDelta, adminId) {
  const client = await require('pg').Client();

  try {
    await client.query('BEGIN');

    // 1. تحديث الإحصائيات المجمعة
    if (ordersDelta !== 0 || ordersDeliveredDelta !== 0 || salesAmount !== 0) {
      await client.query(`
        INSERT INTO stats_aggregated (
          period_type, period_start, new_orders, orders_delivered, sales_total, updated_at
        ) VALUES (
          'day', $1::date, $2, $3, $4, NOW()
        )
        ON CONFLICT (period_type, period_start)
        DO UPDATE SET
          new_orders = stats_aggregated.new_orders + $2,
          orders_delivered = stats_aggregated.orders_delivered + $3,
          sales_total = stats_aggregated.sales_total + $4,
          updated_at = NOW()
      `, [orderDate, ordersDelta, ordersDeliveredDelta, salesAmount]);
    }

    // 2. تحديث إحصائيات المدينة
    if (ordersDelta !== 0 || salesAmount !== 0) {
      await client.query(`
        INSERT INTO stats_by_dim (
          period_type, period_start, dim_type, dim_id, orders_total, sales_total, updated_at
        ) VALUES (
          'day', $1::date, 'city', $2::uuid, $3, $4, NOW()
        )
        ON CONFLICT (period_type, period_start, dim_type, dim_id)
        DO UPDATE SET
          orders_total = stats_by_dim.orders_total + $3,
          sales_total = stats_by_dim.sales_total + $4,
          updated_at = NOW()
      `, [orderDate, cityId, ordersDelta, salesAmount]);
    }

    // 3. تحديث إحصائيات الإداري
    if (adminId && (ordersDelta !== 0 || salesAmount !== 0)) {
      await client.query(`
        INSERT INTO stats_by_dim (
          period_type, period_start, dim_type, dim_id, orders_total, sales_total, updated_at
        ) VALUES (
          'day', $1::date, 'admin', $2::uuid, $3, $4, NOW()
        )
        ON CONFLICT (period_type, period_start, dim_type, dim_id)
        DO UPDATE SET
          orders_total = stats_by_dim.orders_total + $3,
          sales_total = stats_by_dim.sales_total + $4,
          updated_at = NOW()
      `, [orderDate, adminId, ordersDelta, salesAmount]);
    }

    await client.query('COMMIT');

    console.log(`✅ تم تحديث الإحصائيات لـ ${orderDate}: orders=${ordersDelta}, delivered=${ordersDeliveredDelta}, sales=${salesAmount}`);

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ فشل في تحديث الإحصائيات:', error);
    throw error;
  }
}

// تشغيل الاختبار
if (require.main === module) {
  testStatisticsSystem();
}

module.exports = { testStatisticsSystem, updateOrderStats };
