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
const { getEconomicCalendar, clearCalendarCache } = require('./src/services/newsService');
const { createBotInfoChannel } = require('./src/utils/botSetup');

// Clear cache on startup to ensure fresh data
clearCalendarCache();
console.log('[CACHE] Calendar cache cleared on startup');

// PostgreSQL service (optional) - only if DATABASE_URL is a valid postgresql:// URL
let pgService = null;
const dbUrl = process.env.DATABASE_URL;
if (dbUrl && dbUrl.startsWith('postgresql://')) {
    try {
        pgService = require('./src/services/postgresService');
        console.log('🐘 PostgreSQL module loaded');
    } catch (e) {
        console.warn('PostgreSQL module not available:', e.message);
        pgService = null;
    }
} else if (dbUrl) {
    console.log('ℹ️ DATABASE_URL is set but not a valid postgresql:// URL, using memory storage');
}

// In-memory storage for detections (when no PostgreSQL)
const memoryDetections = [];
const memoryStats = {
    total: 0,
    byType: {},
    byRisk: { high: 0, medium: 0, low: 0 },
    uniqueUsers: new Set()
};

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
        
        // Save to memory (always)
        const detectionRecord = {
            id: Date.now().toString(),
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
        };
        memoryDetections.unshift(detectionRecord); // Add to beginning
        if (memoryDetections.length > 1000) memoryDetections.pop(); // Keep last 1000
        
        // Update stats
        memoryStats.total++;
        memoryStats.byType[detection.detectedType] = (memoryStats.byType[detection.detectedType] || 0) + 1;
        memoryStats.uniqueUsers.add(detection.userId);
        if (detection.riskScore >= 80) memoryStats.byRisk.high++;
        else if (detection.riskScore >= 50) memoryStats.byRisk.medium++;
        else memoryStats.byRisk.low++;
        
        // Also save to PostgreSQL if available
        if (pgService) {
            try {
                await pgService.saveDetection(detectionRecord);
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
        console.log('ℹ️ No DATABASE_URL - using in-memory storage (data lost on restart)');
    }
    
    console.log('🔇 SecurityWatch: SILENT MODE (detections logged to dashboard only, no public warnings)');

    try {
        await securityWatch.initialize();
        console.log('🔒 SecurityWatch active');
    } catch (error) {
        console.error('❌ SecurityWatch failed:', error.message);
    }

    // Create calendar channel and scan historical messages in all guilds
    for (const guild of client.guilds.cache.values()) {
        try {
            await createBotInfoChannel(guild);
            console.log(`📅 Channel created/checked for: ${guild.name}`);
        } catch (error) {
            console.error(`❌ Failed to create channel in ${guild.name}:`, error.message);
        }
        
        // Scan historical messages for sensitive data
        await scanHistoricalMessages(guild);
    }

    // Store for tracking reminded events (to avoid duplicates)
    const remindedEvents = new Set();

    // Schedule daily calendar at 00:01 Paris time
    cron.schedule('1 0 * * *', async () => {
        console.log('[CRON] Sending daily calendar...');
        remindedEvents.clear(); // Clear reminded events at start of new day
        try {
            await postDailyCalendarToAllGuilds();
        } catch (e) {
            console.error('[CRON] Calendar error:', e.message);
        }
    }, { timezone: 'Europe/Paris' });
    
    // Schedule reminder checker every minute (5 min before high/medium events)
    cron.schedule('* * * * *', async () => {
        await checkUpcomingEvents(remindedEvents);
    }, { timezone: 'Europe/Paris' });
    
    console.log('[CRON] Daily calendar scheduled (00:01 Paris)');
    console.log('[CRON] Event reminders scheduled (5 min before high/medium impact)');
});

// Create channel when bot joins new server
client.on('guildCreate', async (guild) => {
    console.log(`[NEW] Joined server: ${guild.name}`);
    try {
        await createBotInfoChannel(guild);
        console.log(`📅 Channel created for new server: ${guild.name}`);
    } catch (error) {
        console.error(`❌ Failed to create channel in new server ${guild.name}:`, error.message);
    }
    
    // Scan historical messages for sensitive data
    await scanHistoricalMessages(guild);
});

