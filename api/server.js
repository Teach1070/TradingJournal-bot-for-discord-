/**
 * REST API Server for SecurityWatch Dashboard
 * PostgreSQL version for production
 */

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const {
    initializeDatabase,
    saveDetection,
    getDetections,
    getStats,
    getDetectionById,
    deleteDetection,
    getDetectionTypes,
    closeConnection
} = require('../src/services/postgresService');

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this';

// Middleware
app.use(cors());
app.use(bodyParser.json());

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

app.post('/api/auth/login', async (req, res) => {
    try {
        const { password } = req.body;
        const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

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

// Create new detection (called by bot)
app.post('/api/detections', async (req, res) => {
    try {
        const detection = await saveDetection(req.body);
        res.json({ success: true, detection });
    } catch (error) {
        console.error('Error creating detection:', error);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Get all detections
app.get('/api/detections', authenticateToken, async (req, res) => {
    try {
        const { limit, type, user_id, from_date, to_date, min_risk } = req.query;
        
        const filters = {
            limit: limit ? parseInt(limit) : undefined,
            type,
            userId: user_id,
            fromDate: from_date,
            toDate: to_date,
            minRisk: min_risk ? parseInt(min_risk) : undefined
        };

        const detections = await getDetections(filters);
        
        res.json({
            success: true,
            count: detections.length,
            detections
        });
    } catch (error) {
        console.error('Error getting detections:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get detection by ID
app.get('/api/detections/:id', authenticateToken, async (req, res) => {
    try {
        const detection = await getDetectionById(req.params.id);
        
        if (!detection) {
            return res.status(404).json({ error: 'Detection not found' });
        }

        res.json({ success: true, detection });
    } catch (error) {
        console.error('Error getting detection:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get statistics
app.get('/api/stats', authenticateToken, async (req, res) => {
    try {
        const stats = await getStats();
        res.json({ success: true, stats });
    } catch (error) {
        console.error('Error getting stats:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get detection types
app.get('/api/types', authenticateToken, async (req, res) => {
    try {
        const types = await getDetectionTypes();
        res.json({ success: true, types });
    } catch (error) {
        console.error('Error getting types:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Delete detection
app.delete('/api/detections/:id', authenticateToken, async (req, res) => {
    try {
        const detection = await deleteDetection(req.params.id);
        
        if (!detection) {
            return res.status(404).json({ error: 'Detection not found' });
        }

        res.json({ success: true, message: 'Detection deleted successfully' });
    } catch (error) {
        console.error('Error deleting detection:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        status: 'running',
        timestamp: new Date().toISOString(),
        database: 'connected'
    });
});

// Error handling
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ success: false, error: 'Internal server error' });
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
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down API server...');
    await closeConnection();
    process.exit(0);
});

start();
