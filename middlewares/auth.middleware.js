import jwt from 'jsonwebtoken';

// 1. Verify that the user provided a valid, unexpired token (Cookie or Bearer Header)
export const verifyToken = (req, res, next) => {
    // 1. Check cookies first, then fall back to the Authorization header
    let token = req.cookies?.token;

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
        token = req.headers.authorization.split(' ')[1];
    }
    
    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized: No authentication token provided."
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded; // Contains { id, role, iat, exp }
        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized: Invalid or expired token."
        });
    }
};

// 2. Verify that the authenticated user holds an 'admin' role
export const requireAdmin = (req, res, next) => {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: "Forbidden: Admin privileges required."
        });
    }
    next();
};