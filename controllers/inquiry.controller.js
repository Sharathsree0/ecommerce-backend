import pool from '../config/db.js';

// 1. SUBMIT INQUIRY (Public: Wholesale buyer requests quote or info)
export const submitInquiry = async (req, res) => {
    const { 
        product_id, 
        customer_name, 
        customer_email, 
        customer_phone, 
        company_name, 
        message 
    } = req.body;

    if (!customer_name || !customer_phone || !message) {
        return res.status(400).json({
            success: false,
            message: "Name, phone number, and inquiry message are required."
        });
    }

    try {
        let linkedProductId = null;
        if (product_id) {
            const [product] = await pool.query("SELECT id FROM products WHERE id = ?", [product_id]);
            if (product.length > 0) {
                linkedProductId = product[0].id;
            }
        }

        const insertQuery = `
            INSERT INTO inquiries (product_id, customer_name, customer_email, customer_phone, company_name, message)
            VALUES (?, ?, ?, ?, ?, ?)
        `;

        const [result] = await pool.query(insertQuery, [
            linkedProductId,
            customer_name.trim(),
            customer_email ? customer_email.trim() : '',
            customer_phone.trim(),
            company_name ? company_name.trim() : null,
            message.trim()
        ]);

        return res.status(201).json({
            success: true,
            message: "Inquiry submitted successfully. Our team will contact you shortly.",
            inquiryId: result.insertId
        });
    } catch (error) {
        console.error("Submit inquiry failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit inquiry. Please try again."
        });
    }
};

// 2. GET ALL INQUIRIES (Admin Only: Lists inquiries with linked product details)
export const getInquiries = async (req, res) => {
    try {
        const query = `
            SELECT 
                i.id,
                i.product_id,
                i.customer_name,
                i.customer_email,
                i.customer_phone,
                i.company_name,
                i.message,
                i.status,
                i.created_at,
                p.name AS product_name,
                p.category AS product_category,
                p.image AS product_image
            FROM inquiries i
            LEFT JOIN products p ON i.product_id = p.id
            ORDER BY i.created_at DESC
        `;

        const [inquiries] = await pool.query(query);

        return res.status(200).json({
            success: true,
            inquiries
        });
    } catch (error) {
        console.error("Fetch inquiries failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch inquiries."
        });
    }
};

// 3. UPDATE INQUIRY STATUS (Admin Only: Mark as 'new', 'contacted', or 'closed')
export const updateInquiryStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    const allowedStatuses = ['new', 'contacted', 'closed'];
    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            success: false,
            message: "Invalid status. Allowed values: 'new', 'contacted', 'closed'."
        });
    }

    try {
        const [result] = await pool.query(
            "UPDATE inquiries SET status = ? WHERE id = ?",
            [status, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Inquiry not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: `Inquiry marked as ${status}.`
        });
    } catch (error) {
        console.error("Update inquiry status failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update inquiry status."
        });
    }
};

// 4. DELETE INQUIRY (Admin Only)
export const deleteInquiry = async (req, res) => {
    const { id } = req.params;

    try {
        const [result] = await pool.query("DELETE FROM inquiries WHERE id = ?", [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Inquiry not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Inquiry deleted successfully."
        });
    } catch (error) {
        console.error("Delete inquiry failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete inquiry."
        });
    }
};