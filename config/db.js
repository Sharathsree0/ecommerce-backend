import mysql2 from "mysql2/promise";
import dotenv from "dotenv"
dotenv.config();

const pool = mysql2.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
})
export async function createConnection() {
try {
    const connection = await pool.getConnection()
    console.log("DB connected successfully")
    connection.release()
} catch (error) {
    console.error("connection failed ",error)
    process.exit(1)
}
}

export default pool;