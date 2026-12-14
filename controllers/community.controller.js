import pool from '../config/db.js';
import fs from 'fs/promises';
import path from 'path';

// 1. GET ALL SHOWCASE POSTS (Public: returns video posts + linked product info)
export const getCommunityPosts = async (req, res) => {
    try {
        const query = `
            SELECT
    cp.id,
    cp.product_id,
    cp.content,
    cp.media_url,
    cp.media_type,
    cp.created_at,
    p.name AS product_name,
    p.category AS product_category,
    p.image AS product_image,
    p.contact_phone AS product_contact_phone
FROM community_posts cp
LEFT JOIN products p ON cp.product_id = p.id
ORDER BY cp.created_at DESC
        `;

        const [posts] = await pool.query(query);

        return res.status(200).json({
            success: true,
            message: "Showcase posts fetched successfully",
            posts
        });
    } catch (error) {
        console.error("Fetch showcase posts failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch showcase posts"
        });
    }
};

// 2. CREATE SHOWCASE POST (Admin Only: Upload video & optionally attach to product_id)
export const createCommunityPost = async (req, res) => {
    const { content, product_id } = req.body;
    const mediaUrl = req.mediaUrl || null;
    const mediaType = req.mediaType || 'video';
    const adminId = req.user?.id || null;

    if (!mediaUrl) {
        return res.status(400).json({
            success: false,
            message: "A video or image file is required"
        });
    }

    try {
        // If a product_id was selected, verify it actually exists
        let linkedProductId = null;
        if (product_id && product_id !== 'null' && product_id !== '') {
            const [product] = await pool.query("SELECT id FROM products WHERE id = ?", [product_id]);
            if (product.length > 0) {
                linkedProductId = product[0].id;
            }
        }

        const insertQuery = `
            INSERT INTO community_posts (user_id, product_id, content, media_url, media_type)
            VALUES (?, ?, ?, ?, ?)
        `;

        const [result] = await pool.query(insertQuery, [
            adminId,
            linkedProductId,
            content || '',
            mediaUrl,
            mediaType
        ]);

        return res.status(201).json({
            success: true,
            message: "Showcase post published successfully",
            postId: result.insertId,
            mediaUrl,
            product_id: linkedProductId
        });
    } catch (error) {
        console.error("Create showcase post failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to publish showcase post"
        });
    }
};

// 3. DELETE SHOWCASE POST (Admin Only: Removes DB record and deletes physical media from disk)
export const deletePost = async (req, res) => {
    const { postId } = req.params;

    try {
        const [rows] = await pool.query(
            "SELECT media_url FROM community_posts WHERE id = ?",
            [postId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Post not found"
            });
        }

        const mediaUrl = rows[0].media_url;

        // Delete from database
        await pool.query("DELETE FROM community_posts WHERE id = ?", [postId]);

        // Clean up physical file from disk
        if (mediaUrl) {
            const fullPath = path.join(process.cwd(), 'public', mediaUrl);
            await fs.unlink(fullPath).catch((err) =>
                console.warn("Media file deletion failed or not found on disk:", err.message)
            );
        }

        return res.status(200).json({
            success: true,
            message: "Showcase post and media deleted successfully"
        });
    } catch (error) {
        console.error("Delete showcase post failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete showcase post"
        });
    }
};