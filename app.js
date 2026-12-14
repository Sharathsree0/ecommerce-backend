import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import path from 'path';
import multer from 'multer';

import { createConnection } from './config/db.js';
import authRoutes from './routes/auth.routes.js';
import productRouter from './routes/products.routes.js';
import communityRoutes from './routes/community.Routes.js';
import inquiryRoutes from './routes/inquiry.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import bannerRoutes from './routes/banner.routes.js';
import cookieParser from 'cookie-parser';

const port = process.env.PORT || 5000;
const app = express();
const allowedOrigins = [
  'https://ptadmin.ptmisbahftc.com',
  'https://ptmisbahftc.com',
  'http://localhost:3000',
  'http://localhost:3001',
];
// 1. CORE SYSTEM MIDDLEWARES

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));
app.use(cookieParser())
// Allow your Next.js/React frontend (or all origins during early local testing)
app.use(
  cors({
    origin: function (origin, callback) {
      // allow requests with no origin (like mobile apps or curl)
      if (!origin || allowedOrigins.indexOf(origin) !== -1) {
        callback(null, true);
      } else {
        callback(new Error('Blocked by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// 2. STATIC FILE SERVING

app.use('/uploads', express.static(path.join(process.cwd(), 'public', 'uploads')));

// 3. API ROUTE MOUNTING
app.use('/api/auth', authRoutes);
app.use("/api/products", productRouter);
app.use('/api/community', communityRoutes);
app.use('/api/inquiries', inquiryRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/banners', bannerRoutes);
// 4. 404 CATCH-ALL (Unmatched Routes)

app.use((req, res) => {
    return res.status(404).json({ 
        Message: `Route ${req.originalUrl} not found`, 
        Success: false 
    });
});

// 5. CENTRALIZED ERROR SHIELD (4 Arguments)
app.use((err, req, res, next) => {
    // Multer-specific errors (File size limits, unexpected fields)
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                Message: "File is too large! Maximum limit is 50MB.",
                Success: false
            });
        }
        return res.status(400).json({
            Message: `Upload error: ${err.message}`,
            Success: false
        });
    }

    // Specific fileFilter validation errors (e.g., "Only images allowed")
    if (err.message && (err.message.includes('Only image') || err.message.includes('allowed!'))) {
        return res.status(400).json({
            Message: err.message,
            Success: false
        });
    }

    // All real unexpected server crashes
    console.error("Unhandled Server Error:", err.stack || err);
    return res.status(err.status || 500).json({ 
        Message: process.env.NODE_ENV === 'production' 
            ? "Internal server error" 
            : err.message || "Internal server error", 
        Success: false 
    });
});

// 6. SERVER 

function start() {
    createConnection();
    app.listen(port, () => {
        console.log(`Server listening on port ${port}`);
    });
}

start();

export default app;