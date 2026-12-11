import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    max: 10
});

pool.on("error", (error) => {
    console.error("Unexpected database error on idle client:", error.message);
});

export default pool;
