import pool from '../config/db.js';

export const getDashboardOverview = async (req, res) => {
  try {
    const weekOffset = parseInt(req.query.weekOffset) || 0;

    // 1. Core B2B Metrics & Counts
    const [counts] = await pool.query(`
      SELECT 
        (SELECT COUNT(id) FROM inquiries) AS totalInquiries,
        (SELECT COUNT(id) FROM inquiries WHERE status = 'new') AS newInquiries,
        (SELECT COUNT(id) FROM products) AS totalProducts,
        (SELECT COUNT(id) FROM community_posts) AS totalShowcaseVideos
    `);

    // 2. Weekly Inquiries Aggregation (Mon - Sun based on weekOffset)
    const now = new Date();
    const currentDay = now.getDay();
    const diffToMonday = now.getDate() - currentDay + (currentDay === 0 ? -6 : 1);

    const startOfWeek = new Date(now.setDate(diffToMonday));
    startOfWeek.setHours(0, 0, 0, 0);
    startOfWeek.setDate(startOfWeek.getDate() + (weekOffset * 7));

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    const [weeklyInquiries] = await pool.query(
      `SELECT created_at FROM inquiries WHERE created_at BETWEEN ? AND ?`,
      [startOfWeek, endOfWeek]
    );

    const dayBuckets = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
    weeklyInquiries.forEach((item) => {
      const dayName = new Date(item.created_at).toLocaleDateString('en-US', { weekday: 'short' });
      if (dayBuckets[dayName] !== undefined) {
        dayBuckets[dayName] += 1;
      }
    });

    const chartData = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => ({
      name: day,
      inquiries: dayBuckets[day],
    }));

    // 3. Latest Published Product Showcase Video
    let latestShowcase = null;
    try {
      const [showcases] = await pool.query(`
        SELECT 
          cp.id, 
          cp.content, 
          cp.media_url, 
          cp.media_type, 
          cp.created_at,
          p.name AS product_name,
          p.image AS product_image
        FROM community_posts cp
        LEFT JOIN products p ON cp.product_id = p.id
        ORDER BY cp.id DESC
        LIMIT 1
      `);
      if (showcases.length > 0) latestShowcase = showcases[0];
    } catch (e) {
      console.warn("Could not fetch latest showcase:", e.message);
    }

    // 4. Recent 5 Wholesale Inquiries
    const [recentInquiries] = await pool.query(`
      SELECT 
        i.id,
        i.customer_name,
        i.company_name,
        i.customer_phone,
        i.status,
        DATE_FORMAT(i.created_at, '%Y-%m-%d') AS created_at,
        p.name AS product_name
      FROM inquiries i
      LEFT JOIN products p ON i.product_id = p.id
      ORDER BY i.id DESC
      LIMIT 5
    `);

    return res.status(200).json({
      success: true,
      stats: {
        totalInquiries: Number(counts[0].totalInquiries || 0),
        newInquiries: Number(counts[0].newInquiries || 0),
        totalProducts: Number(counts[0].totalProducts || 0),
        totalShowcaseVideos: Number(counts[0].totalShowcaseVideos || 0),
        chartData,
        latestShowcase,
        recentInquiries,
      },
    });
  } catch (error) {
    console.error("Dashboard overview error:", error);
    return res.status(500).json({ 
      success: false, 
      message: "Failed to load dashboard statistics." 
    });
  }
};