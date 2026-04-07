/**
 * Unified Server - Discord Bot + SecurityWatch API + Dashboard
 * For Railway deployment
 */

require('dotenv').config();
const { Client, GatewayIntentBits, Partials, Collection, EmbedBuilder, ChannelType } = require('discord.js');
const fs = require('fs');
const path = require('path');
const cron = require('node-cron');
const { DateTime } = require('luxon');
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const { createBotInfoChannel } = require('./src/utils/botSetup');
const { SecurityWatch } = require('./security-watch-module/dist');
const { getEconomicCalendar } = require('./src/services/newsService');

// Import PostgreSQL service
let pgService = null;
if (process.env.DATABASE_URL) {
    pgService = require('./src/services/postgresService');
}

// ========== DISCORD BOT SETUP ==========
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages
    ],
    partials: [Partials.Channel]
});

// Initialize SecurityWatch
const securityWatch = new SecurityWatch({
    databasePath: './security-detections.db',
    enabledPatterns: 'all',
    riskThreshold: 40,
    silent: true,
    onDetection: async (detection) => {
        console.log(`🔒 [SecurityWatch] Detected ${detection.detectedType} from ${detection.username} (risk: ${detection.riskScore})`);
        
        if (pgService) {
            try {
                await pgService.saveDetection({
                    userId: detection.userId,
                    username: detection.username,
                    channelId: detection.channelId,
                    channelName: detection.channelName,
                    guildId: detection.guildId,
                    guildName: detection.guildName,
                    detectedType: detection.detectedType,
                    matchedPattern: detection.matchedPattern,
                    matchedValue: detection.matchedValue,
                    riskScore: detection.riskScore,
                    context: detection.context,
                    messageContent: detection.messageContent,
                    messageId: detection.messageId,
                    timestamp: new Date()
                });
            } catch (err) {
                console.error('Error saving to PostgreSQL:', err.message);
            }
        }
    }
});

client.commands = new Collection();

// --- Command Loading ---
const SKIP_COMMANDS_IN_PROD = process.env.SKIP_TRADING_COMMANDS === 'true' ? [
    'analyze.js', 'best.js', 'calendar.js', 'compare.js', 
    'export.js', 'leaderboard.js', 'month.js', 'pnl.js', 
    'rank.js', 'reset.js', 'stats.js', 'today.js', 'week.js', 'worst.js'
] : [];

const commandsPath = path.join(__dirname, 'src', 'commands');
if (fs.existsSync(commandsPath)) {
    const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));
    for (const file of commandFiles) {
        if (SKIP_COMMANDS_IN_PROD.includes(file)) {
            console.log(`[CMD] Skipped (trading): ${file}`);
            continue;
        }
        
        const filePath = path.join(commandsPath, file);
        try {
            const command = require(filePath);
            if ('name' in command && 'execute' in command) {
                client.commands.set(command.name, command);
                console.log(`[CMD] Loaded: !${command.name}`);
            } else {
                console.warn(`[WARN] Command at ${filePath} missing "name" or "execute".`);
            }
        } catch (error) {
            console.error(`[ERROR] Failed to load command ${file}: ${error.message}`);
        }
    }
} else {
    console.warn("[WARN] 'src/commands' directory not found.");
}

// --- Bot Event Handlers ---
client.once('ready', async () => {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`✅ Bot is online! Logged in as ${client.user.tag}`);
    console.log(`📊 Loaded ${client.commands.size} commands.`);
    console.log(`🌐 Active in ${client.guilds.cache.size} server(s).`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    if (pgService) {
        try {
            await pgService.initializeDatabase();
            console.log('🐘 PostgreSQL initialized');
        } catch (error) {
            console.error('❌ Failed to initialize PostgreSQL:', error);
        }
    }

    try {
        await securityWatch.initialize();
        console.log('🔒 SecurityWatch initialized - monitoring enabled');
    } catch (error) {
        console.error('❌ Failed to initialize SecurityWatch:', error);
    }

    for (const guild of client.guilds.cache.values()) {
        await createBotInfoChannel(guild);
        await scanHistoricalMessages(guild);
    }

    scheduleDailyCalendar();
});

client.on('guildCreate', async (guild) => {
    console.log(`[NEW] Joined server: ${guild.name} (${guild.id})`);
    await createBotInfoChannel(guild);
    await scanHistoricalMessages(guild);
});

client.on('messageCreate', async message => {
    if (message.author.bot) return;

    try {
        await securityWatch.scanMessage(message);
    } catch (error) {
        console.error('❌ SecurityWatch scan error:', error);
    }

    if (!message.content.startsWith('!')) return;

    const args = message.content.slice(1).trim().split(/ +/);
    const commandName = args.shift().toLowerCase();

    const command = client.commands.get(commandName);
    if (!command) return;

    try {
        await command.execute(message, args);
    } catch (error) {
        console.error(`[ERROR] Command '${commandName}':`, error);
        await message.reply('❌ An error occurred while executing this command.');
    }
});

