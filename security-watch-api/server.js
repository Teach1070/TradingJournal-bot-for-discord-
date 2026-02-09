/**
 * REST API Server for SecurityWatch Dashboard
 * Connects dashboard to SQLite database
 */

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const sqlite3 = require('sqlite3').verbose();
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this';
const DB_PATH = process.env.DB_PATH || '../security-detections.db';

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Database connection
let db;

function initializeDatabase() {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        console.error('Database connection error:', err);
        reject(err);
      } else {
        console.log('✅ Connected to SQLite database');
        resolve();
      }
    });
  });
}

// Authentication middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

// ========== AUTHENTICATION ENDPOINTS ==========

/**
 * POST /api/auth/login
 * Login and get JWT token
 */
app.post('/api/auth/login', async (req, res) => {
  try {
    const { password } = req.body;

    // Simple password check (in production, check against hashed password in DB)
    const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '2013';

    if (password === ADMIN_PASSWORD) {
      const token = jwt.sign(
        { username: 'admin', role: 'admin' },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      res.json({
        success: true,
        token,
        user: { username: 'admin', role: 'admin' }
      });
    } else {
      res.status(401).json({ success: false, error: 'Invalid password' });
    }
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ========== DETECTION ENDPOINTS ==========

/**
 * GET /api/detections
 * Get all detections (with optional limit and filters)
 */
app.get('/api/detections', authenticateToken, (req, res) => {
  const { limit, type, user_id, from_date, to_date } = req.query;

  let sql = 'SELECT * FROM detections WHERE 1=1';
  const params = [];

  if (type) {
    sql += ' AND detected_type = ?';
    params.push(type);
  }

  if (user_id) {
    sql += ' AND user_id = ?';
    params.push(user_id);
  }

  if (from_date) {
    sql += ' AND timestamp >= ?';
    params.push(from_date);
  }

  if (to_date) {
    sql += ' AND timestamp <= ?';
    params.push(to_date);
  }

  sql += ' ORDER BY timestamp DESC';

  if (limit) {
    sql += ' LIMIT ?';
    params.push(parseInt(limit));
  }

  db.all(sql, params, (err, rows) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    const detections = rows.map(row => ({
      id: row.id,
      timestamp: row.timestamp,
      userId: row.user_id,
      username: row.username,
      channelId: row.channel_id,
      channelName: row.channel_name,
      detectedType: row.detected_type,
      matchedPattern: row.matched_pattern,
      matchedValue: row.matched_value,
      riskScore: row.risk_score,
      context: row.context,
      messageContent: row.message_content
    }));

    res.json({
      success: true,
      count: detections.length,
      detections
    });
  });
});

/**
 * GET /api/detections/:id
 * Get specific detection by ID
 */
app.get('/api/detections/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  db.get('SELECT * FROM detections WHERE id = ?', [id], (err, row) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!row) {
      return res.status(404).json({ error: 'Detection not found' });
    }

    res.json({
      success: true,
      detection: {
        id: row.id,
        timestamp: row.timestamp,
        userId: row.user_id,
        username: row.username,
        channelId: row.channel_id,
        channelName: row.channel_name,
        detectedType: row.detected_type,
        matchedPattern: row.matched_pattern,
        matchedValue: row.matched_value,
        riskScore: row.risk_score,
        context: row.context,
        messageContent: row.message_content
      }
    });
  });
});

/**
 * GET /api/stats
 * Get detection statistics
 */
app.get('/api/stats', authenticateToken, (req, res) => {
  const queries = {
    total: 'SELECT COUNT(*) as total FROM detections',
    byType: 'SELECT detected_type, COUNT(*) as count FROM detections GROUP BY detected_type ORDER BY count DESC',
    byUser: 'SELECT username, COUNT(*) as count FROM detections GROUP BY username ORDER BY count DESC LIMIT 10',
    byRisk: `
      SELECT 
        SUM(CASE WHEN risk_score >= 90 THEN 1 ELSE 0 END) as high_risk,
        SUM(CASE WHEN risk_score >= 70 AND risk_score < 90 THEN 1 ELSE 0 END) as medium_risk,
        SUM(CASE WHEN risk_score < 70 THEN 1 ELSE 0 END) as low_risk
      FROM detections
    `,
    recent24h: 'SELECT COUNT(*) as count FROM detections WHERE timestamp >= datetime("now", "-1 day")',
    recentHour: 'SELECT COUNT(*) as count FROM detections WHERE timestamp >= datetime("now", "-1 hour")'
  };

  const stats = {};

  // Execute all queries
  db.get(queries.total, [], (err, row) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    stats.total = row.total;

    db.all(queries.byType, [], (err, rows) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      stats.byType = rows.reduce((acc, row) => {
        acc[row.detected_type] = row.count;
        return acc;
      }, {});

      db.all(queries.byUser, [], (err, rows) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        stats.byUser = rows.reduce((acc, row) => {
          acc[row.username] = row.count;
          return acc;
        }, {});

        db.get(queries.byRisk, [], (err, row) => {
          if (err) return res.status(500).json({ error: 'Database error' });
          stats.byRisk = {
            high: row.high_risk || 0,
            medium: row.medium_risk || 0,
            low: row.low_risk || 0
          };

          db.get(queries.recent24h, [], (err, row) => {
            if (err) return res.status(500).json({ error: 'Database error' });
            stats.recent24h = row.count;

            db.get(queries.recentHour, [], (err, row) => {
              if (err) return res.status(500).json({ error: 'Database error' });
              stats.recentHour = row.count;

              res.json({
                success: true,
                stats
              });
            });
          });
        });
      });
    });
  });
});

/**
 * GET /api/types
 * Get all detection types
 */
app.get('/api/types', authenticateToken, (req, res) => {
  db.all('SELECT DISTINCT detected_type FROM detections ORDER BY detected_type', [], (err, rows) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    res.json({
      success: true,
      types: rows.map(row => row.detected_type)
    });
  });
});

/**
 * DELETE /api/detections/:id
 * Delete a specific detection (admin only)
 */
app.delete('/api/detections/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  db.run('DELETE FROM detections WHERE id = ?', [id], function(err) {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: 'Detection not found' });
    }

    res.json({
      success: true,
      message: 'Detection deleted successfully'
    });
  });
});

/**
 * GET /api/health
 * Health check endpoint
 */
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'running',
    timestamp: new Date().toISOString(),
    database: db ? 'connected' : 'disconnected'
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
});

// Start server
async function start() {
  try {
    await initializeDatabase();
    
    app.listen(PORT, () => {
      console.log(`🚀 SecurityWatch API running on port ${PORT}`);
      console.log(`📊 Dashboard should connect to: http://localhost:${PORT}`);
      console.log(`🔒 JWT authentication enabled`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down API server...');
  if (db) {
    db.close((err) => {
      if (err) {
        console.error('Error closing database:', err);
      }
      console.log('Database connection closed');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
});

start();
