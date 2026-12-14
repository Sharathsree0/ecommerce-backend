import pool from '../config/db.js';
import fs from 'fs/promises';
import path from 'path';

// Helpers for availability and specs serialization
const toAvailable = (val) => {
  if (val === undefined || val === null || val === '') return 1;
  return ['0', 'false', 'no', 'unavailable', 'not available'].includes(String(val).toLowerCase().trim()) ? 0 : 1;
};

const toSpecs = (val) => {
  if (!val) return '[]';
  return typeof val === 'string' ? val : JSON.stringify(val);
};

// 1. GET ALL PRODUCTS (Catalog overview with optional video join)
export const getProducts = async (req, res) => {
  const { category, search } = req.query;

  let query = `
    SELECT 
      p.id,
      p.name,
      p.category,
      p.description,
      p.image,
      p.is_available,
      p.specs,
      p.contact_phone,
      p.contact_email,
      p.created_at,
      cp.id AS video_post_id,
      cp.media_url AS video_url,
      cp.caption AS video_description
    FROM products p
    LEFT JOIN community_posts cp ON p.id = cp.product_id
  `;
  const conditions = [];
  const queryParams = [];

  try {
    if (category && category !== 'all') {
      conditions.push('p.category = ?');
      queryParams.push(category);
    }
    if (search) {
      conditions.push('p.name LIKE ?');
      queryParams.push(`%${search}%`);
    }
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY p.id DESC';

    const [products] = await pool.query(query, queryParams);

    return res.status(200).json({
      success: true,
      message: 'Products fetched successfully',
      products,
      data: products
    });
  } catch (error) {
    console.error('Fetch products failed:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch products' });
  }
};

// 2. GET SINGLE PRODUCT (Includes primary image + all gallery images from product_images)
export const getProductByid = async (req, res) => {
  const { id } = req.params;

  try {
    const query = `
      SELECT 
        p.*,
        cp.id AS video_post_id,
        cp.media_url AS video_url,
        cp.caption AS video_description
      FROM products p
      LEFT JOIN community_posts cp ON p.id = cp.product_id
      WHERE p.id = ?
    `;
    const [rows] = await pool.query(query, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const product = rows[0];

    // Fetch extra gallery images
    const [gallery] = await pool.query(
      'SELECT image_url FROM product_images WHERE product_id = ? ORDER BY id ASC',
      [id]
    );

    // Combine primary cover image and gallery images into one list
    const images = [];
    if (product.image) images.push(product.image);
    gallery.forEach((g) => {
      if (!images.includes(g.image_url)) images.push(g.image_url);
    });

    product.images = images;

    return res.status(200).json({
      success: true,
      message: 'Product fetched successfully',
      product,
      data: product
    });
  } catch (error) {
    console.error('Fetch product failed:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch product' });
  }
};

// 3. CREATE PRODUCT (Inserts into products and multi-gallery into product_images)
export const createProduct = async (req, res) => {
  const {
    name,
    category,
    description = '',
    is_available,
    specs,
    contact_phone = null,
    contact_email = null
  } = req.body;

  const uploadedImages = req.imagePaths || (req.imagePath ? [req.imagePath] : []);

  if (!name || !category) {
    return res.status(400).json({ success: false, message: 'Product name and category are required' });
  }
  if (uploadedImages.length === 0) {
    return res.status(400).json({ success: false, message: 'At least one product image is required' });
  }

  try {
    const [existing] = await pool.query('SELECT id FROM products WHERE name = ?', [name]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'A product with this name already exists' });
    }

    const primaryImage = uploadedImages[0];

    const insertQuery = `
      INSERT INTO products (name, category, description, image, is_available, specs, contact_phone, contact_email)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await pool.query(insertQuery, [
      name.trim(),
      category.trim(),
      description.trim(),
      primaryImage,
      toAvailable(is_available),
      toSpecs(specs),
      contact_phone || null,
      contact_email || null
    ]);

    const productId = result.insertId;

    // Insert all uploaded photos into product_images
    for (const imgUrl of uploadedImages) {
      await pool.query('INSERT INTO product_images (product_id, image_url) VALUES (?, ?)', [
        productId,
        imgUrl
      ]);
    }

    return res.status(201).json({
      success: true,
      message: 'Product created successfully',
      id: productId,
      images: uploadedImages
    });
  } catch (error) {
    console.error('Create product failed:', error);
    return res.status(500).json({ success: false, message: 'Failed to create product' });
  }
};

// 4. UPDATE PRODUCT (Updates details, availability, and appends new images)
export const updateProducts = async (req, res) => {
  const { id } = req.params;
  const {
    name,
    category,
    description = '',
    is_available,
    specs,
    contact_phone = null,
    contact_email = null
  } = req.body;

  const newImages = req.imagePaths || (req.imagePath ? [req.imagePath] : []);

  if (!name || !category) {
    return res.status(400).json({ success: false, message: 'Name and category are required' });
  }

  try {
    const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const availableVal = toAvailable(is_available);
    const specsVal = toSpecs(specs);

    let query = `
      UPDATE products
      SET name = ?, category = ?, description = ?, is_available = ?, specs = ?, contact_phone = ?, contact_email = ?
    `;
    const params = [
      name.trim(),
      category.trim(),
      description.trim(),
      availableVal,
      specsVal,
      contact_phone || null,
      contact_email || null
    ];

    if (newImages.length > 0) {
      query += ', image = ?';
      params.push(newImages[0]);
    }

    query += ' WHERE id = ?';
    params.push(id);

    await pool.query(query, params);

    // Save newly uploaded images into the gallery
    if (newImages.length > 0) {
      for (const imgUrl of newImages) {
        await pool.query('INSERT INTO product_images (product_id, image_url) VALUES (?, ?)', [
          id,
          imgUrl
        ]);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Product updated successfully'
    });
  } catch (error) {
    console.error('Update failed:', error);
    return res.status(500).json({ success: false, message: 'Failed to update product' });
  }
};

// 5. DELETE PRODUCT (Deletes DB records and removes images from disk)
export const deleteProduct = async (req, res) => {
  const { id } = req.params;

  try {
    const [rows] = await pool.query('SELECT image FROM products WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const [gallery] = await pool.query('SELECT image_url FROM product_images WHERE product_id = ?', [id]);

    await pool.query('DELETE FROM product_images WHERE product_id = ?', [id]);
    await pool.query('DELETE FROM products WHERE id = ?', [id]);

    if (rows[0].image) {
      const fullPath = path.join(process.cwd(), 'public', rows[0].image);
      await fs.unlink(fullPath).catch(() => {});
    }

    for (const item of gallery) {
      if (item.image_url) {
        const fullPath = path.join(process.cwd(), 'public', item.image_url);
        await fs.unlink(fullPath).catch(() => {});
      }
    }

    return res.status(200).json({ success: true, message: 'Product and all images deleted successfully' });
  } catch (error) {
    console.error('Delete product failed:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete product' });
  }
};