// --- Login ---
const discordToken = process.env.DISCORD_TOKEN;
if (!discordToken) {
    console.error('❌ DISCORD_TOKEN is not set! Bot will not connect to Discord.');
} else {
    client.login(discordToken).catch(error => {
        console.error('❌ Failed to login to Discord:', error.message);
    });
}

// ========== EXPRESS API + DASHBOARD SETUP ==========
const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this';

app.use(cors());
app.use(express.json());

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

// ========== API ENDPOINTS ==========

// Auth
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
            res.json({ success: true, token, user: { username: 'admin', role: 'admin' } });
        } else {
            res.status(401).json({ success: false, error: 'Invalid password' });
        }
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Create detection (called by bot)
app.post('/api/detections', async (req, res) => {
    try {
        if (pgService) {
            const detection = await pgService.saveDetection(req.body);
            res.json({ success: true, detection });
        } else {
            res.json({ success: true, detection: req.body });
        }
    } catch (error) {
        console.error('Error creating detection:', error);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Get all detections
app.get('/api/detections', authenticateToken, async (req, res) => {
    try {
        const { limit, type, user_id, from_date, to_date, min_risk } = req.query;
        
        if (pgService) {
            const filters = {
                limit: limit ? parseInt(limit) : undefined,
                type,
                userId: user_id,
                fromDate: from_date,
                toDate: to_date,
                minRisk: min_risk ? parseInt(min_risk) : undefined
            };
            const detections = await pgService.getDetections(filters);
            res.json({ success: true, count: detections.length, detections });
        } else {
            res.json({ success: true, count: 0, detections: [] });
        }
    } catch (error) {
        console.error('Error getting detections:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get detection by ID
app.get('/api/detections/:id', authenticateToken, async (req, res) => {
    try {
        if (pgService) {
            const detection = await pgService.getDetectionById(req.params.id);
            if (!detection) {
                return res.status(404).json({ error: 'Detection not found' });
            }
            res.json({ success: true, detection });
        } else {
            res.status(404).json({ error: 'Detection not found' });
        }
    } catch (error) {
        console.error('Error getting detection:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get statistics
app.get('/api/stats', authenticateToken, async (req, res) => {
    try {
        if (pgService) {
            const stats = await pgService.getStats();
            res.json({ success: true, stats });
        } else {
            res.json({ success: true, stats: { total: 0, byType: {}, byRisk: {} } });
        }
    } catch (error) {
        console.error('Error getting stats:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get detection types
app.get('/api/types', authenticateToken, async (req, res) => {
    try {
        if (pgService) {
            const types = await pgService.getDetectionTypes();
            res.json({ success: true, types });
        } else {
            res.json({ success: true, types: [] });
        }
    } catch (error) {
        console.error('Error getting types:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Delete detection
app.delete('/api/detections/:id', authenticateToken, async (req, res) => {
    try {
        if (pgService) {
            const detection = await pgService.deleteDetection(req.params.id);
            if (!detection) {
                return res.status(404).json({ error: 'Detection not found' });
            }
        }
        res.json({ success: true, message: 'Detection deleted successfully' });
    } catch (error) {
        console.error('Error deleting detection:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// API Health check
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        status: 'running',
        bot: client.user ? 'online' : 'connecting',
        timestamp: new Date().toISOString(),
        database: pgService ? 'connected' : 'not configured'
    });
});

// ========== SERVE DASHBOARD ==========
const dashboardPath = path.join(__dirname, 'security-watch-dashboard', 'dist');

// Serve static files from dashboard dist folder
if (fs.existsSync(dashboardPath)) {
    app.use(express.static(dashboardPath));
    
    // Serve index.html for all non-API routes (SPA support)
    app.get('*', (req, res) => {
        if (!req.path.startsWith('/api/') && !req.path.startsWith('/health')) {
            res.sendFile(path.join(dashboardPath, 'index.html'));
        } else {
            res.status(404).json({ error: 'Not found' });
        }
    });
    
    console.log(`📊 Dashboard will be served from: ${dashboardPath}`);
} else {
    // Fallback: simple HTML page when dashboard is not built
    console.warn(`⚠️ Dashboard not found at: ${dashboardPath}`);
    console.warn('   Dashboard will show placeholder page');
    
    app.get('/', (req, res) => {
        res.send(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>SecurityWatch Bot</title>
            <style>
                body { font-family: Arial, sans-serif; max-width: 800px; margin: 50px auto; padding: 20px; }
                .status { padding: 20px; border-radius: 8px; margin: 20px 0; }
                .online { background: #d4edda; color: #155724; }
                .warning { background: #fff3cd; color: #856404; }
                code { background: #f4f4f4; padding: 2px 6px; border-radius: 3px; }
            </style>
        </head>
        <body>
            <h1>🔒 SecurityWatch Bot</h1>
            <div class="status ${client.user ? 'online' : 'warning'}">
                <h2>Bot Status: ${client.user ? '✅ Online' : '⏳ Connecting...'}</h2>
                <p>Bot: ${client.user ? client.user.tag : 'Not connected'}</p>
                <p>Database: ${pgService ? '🐘 PostgreSQL' : '⚠️ In-memory (no persistence)'}</p>
            </div>
            <h3>API Endpoints:</h3>
            <ul>
                <li><code>/health</code> - Health check</li>
                <li><code>/api/health</code> - API status</li>
                <li><code>/api/detections</code> - List detections (requires auth)</li>
                <li><code>/api/stats</code> - Statistics (requires auth)</li>
            </ul>
            <p><em>Note: Dashboard UI not built. Run <code>npm run build:dashboard</code> to build it.</em></p>
        </body>
        </html>
        `);
    });
}

// Legacy health check for Railway
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        bot: client.user ? 'online' : 'connecting',
        timestamp: new Date().toISOString()
    });
});

// Error handling
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ success: false, error: 'Internal server error' });
});

// ========== START SERVER ==========
app.listen(PORT, () => {
    console.log(`🚀 Unified server running on port ${PORT}`);
    console.log(`📊 Dashboard: http://localhost:${PORT}`);
    console.log(`🔌 API: http://localhost:${PORT}/api`);
    console.log(`🏥 Health: http://localhost:${PORT}/health`);
});

// ========== HELPER FUNCTIONS ==========

async function scanHistoricalMessages(guild) {
    console.log(`[HISTORY] Starting historical message scan for guild: ${guild.name}`);
    
    try {
        const textChannels = guild.channels.cache.filter(
            channel => channel.type === ChannelType.GuildText
        );

        let totalMessagesScanned = 0;
        let totalDetections = 0;

        for (const [channelId, channel] of textChannels) {
            try {
                const messages = await channel.messages.fetch({ limit: 100 });
                
                for (const [msgId, message] of messages) {
                    if (message.author.bot) continue;
                    
                    totalMessagesScanned++;
                    
                    try {
                        const detection = await securityWatch.scanMessage(message);
                        if (detection && detection.matches && detection.matches.length > 0) {
                            totalDetections++;
                        }
                    } catch (scanError) {
                        // Ignore scanning errors for individual messages
                    }
                }
            } catch (error) {
                console.warn(`[HISTORY] Could not fetch messages from #${channel.name}: ${error.message}`);
            }
        }

        console.log(`[HISTORY] Scan complete for ${guild.name}: ${totalMessagesScanned} messages scanned, ${totalDetections} detections found`);
    } catch (error) {
        console.error(`[HISTORY] Error scanning guild ${guild.name}:`, error);
    }
}

function scheduleDailyCalendar() {
    cron.schedule('1 0 * * *', async () => {
        console.log('[CRON] Running daily economic calendar job...');
        
        const now = DateTime.now().setZone('Europe/Paris');
        
        try {
            const calendar = await getEconomicCalendar(now);
            
            for (const guild of client.guilds.cache.values()) {
                const calendarChannel = guild.channels.cache.find(
                    ch => ch.name === 'trading-calender' && ch.type === ChannelType.GuildText
                );
                
                if (calendarChannel) {
                    try {
                        await calendarChannel.send({ embeds: [calendar] });
                        console.log(`[CRON] Calendar posted to ${guild.name}`);
                    } catch (error) {
                        console.error(`[CRON] Failed to post to ${guild.name}:`, error);
                    }
                }
            }
        } catch (error) {
            console.error('[CRON] Error fetching calendar:', error);
        }
    }, {
        timezone: 'Europe/Paris'
    });
    
    console.log('[CRON] Daily calendar scheduled for 00:01 Paris time');
}

// ========== GRACEFUL SHUTDOWN ==========
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down...');
    
    if (pgService) {
        try {
            await pgService.closeConnection();
            console.log('🐘 PostgreSQL connection closed');
        } catch (error) {
            console.error('❌ Error closing PostgreSQL:', error);
        }
    }
    
    try {
        await securityWatch.close();
        console.log('🔒 SecurityWatch closed');
    } catch (error) {
        console.error('❌ Error closing SecurityWatch:', error);
    }
    
    await client.destroy();
    console.log('🤖 Discord client destroyed');
    process.exit(0);
});
