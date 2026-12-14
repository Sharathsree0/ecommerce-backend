import pool from '../config/db.js'; 
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// 1. ADMIN LOGIN ONLY
export const login = async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ 
            success: false, 
            message: "Email and password are required." 
        });
    }

    try {
        const [users] = await pool.query(
            `SELECT id, name, email, password, role FROM users WHERE email = ?`,
            [email]
        );

        // Fail generic to avoid user enumeration
        if (users.length === 0) {
            return res.status(401).json({ success: false, message: "Invalid credentials." });
        }

        const user = users[0];

        // Ensure user is an admin
        if (user.role !== 'admin') {
            return res.status(403).json({ 
                success: false, 
                message: "Access denied. Administrator privileges required." 
            });
        }

        // Compare password hash
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: "Invalid credentials." });
        }

        // Generate JWT
        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '2h' }
        );

        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 2 * 60 * 60 * 1000 
        });

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            token: token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login Error:", error);
        return res.status(500).json({ success: false, message: "Failed to log in." });
    }
};

// 2. ADMIN LOGOUT
export const logout = async (req, res) => {
    res.clearCookie('token', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax'
    });

    return res.status(200).json({
        success: true,
        message: "Logged out successfully."
    });
};

// node -e "bcrypt = require('bcryptjs'); bcrypt.hash('YourStrongPasswordHere', 10).then(console.log);"