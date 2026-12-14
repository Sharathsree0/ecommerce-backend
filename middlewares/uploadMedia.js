import multer from 'multer';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs';

// 1. Ensure upload directory exists
const uploadDir = path.join(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// 2. Stream incoming files directly to disk
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `raw-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
    }
});

// 3. Reject anything that is not an image or video
const fileFilter = (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
        cb(null, true);
    } else {
        cb(new Error('Only images and video files are allowed!'), false);
    }
};

export const uploadMedia = multer({
    storage,
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB ceiling
    fileFilter
});

// 4. Process images with Sharp, let videos pass through untouched
export const processMedia = async (req, res, next) => {
    if (!req.file) return next();

    const isImage = req.file.mimetype.startsWith('image/');
    req.mediaType = isImage ? 'image' : 'video';

    if (isImage) {
        const webpFilename = `post-${Date.now()}-${Math.round(Math.random() * 1e9)}.webp`;
        const outputPath = path.join(uploadDir, webpFilename);

        try {
            await sharp(req.file.path)
                .resize(1080, 1920, { fit: 'inside', withoutEnlargement: true })
                .toFormat('webp')
                .webp({ quality: 80 })
                .toFile(outputPath);

            // Delete original raw uncompressed file
            await fs.promises.unlink(req.file.path);

            req.mediaUrl = `/uploads/${webpFilename}`;
            next();
        } catch (error) {
            console.error("Image compression error:", error);
            return res.status(500).json({ Message: "Failed to process image", Success: false });
        }
    } else {
        // For video: pass the disk-saved file directly
        req.mediaUrl = `/uploads/${req.file.filename}`;
        next();
    }
};