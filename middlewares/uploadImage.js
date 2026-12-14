import multer from 'multer';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs/promises';
import fsSync from 'fs';

// 1. Keep files in memory buffer so Sharp can process directly
const storage = multer.memoryStorage();

// 2. Validate image format
const fileFilter = (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
    } else {
        cb(new Error('Only image files are allowed!'), false);
    }
};

// Base Multer instance (10MB limit per image)
export const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter
});

// Middleware for handling up to 10 product images under the field name 'images'
export const uploadProductImages = upload.array('images', 10);

// Single image handler if needed elsewhere (field name 'image')
export const uploadSingleImage = upload.single('image');

// 3. Compression middleware for multiple images
export const compressMultipleImages = async (req, res, next) => {
    // If no files uploaded, continue cleanly
    if (!req.files || req.files.length === 0) {
        req.imagePaths = [];
        return next();
    }

    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    
    try {
        if (!fsSync.existsSync(uploadDir)) {
            await fs.mkdir(uploadDir, { recursive: true });
        }

        req.imagePaths = [];

        for (const file of req.files) {
            const filename = `product-${Date.now()}-${Math.round(Math.random() * 1e9)}.webp`;
            const outputPath = path.join(uploadDir, filename);

            await sharp(file.buffer)
                .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true }) // Max 1200x1200px, maintains aspect ratio
                .toFormat('webp')
                .webp({ quality: 80 }) // 80% WebP gives crisp quality with minimal file size
                .toFile(outputPath);

            req.imagePaths.push(`/uploads/${filename}`);
        }

        // Set the first image as the primary cover image for backwards compatibility
        req.imagePath = req.imagePaths[0];
        next();
    } catch (error) {
        console.error("Multi-image compression error:", error);
        return res.status(500).json({ message: "Failed to process images", success: false });
    }
};

// 4. Backward-compatible single image compression (if req.file is used)
export const compressImage = async (req, res, next) => {
    if (!req.file) return next();

    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    const filename = `product-${Date.now()}-${Math.round(Math.random() * 1e9)}.webp`;
    const outputPath = path.join(uploadDir, filename);

    try {
        if (!fsSync.existsSync(uploadDir)) {
            await fs.mkdir(uploadDir, { recursive: true });
        }

        await sharp(req.file.buffer)
            .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
            .toFormat('webp')
            .webp({ quality: 80 })
            .toFile(outputPath);

        req.imagePath = `/uploads/${filename}`;
        req.imagePaths = [req.imagePath];
        next();
    } catch (error) {
        console.error("Single image compression error:", error);
        return res.status(500).json({ message: "Failed to process image", success: false });
    }
};