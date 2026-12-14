import pool from '../config/db.js';
import fs from 'fs/promises';
import path from 'path';

// 1. GET ALL BANNERS (Public gets active only, admin query ?all=true gets all)
export const getBanners = async (req, res) => {
  const { all } = req.query;

  try {
    let query = 'SELECT * FROM banners';
    if (!all) {
      query += ' WHERE is_active = 1';
    }
    query += ' ORDER BY order_index ASC, id ASC';

    const [banners] = await pool.query(query);

    return res.status(200).json({
      success: true,
      message: 'Banners fetched successfully',
      banners,
      data: banners
    });
  } catch (error) {
    console.error('Fetch banners failed:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch banners' });
  }
};

// 2. CREATE BANNER
export const createBanner = async (req, res) => {
  const {
    title_prefix,
    title_highlight = '',
    subtitle = '',
    link_url = '/shop',
    cta_text = 'Browse the Catalog →',
    order_index = 0,
    is_active = 1
  } = req.body;

  const image_url = req.imagePath || req.body.image_url;

  if (!image_url) {
    return res.status(400).json({ success: false, message: 'Banner image is required' });
  }
  if (!title_prefix) {
    return res.status(400).json({ success: false, message: 'Title is required' });
  }

  try {
    const query = `
      INSERT INTO banners (image_url, title_prefix, title_highlight, subtitle, link_url, cta_text, order_index, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await pool.query(query, [
      image_url,
      title_prefix.trim(),
      title_highlight.trim(),
      subtitle.trim(),
      link_url.trim() || '/shop',
      cta_text.trim() || 'Browse the Catalog →',
      Number(order_index) || 0,
      Number(is_active) === 0 ? 0 : 1
    ]);

    return res.status(201).json({
      success: true,
      message: 'Banner created successfully',
      id: result.insertId,
      image_url
    });
  } catch (error) {
    console.error('Create banner failed:', error);
    return res.status(500).json({ success: false, message: 'Failed to create banner' });
  }
};

// 3. UPDATE BANNER
export const updateBanner = async (req, res) => {
  const { id } = req.params;
  const {
    title_prefix,
    title_highlight = '',
    subtitle = '',
    link_url = '/shop',
    cta_text = 'Browse the Catalog →',
    order_index = 0,
    is_active = 1
  } = req.body;

  const newImage = req.imagePath || null;

  try {
    const [rows] = await pool.query('SELECT * FROM banners WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Banner not found' });
    }
    const currentBanner = rows[0];  

    let query = `
      UPDATE banners 
      SET title_prefix = ?, title_highlight = ?, subtitle = ?, link_url = ?, cta_text = ?, order_index = ?, is_active = ?
    `;
    const params = [
      title_prefix !== undefined ? title_prefix.trim() : currentBanner.title_prefix,
      title_highlight !== undefined ? title_highlight.trim() : currentBanner.title_highlight,
      subtitle !== undefined ? subtitle.trim() : currentBanner.subtitle,
      link_url !== undefined ? link_url.trim() : currentBanner.link_url,
      cta_text !== undefined ? cta_text.trim() : currentBanner.cta_text,
      order_index !== undefined ? Number(order_index) : currentBanner.order_index,
      is_active !== undefined ? (Number(is_active) === 0 ? 0 : 1) : currentBanner.is_active
    ];

    if (newImage) {
      query += ', image_url = ?';
      params.push(newImage);
    }

    query += ' WHERE id = ?';
    params.push(id);

    await pool.query(query, params);

    // If a new local image was uploaded and an old local file existed, remove old file
    if (newImage && currentBanner.image_url && currentBanner.image_url.startsWith('/uploads/')) {
      const oldPath = path.join(process.cwd(), 'public', currentBanner.image_url);
      await fs.unlink(oldPath).catch(() => {});
    }

    return res.status(200).json({
      success: true,
      message: 'Banner updated successfully'
    });
  } catch (error) {
    console.error('Update banner failed:', error);
    return res.status(500).json({ success: false, message: 'Failed to update banner' });
  }
};

// 4. DELETE BANNER
export const deleteBanner = async (req, res) => {
  const { id } = req.params;

  try {
    const [rows] = await pool.query('SELECT image_url FROM banners WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Banner not found' });
    }

    await pool.query('DELETE FROM banners WHERE id = ?', [id]);

    // Clean up local image file if present in uploads
    if (rows[0].image_url && rows[0].image_url.startsWith('/uploads/')) {
      const fullPath = path.join(process.cwd(), 'public', rows[0].image_url);
      await fs.unlink(fullPath).catch(() => {});
    }

    return res.status(200).json({ success: true, message: 'Banner deleted successfully' });
  } catch (error) {
    console.error('Delete banner failed:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete banner' });
  }
};