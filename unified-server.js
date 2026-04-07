/**
 * Unified Server - SecurityWatch + Economic Calendar ONLY
 * Simplified version without trading features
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

const { SecurityWatch } = require('./security-watch-module/dist');
const { getEconomicCalendar } = require('./src/services/newsService');

// PostgreSQL service (optional)
let pgService = null;
if (process.env.DATABASE_URL) {
    try {
        pgService = require('./src/services/postgresService');
    } catch (e) {
        console.warn('PostgreSQL module not available:', e.message);
    }
}

// ========== DISCORD BOT ==========
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages
    ],
    partials: [Partials.Channel]
});

const securityWatch = new SecurityWatch({
    enabledPatterns: 'all',
    riskThreshold: 40,
    silent: true,
    onDetection: async (detection) => {
        console.log(`🔒 [SecurityWatch] ${detection.detectedType} from ${detection.username} (risk: ${detection.riskScore})`);
        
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
                console.error('DB save error:', err.message);
            }
        }
    }
});

client.commands = new Collection();

// Load ONLY essential commands (no trading)
const ALLOWED_COMMANDS = ['help.js', 'economic.js'];
const commandsPath = path.join(__dirname, 'src', 'commands');

if (fs.existsSync(commandsPath)) {
    const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));
    for (const file of commandFiles) {
        if (!ALLOWED_COMMANDS.includes(file)) {
            console.log(`[CMD] Skipped: ${file}`);
            continue;
        }
        
        const filePath = path.join(commandsPath, file);
        try {
            const command = require(filePath);
            if ('name' in command && 'execute' in command) {
                client.commands.set(command.name, command);
                console.log(`[CMD] Loaded: !${command.name}`);
            }
        } catch (error) {
            console.error(`[ERROR] Failed to load ${file}:`, error.message);
        }
    }
}

// Bot Events
client.once('ready', async () => {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`✅ Bot online! ${client.user.tag}`);
    console.log(`📊 Commands: ${client.commands.size}`);
    console.log(`🌐 Servers: ${client.guilds.cache.size}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    if (pgService) {
        try {
            await pgService.initializeDatabase();
            console.log('🐘 PostgreSQL connected');
        } catch (error) {
            console.error('❌ PostgreSQL failed:', error.message);
        }
    } else {
        console.log('ℹ️ No DATABASE_URL - running without persistence');
    }

    try {
        await securityWatch.initialize();
        console.log('🔒 SecurityWatch active');
    } catch (error) {
        console.error('❌ SecurityWatch failed:', error.message);
    }

    // Schedule daily calendar at 00:01 Paris time
    cron.schedule('1 0 * * *', async () => {
        console.log('[CRON] Sending daily calendar...');
        try {
            const embed = await getEconomicCalendar(DateTime.now());
            for (const guild of client.guilds.cache.values()) {
                const ch = guild.channels.cache.find(c => c.name === 'trading-calender' && c.type === ChannelType.GuildText);
                if (ch) await ch.send({ embeds: [embed] });
            }
        } catch (e) {
            console.error('[CRON] Calendar error:', e.message);
        }
    }, { timezone: 'Europe/Paris' });
    
    console.log('[CRON] Daily calendar scheduled (00:01 Paris)');
});

client.on('messageCreate', async message => {
    if (message.author.bot) return;

    // SecurityWatch scan
    try {
        await securityWatch.scanMessage(message);
    } catch (error) {
        // Silent fail
    }

    // Commands
    if (!message.content.startsWith('!')) return;
    const args = message.content.slice(1).trim().split(/ +/);
    const commandName = args.shift().toLowerCase();

    const command = client.commands.get(commandName);
    if (!command) return;

    try {
        await command.execute(message, args);
    } catch (error) {
        console.error(`Command error ${commandName}:`, error.message);
    }
});

// Login
const discordToken = process.env.DISCORD_TOKEN;
if (!discordToken) {
    console.error('❌ DISCORD_TOKEN not set!');
} else {
    client.login(discordToken).catch(err => {
        console.error('❌ Discord login failed:', err.message);
    });
}

// ========== EXPRESS SERVER ==========
const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'change-this-secret';

app.use(cors());
app.use(express.json());

// Auth middleware
function authenticateToken(req, res, next) {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Token required' });
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid token' });
        req.user = user;
        next();
    });
}

// API Routes
app.post('/api/auth/login', async (req, res) => {
    const { password } = req.body;
    if (password === (process.env.ADMIN_PASSWORD || 'admin123')) {
        const token = jwt.sign({ username: 'admin' }, JWT_SECRET, { expiresIn: '24h' });
        res.json({ success: true, token });
    } else {
        res.status(401).json({ success: false, error: 'Invalid password' });
    }
});

app.get('/api/detections', authenticateToken, async (req, res) => {
    try {
        const detections = pgService ? await pgService.getDetections(req.query) : [];
        res.json({ success: true, count: detections.length, detections });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/stats', authenticateToken, async (req, res) => {
    try {
        const stats = pgService ? await pgService.getStats() : { total: 0 };
        res.json({ success: true, stats });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        bot: client.user ? 'online' : 'connecting',
        database: pgService ? 'connected' : 'none',
        timestamp: new Date().toISOString()
    });
});

// Health check for Railway
app.get('/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        bot: client.user ? 'online' : 'connecting',
        timestamp: new Date().toISOString()
    });
});

// Simple dashboard page
app.get('/', (req, res) => {
    res.send(`
    <!DOCTYPE html>
    <html>
    <head>
        <title>SecurityWatch</title>
        <style>
            body { font-family: system-ui; max-width: 800px; margin: 50px auto; padding: 20px; background: #1a1a2e; color: #eee; }
            .card { background: #16213e; padding: 20px; border-radius: 12px; margin: 20px 0; }
            .online { color: #4ecca3; } .offline { color: #e74c3c; }
            code { background: #0f3460; padding: 4px 8px; border-radius: 4px; }
            a { color: #4ecca3; }
        </style>
    </head>
    <body>
        <h1>🔒 SecurityWatch Bot</h1>
        <div class="card">
            <h2>Status: <span class="${client.user ? 'online' : 'offline'}">${client.user ? '✅ Online' : '⏳ Connecting...'}</span></h2>
            <p>Bot: ${client.user ? client.user.tag : 'Not connected'}</p>
            <p>Database: ${pgService ? '🐘 PostgreSQL' : '⚠️ In-memory'}</p>
            <p>Commands loaded: ${client.commands.size}</p>
        </div>
        <div class="card">
            <h3>Features:</h3>
            <ul>
                <li>🔍 Auto-scan messages for sensitive data</li>
                <li>📅 Daily economic calendar (00:01 Paris)</li>
                <li>🛡️ Real-time security monitoring</li>
            </ul>
        </div>
        <div class="card">
            <h3>API:</h3>
            <p><code>GET /api/health</code> - Status check</p>
            <p><code>POST /api/auth/login</code> - Get JWT token</p>
            <p><code>GET /api/detections</code> - List detections (auth required)</p>
        </div>
        <p><small>Discord: <a href="https://discord.com/developers/applications" target="_blank">Developer Portal</a></small></p>
    </body>
    </html>
    `);
});

app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`🌐 http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down...');
    if (pgService) await pgService.closeConnection().catch(() => {});
    await securityWatch.close().catch(() => {});
    await client.destroy().catch(() => {});
    process.exit(0);
});
