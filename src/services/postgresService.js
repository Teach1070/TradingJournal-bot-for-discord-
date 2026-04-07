/**
 * PostgreSQL Service for SecurityWatch
 * Handles database connections and queries
 */

const { Pool } = require('pg');

// Connection pool configuration
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    max: 20, // Maximum number of clients in the pool
    idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
    connectionTimeoutMillis: 2000, // Return error after 2 seconds if connection not established
});

// Handle pool errors
pool.on('error', (err, client) => {
    console.error('Unexpected error on idle client', err);
});

/**
 * Initialize database tables
 */
async function initializeDatabase() {
    const client = await pool.connect();
    try {
        await client.query(`
            CREATE TABLE IF NOT EXISTS detections (
                id SERIAL PRIMARY KEY,
                timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                user_id VARCHAR(255) NOT NULL,
                username VARCHAR(255) NOT NULL,
                channel_id VARCHAR(255),
                channel_name VARCHAR(255),
                guild_id VARCHAR(255),
                guild_name VARCHAR(255),
                detected_type VARCHAR(100) NOT NULL,
                matched_pattern VARCHAR(255),
                matched_value TEXT,
                risk_score INTEGER CHECK (risk_score >= 0 AND risk_score <= 100),
                context TEXT,
                message_content TEXT,
                message_id VARCHAR(255),
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Create indexes
        await client.query(`
            CREATE INDEX IF NOT EXISTS idx_detections_timestamp ON detections(timestamp DESC);
            CREATE INDEX IF NOT EXISTS idx_detections_user_id ON detections(user_id);
            CREATE INDEX IF NOT EXISTS idx_detections_type ON detections(detected_type);
            CREATE INDEX IF NOT EXISTS idx_detections_guild ON detections(guild_id);
            CREATE INDEX IF NOT EXISTS idx_detections_risk_score ON detections(risk_score DESC);
        `);

        console.log('✅ PostgreSQL database initialized');
    } catch (err) {
        console.error('❌ Database initialization error:', err);
        throw err;
    } finally {
        client.release();
    }
}

/**
 * Save a detection to the database
 */
async function saveDetection(detection) {
    const query = `
        INSERT INTO detections 
        (user_id, username, channel_id, channel_name, guild_id, guild_name, 
         detected_type, matched_pattern, matched_value, risk_score, context, 
         message_content, message_id, timestamp)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING *
    `;
    
    const values = [
        detection.userId,
        detection.username,
        detection.channelId,
        detection.channelName,
        detection.guildId,
        detection.guildName,
        detection.detectedType,
        detection.matchedPattern,
        detection.matchedValue,
        detection.riskScore,
        detection.context,
        detection.messageContent,
        detection.messageId,
        detection.timestamp || new Date()
    ];

    try {
        const result = await pool.query(query, values);
        return result.rows[0];
    } catch (err) {
        console.error('Error saving detection:', err);
        throw err;
    }
}

/**
 * Get all detections with optional filters
 */
async function getDetections(filters = {}) {
    let query = 'SELECT * FROM detections WHERE 1=1';
    const values = [];
    let paramCount = 0;

    if (filters.type) {
        paramCount++;
        query += ` AND detected_type = $${paramCount}`;
        values.push(filters.type);
    }

    if (filters.userId) {
        paramCount++;
        query += ` AND user_id = $${paramCount}`;
        values.push(filters.userId);
    }

    if (filters.guildId) {
        paramCount++;
        query += ` AND guild_id = $${paramCount}`;
        values.push(filters.guildId);
    }

    if (filters.fromDate) {
        paramCount++;
        query += ` AND timestamp >= $${paramCount}`;
        values.push(filters.fromDate);
    }

    if (filters.toDate) {
        paramCount++;
        query += ` AND timestamp <= $${paramCount}`;
        values.push(filters.toDate);
    }

    if (filters.minRisk) {
        paramCount++;
        query += ` AND risk_score >= $${paramCount}`;
        values.push(filters.minRisk);
    }

    query += ' ORDER BY timestamp DESC';

    if (filters.limit) {
        paramCount++;
        query += ` LIMIT $${paramCount}`;
        values.push(parseInt(filters.limit));
    }

    try {
        const result = await pool.query(query, values);
        return result.rows;
    } catch (err) {
        console.error('Error getting detections:', err);
        throw err;
    }
}

/**
 * Get detection statistics
 */
async function getStats() {
    const queries = {
        total: 'SELECT COUNT(*) as total FROM detections',
        byType: 'SELECT detected_type, COUNT(*) as count FROM detections GROUP BY detected_type ORDER BY count DESC',
        byUser: 'SELECT username, COUNT(*) as count FROM detections GROUP BY username ORDER BY count DESC LIMIT 10',
        uniqueUsers: 'SELECT COUNT(DISTINCT user_id) as count FROM detections',
        byRisk: `
            SELECT 
                SUM(CASE WHEN risk_score >= 80 THEN 1 ELSE 0 END) as high_risk,
                SUM(CASE WHEN risk_score >= 50 AND risk_score < 80 THEN 1 ELSE 0 END) as medium_risk,
                SUM(CASE WHEN risk_score < 50 THEN 1 ELSE 0 END) as low_risk
            FROM detections
        `,
        today: "SELECT COUNT(*) as count FROM detections WHERE timestamp >= CURRENT_DATE",
        recent24h: "SELECT COUNT(*) as count FROM detections WHERE timestamp >= NOW() - INTERVAL '1 day'",
        recentHour: "SELECT COUNT(*) as count FROM detections WHERE timestamp >= NOW() - INTERVAL '1 hour'"
    };

    try {
        const [totalResult, byTypeResult, byUserResult, uniqueUsersResult, byRiskResult, todayResult, recent24hResult] = 
            await Promise.all([
                pool.query(queries.total),
                pool.query(queries.byType),
                pool.query(queries.byUser),
                pool.query(queries.uniqueUsers),
                pool.query(queries.byRisk),
                pool.query(queries.today),
                pool.query(queries.recent24h)
            ]);

        return {
            total: parseInt(totalResult.rows[0].total),
            today: parseInt(todayResult.rows[0].count),
            uniqueUsers: parseInt(uniqueUsersResult.rows[0].count),
            byType: byTypeResult.rows.reduce((acc, row) => {
                acc[row.detected_type] = parseInt(row.count);
                return acc;
            }, {}),
            byUser: byUserResult.rows.reduce((acc, row) => {
                acc[row.username] = parseInt(row.count);
                return acc;
            }, {}),
            byRisk: {
                high: parseInt(byRiskResult.rows[0].high_risk) || 0,
                medium: parseInt(byRiskResult.rows[0].medium_risk) || 0,
                low: parseInt(byRiskResult.rows[0].low_risk) || 0
            },
            recent24h: parseInt(recent24hResult.rows[0].count)
        };
    } catch (err) {
        console.error('Error getting stats:', err);
        throw err;
    }
}

/**
 * Get detection by ID
 */
async function getDetectionById(id) {
    try {
        const result = await pool.query('SELECT * FROM detections WHERE id = $1', [id]);
        return result.rows[0] || null;
    } catch (err) {
        console.error('Error getting detection by ID:', err);
        throw err;
    }
}

/**
 * Delete detection by ID
 */
async function deleteDetection(id) {
    try {
        const result = await pool.query('DELETE FROM detections WHERE id = $1 RETURNING *', [id]);
        return result.rows[0] || null;
    } catch (err) {
        console.error('Error deleting detection:', err);
        throw err;
    }
}

/**
 * Get all detection types
 */
async function getDetectionTypes() {
    try {
        const result = await pool.query('SELECT DISTINCT detected_type FROM detections ORDER BY detected_type');
        return result.rows.map(row => row.detected_type);
    } catch (err) {
        console.error('Error getting detection types:', err);
        throw err;
    }
}

/**
 * Close database connection
 */
async function closeConnection() {
    await pool.end();
    console.log('🔒 PostgreSQL connection closed');
}

module.exports = {
    initializeDatabase,
    saveDetection,
    getDetections,
    getStats,
    getDetectionById,
    deleteDetection,
    getDetectionTypes,
    closeConnection,
    pool
};