client.on('messageCreate', async message => {
    if (message.author.bot) return;

    // SecurityWatch scan - Silent mode (no public warnings)
    try {
        const result = await securityWatch.scanMessage(message);
        if (result.detected) {
            console.log(`[SCAN] 🔒 DETECTED ${result.detections.length} patterns from ${message.author.username}`);
            // Silently logged to memory/DB for dashboard only - NO public warning
        }
    } catch (error) {
        console.error('[SCAN] Error:', error.message);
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
        let detections;
        if (pgService) {
            detections = await pgService.getDetections(req.query);
        } else {
            // Filter from memory
            detections = memoryDetections;
            if (req.query.type) {
                detections = detections.filter(d => d.detectedType === req.query.type);
            }
            if (req.query.min_risk) {
                detections = detections.filter(d => d.riskScore >= parseInt(req.query.min_risk));
            }
            if (req.query.limit) {
                detections = detections.slice(0, parseInt(req.query.limit));
            }
        }
        res.json({ success: true, count: detections.length, detections });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/stats', authenticateToken, async (req, res) => {
    try {
        let stats;
        if (pgService) {
            stats = await pgService.getStats();
        } else {
            // Calculate from memory
            const today = new Date().toDateString();
            const todayCount = memoryDetections.filter(d => new Date(d.timestamp).toDateString() === today).length;
            stats = {
                total: memoryStats.total,
                today: todayCount,
                uniqueUsers: memoryStats.uniqueUsers.size,
                byType: memoryStats.byType,
                byRisk: memoryStats.byRisk
            };
        }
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

// Serve static files (with absolute path for Railway)
const publicPath = path.join(__dirname, 'public');
app.use(express.static(publicPath));

// Dashboard route
app.get('/', (req, res) => {
    const dashboardPath = path.join(__dirname, 'public', 'dashboard.html');
    if (fs.existsSync(dashboardPath)) {
        res.sendFile(dashboardPath);
    } else {
        res.status(500).send('Dashboard file not found. Path: ' + dashboardPath);
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`🌐 http://localhost:${PORT}`);
});

// ========== EVENT REMINDER FUNCTIONS ==========

// Check for upcoming events (runs every minute)
async function checkUpcomingEvents(remindedEvents) {
    try {
        // Use Europe/Paris timezone for the date
        const now = DateTime.now().setZone('Europe/Paris');
        const todayDate = now.toJSDate();
        const events = await getEconomicCalendar(todayDate);
        if (!events || events.length === 0) {
            console.log('[REMINDER] No events found for today');
            return;
        }
        console.log(`[REMINDER] ===== CHECKING at ${now.toFormat('HH:mm:ss')} =====`);
        console.log(`[REMINDER] Total events today: ${events.length}`);

        // Count high/medium/low events (for reminders) - INCLUDING LOW FOR TEST
        const highMediumEvents = events.filter(e => e.impact === 'high' || e.impact === 'medium' || e.impact === 'low');
        console.log(`[REMINDER] High/Medium/Low impact events: ${highMediumEvents.length}`);
        
        // Show all events with their times for debugging
        events.forEach(event => {
            const hasTime = event.eventDateTimeUtc ? '✓' : '✗';
            console.log(`[REMINDER]   - "${event.event}" (${event.impact}) - Time: "${event.time}" - Has time: ${hasTime}`);
        });

        for (const event of highMediumEvents) {
            if (!event.eventDateTimeUtc) {
                console.log(`[REMINDER] ⚠️ "${event.event}" has no datetime - skipping`);
                continue;
            }

            const eventTime = DateTime.fromISO(event.eventDateTimeUtc, { zone: 'utc' }).setZone('Europe/Paris');
            const timeDiff = eventTime.toMillis() - now.toMillis();
            const minutesAway = Math.round(timeDiff / 60000);

            console.log(`[REMINDER] ⏰ "${event.event}" - ${minutesAway} min away (target: 4-5 min)`);

            // Check if event is between 4-5 minutes away (to avoid double reminders)
            if (timeDiff > 4 * 60 * 1000 && timeDiff <= 5 * 60 * 1000) {
                const eventKey = `${event.date}-${event.time}-${event.event}`;
                
                if (!remindedEvents.has(eventKey)) {
                    console.log(`[REMINDER] 🔴 SENDING REMINDER for "${event.event}"!`);
                    remindedEvents.add(eventKey);
                    await sendEventReminder(event);
                } else {
                    console.log(`[REMINDER] Already reminded for "${event.event}"`);
                }
            }
        }
    } catch (error) {
        console.error('[REMINDER] Error checking upcoming events:', error.message);
    }
}

// Send event reminder to all guilds
async function sendEventReminder(event) {
    const flag = getFlagEmoji(event.country);
    const impactEmoji = formatImpact(event.impact);
    const impactText = event.impact === 'high' ? 'HIGH IMPACT' : event.impact === 'medium' ? 'MEDIUM IMPACT' : 'LOW IMPACT';
    
    const embed = new EmbedBuilder()
        .setColor(event.impact === 'high' ? '#FF0000' : event.impact === 'medium' ? '#FF6600' : '#2ecc71')
        .setTitle(`${impactEmoji} ${impactText} Event in 5 Minutes`)
        .setDescription(
            `**${flag} ${event.event}**\n` +
            `🕒 Time: ${formatEventTime(event)} (Paris)\n` +
            `📊 Impact: ${impactText}`
        )
        .setTimestamp();

    // Post to all guilds' trading-calendar channels
    for (const guild of client.guilds.cache.values()) {
        const calendarChannel = guild.channels.cache.find(
            c => c.name === 'trading-calender' && c.type === ChannelType.GuildText
        );

        if (calendarChannel) {
            try {
                await calendarChannel.send({
                    content: '@everyone ⏰ Upcoming economic event!',
                    embeds: [embed]
                });
                console.log(`[REMINDER] Sent reminder for "${event.event}" in ${guild.name}`);
            } catch (error) {
                console.error(`[REMINDER] Failed to send reminder in ${guild.name}:`, error.message);
            }
        }
    }
}

// Helper function to get currency flag emoji
function getFlagEmoji(currency) {
    const flags = {
        'USD': '🇺🇸', 'EUR': '🇪🇺', 'JPY': '🇯🇵', 'GBP': '🇬🇧', 'CHF': '🇨🇭',
        'CAD': '🇨🇦', 'AUD': '🇦🇺', 'NZD': '🇳🇿', 'CNY': '🇨🇳', 'ALL': '🗓️'
    };
    return flags[currency] || '🌐';
}

// Helper function to format impact with emojis
function formatImpact(impact) {
    if (impact === 'high') return '🔴';
    if (impact === 'medium') return '🟠';
    if (impact === 'low') return '🟡';
    return '⚪️';
}

// Helper function to format event time
function formatEventTime(event) {
    if (event.eventDateTimeUtc) {
        return DateTime.fromISO(event.eventDateTimeUtc, { zone: 'utc' })
            .setZone('Europe/Paris')
            .toFormat('HH:mm');
    }
    return event.time || 'All Day';
}

// ========== DAILY CALENDAR POST ==========

async function postDailyCalendarToAllGuilds() {
    try {
        // Use Europe/Paris timezone for the date
        const today = DateTime.now().setZone('Europe/Paris');
        const todayStr = today.toFormat('yyyy-MM-dd');
        const todayDate = today.toJSDate();

        const events = await getEconomicCalendar(todayDate);

        if (!events || events.length === 0) {
            console.log('[CRON] No economic events for today.');
            return;
        }

        // Filter high and medium impact events for @everyone mention
        const importantEvents = events.filter(e => e.impact === 'high' || e.impact === 'medium');
        const mentionEveryone = importantEvents.length > 0;

        // Build embed
        const embed = new EmbedBuilder()
            .setColor('#FF6600')
            .setTitle(`📅 Economic Calendar - ${todayStr}`)
            .setURL(`https://www.forexfactory.com/calendar?day=${today.toFormat('MMM').toLowerCase()}${today.day}.${today.year}`)
            .setDescription('Key economic events for today (times in Paris timezone).\n🔴 High | 🟠 Medium | 🟡 Low')
            .setTimestamp()
            .setFooter({ text: 'Data from forexfactory.com' });

        let description = '';
        let lastTime = '';

        events.forEach(event => {
            const timeLabel = formatEventTime(event);
            if (timeLabel !== lastTime) {
                lastTime = timeLabel;
                if (description !== '') description += '\n';
                description += `**🕒 ${timeLabel}**\n`;
            }

            const flag = getFlagEmoji(event.country);
            const impactEmoji = formatImpact(event.impact);
            const impactLabel = event.impact === 'high' ? 'High' : event.impact === 'medium' ? 'Medium' : 'Low';
            const eventName = event.url ? `[${event.event}](${event.url})` : event.event;

            description += `${impactEmoji} ${flag} ${eventName} (${impactLabel})\n`;

            const details = [];
            if (event.actual) details.push(`Actual: \`${event.actual}\``);
            if (event.estimate) details.push(`Forecast: \`${event.estimate}\``);
            if (event.prev) details.push(`Previous: \`${event.prev}\``);
            if (details.length) {
                description += `> ${details.join(' | ')}\n`;
            }
        });

        if (description.length > 4096) {
            description = description.substring(0, 4090) + '...';
        }

        embed.setDescription(description || 'No events to display.');

        // Post to all guilds' trading-calender channels
        for (const guild of client.guilds.cache.values()) {
            const calendarChannel = guild.channels.cache.find(
                c => c.name === 'trading-calender' && c.type === ChannelType.GuildText
            );

            if (calendarChannel) {
                try {
                    const content = mentionEveryone ? '@everyone 📢 Important economic events today!' : '';
                    await calendarChannel.send({ content, embeds: [embed] });
                    console.log(`[CRON] Posted calendar to #trading-calender in ${guild.name}`);
                } catch (error) {
                    console.error(`[CRON] Failed to post calendar in ${guild.name}:`, error.message);
                }
            } else {
                console.warn(`[CRON] No #trading-calender channel found in ${guild.name}`);
            }
        }

    } catch (error) {
        console.error('[CRON] Error posting daily calendar:', error);
    }
}

// ========== HISTORICAL MESSAGE SCANNER ==========

async function scanHistoricalMessages(guild) {
    console.log(`[HISTORY] Starting historical message scan for guild: ${guild.name}`);
    
    try {
        // Get all text channels
        const textChannels = guild.channels.cache.filter(
            channel => channel.type === ChannelType.GuildText
        );

        let totalMessagesScanned = 0;
        let totalDetections = 0;

        for (const [, channel] of textChannels) {
            try {
                // Check bot permissions
                const botMember = guild.members.cache.get(client.user.id);
                if (!botMember) continue;
                
                const permissions = channel.permissionsFor(botMember);
                if (!permissions || !permissions.has('ViewChannel') || !permissions.has('ReadMessageHistory')) {
                    console.log(`[HISTORY] Skipping #${channel.name} - missing permissions`);
                    continue;
                }

                console.log(`[HISTORY] Scanning #${channel.name}...`);
                
                // Fetch messages (last 1000 messages per channel)
                let lastId = null;
                let messages = [];
                const batchSize = 100;
                const maxMessages = 1000;

                while (messages.length < maxMessages) {
                    const options = { limit: batchSize };
                    if (lastId) options.before = lastId;

                    const fetched = await channel.messages.fetch(options);
                    if (fetched.size === 0) break;

                    messages = messages.concat([...fetched.values()]);
                    lastId = fetched.last().id;

                    // Small delay to respect rate limits
                    await new Promise(resolve => setTimeout(resolve, 500));
                }

                console.log(`[HISTORY] Fetched ${messages.length} messages from #${channel.name}`);

                // Process messages
                for (const message of messages) {
                    if (message.author.bot) continue;

                    // Scan with SecurityWatch
                    try {
                        const result = await securityWatch.scanMessage(message);
                        if (result && result.detected) {
                            totalDetections++;
                        }
                    } catch (error) {
                        console.error(`[HISTORY] SecurityWatch error for message ${message.id}:`, error.message);
                    }

                    totalMessagesScanned++;
                }

            } catch (error) {
                console.error(`[HISTORY] Error scanning channel #${channel.name}:`, error.message);
            }
        }

        console.log(`[HISTORY] ✅ Scan complete for ${guild.name}:`);
        console.log(`    - Messages scanned: ${totalMessagesScanned}`);
        console.log(`    - Security detections: ${totalDetections}`);

    } catch (error) {
        console.error(`[HISTORY] ❌ Error scanning guild ${guild.name}:`, error.message);
    }
}

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down...');
    if (pgService) await pgService.closeConnection().catch(() => {});
    await securityWatch.close().catch(() => {});
    await client.destroy().catch(() => {});
    process.exit(0);
});
