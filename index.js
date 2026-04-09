require('dotenv').config();
const { Client, GatewayIntentBits, Partials, Collection, EmbedBuilder, ChannelType } = require('discord.js');
const fs = require('fs');
const path = require('path');
const cron = require('node-cron');
const { DateTime } = require('luxon');

const { createBotInfoChannel } = require('./src/utils/botSetup');
const { SecurityWatch } = require('./security-watch-module/dist');
const { getEconomicCalendar } = require('./src/services/newsService');

// Import PostgreSQL service (si DATABASE_URL est défini)
let pgService = null;
if (process.env.DATABASE_URL) {
    pgService = require('./src/services/postgresService');
}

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
        
        // Sauvegarder dans PostgreSQL si disponible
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
// Liste des commandes à ignorer en production (nécessitent sqlite3)
const SKIP_COMMANDS_IN_PROD = process.env.SKIP_TRADING_COMMANDS === 'true' ? [
    'analyze.js', 'best.js', 'calendar.js', 'compare.js', 
    'export.js', 'leaderboard.js', 'month.js', 'pnl.js', 
    'rank.js', 'reset.js', 'stats.js', 'today.js', 'week.js', 'worst.js'
] : [];

const commandsPath = path.join(__dirname, 'src', 'commands');
if (fs.existsSync(commandsPath)) {
    const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));
    for (const file of commandFiles) {
        // Ignorer les commandes trading si SKIP_TRADING_COMMANDS est true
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
            // Continuer même si une commande échoue (ne pas bloquer le bot)
        }
    }
} else {
    console.warn("[WARN] 'src/commands' directory not found.");
}

// --- Ready Event ---
client.once('ready', async () => {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`✅ Bot is online! Logged in as ${client.user.tag}`);
    console.log(`📊 Loaded ${client.commands.size} commands.`);
    console.log(`🌐 Active in ${client.guilds.cache.size} server(s).`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    // Initialize PostgreSQL if available
    if (pgService) {
        try {
            await pgService.initializeDatabase();
            console.log('🐘 PostgreSQL initialized');
        } catch (error) {
            console.error('❌ Failed to initialize PostgreSQL:', error);
        }
    }

    // Initialize SecurityWatch
    try {
        await securityWatch.initialize();
        console.log('🔒 SecurityWatch initialized - monitoring enabled');
    } catch (error) {
        console.error('❌ Failed to initialize SecurityWatch:', error);
    }

    // Create trading-calender channel and scan historical messages
    for (const guild of client.guilds.cache.values()) {
        await createBotInfoChannel(guild);
        await scanHistoricalMessages(guild);
    }

    // Schedule daily economic calendar post at 00:01 Paris time
    scheduleDailyCalendar();
});

// --- Guild Join Event (when bot joins a new server) ---
client.on('guildCreate', async (guild) => {
    console.log(`[NEW] Joined server: ${guild.name} (${guild.id})`);
    // Create trading-calender channel and scan historical messages
    await createBotInfoChannel(guild);
    await scanHistoricalMessages(guild);
});

// --- Message Handler ---
client.on('messageCreate', async message => {
    if (message.author.bot) return;

    // SecurityWatch: Scan all messages for sensitive data
    try {
        await securityWatch.scanMessage(message);
    } catch (error) {
        console.error('❌ SecurityWatch scan error:', error);
    }

    // Handle commands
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
    console.error('   Please set the DISCORD_TOKEN environment variable in Railway.');
} else {
    client.login(discordToken).catch(error => {
        console.error('❌ Failed to login to Discord:', error.message);
        if (error.message.includes('invalid token')) {
            console.error('   The DISCORD_TOKEN appears to be invalid.');
            console.error('   Please verify your bot token in the Discord Developer Portal.');
        }
        // Ne pas faire crasher l'application - le healthcheck serveur continue de tourner
    });
}

// --- Health Check Server (for Railway) ---
const http = require('http');
const healthServer = http.createServer((req, res) => {
    if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            status: 'ok',
            bot: client.user ? 'online' : 'connecting',
            timestamp: new Date().toISOString()
        }));
    } else {
        res.writeHead(404);
        res.end('Not found');
    }
});

const PORT = process.env.PORT || 3000;
healthServer.listen(PORT, () => {
    console.log(`🏥 Health check server running on port ${PORT}`);
});

// --- Graceful Shutdown ---
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down bot...');
    
    // Close health server
    healthServer.close(() => {
        console.log('🏥 Health server closed');
    });
    
    // Close PostgreSQL connection
    if (pgService) {
        try {
            await pgService.closeConnection();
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
    process.exit(0);
});

// --- Historical Message Scanner ---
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

// Store for tracking reminded events (to avoid duplicates)
const remindedEvents = new Set();

// --- Daily Economic Calendar Cron Job ---
function scheduleDailyCalendar() {
    // Run at 00:01 every day (Paris timezone)
    cron.schedule('1 0 * * *', async () => {
        console.log('[CRON] Posting daily economic calendar...');
        // Clear reminded events at start of new day
        remindedEvents.clear();
        await postDailyCalendarToAllGuilds();
    }, {
        timezone: 'Europe/Paris'
    });

    // Run reminder checker every minute
    cron.schedule('* * * * *', async () => {
        await checkUpcomingEvents();
    }, {
        timezone: 'Europe/Paris'
    });

    console.log('[CRON] Daily calendar scheduled for 00:01 Europe/Paris');
    console.log('[CRON] Event reminders scheduled (5 min before high/medium impact)');
}

// --- Event Reminder Checker ---
async function checkUpcomingEvents() {
    try {
        // Use Europe/Paris timezone for the date
        const now = DateTime.now().setZone('Europe/Paris');
        const todayDate = now.toJSDate();
        const events = await getEconomicCalendar(todayDate);
        if (!events || events.length === 0) return;
        const reminderWindowMs = 5 * 60 * 1000; // 5 minutes

        for (const event of events) {
            // Only check high/medium impact events
            if (event.impact !== 'high' && event.impact !== 'medium') continue;
            if (!event.eventDateTimeUtc) continue;

            const eventTime = DateTime.fromISO(event.eventDateTimeUtc, { zone: 'utc' }).setZone('Europe/Paris');
            const timeDiff = eventTime.toMillis() - now.toMillis();

            // Check if event is between 4-5 minutes away (to avoid double reminders)
            if (timeDiff > 4 * 60 * 1000 && timeDiff <= 5 * 60 * 1000) {
                const eventKey = `${event.date}-${event.time}-${event.event}`;
                
                if (!remindedEvents.has(eventKey)) {
                    remindedEvents.add(eventKey);
                    await sendEventReminder(event);
                }
            }
        }
    } catch (error) {
        console.error('[REMINDER] Error checking upcoming events:', error.message);
    }
}

// --- Send Event Reminder ---
async function sendEventReminder(event) {
    const flag = getFlagEmoji(event.country);
    const impactEmoji = formatImpact(event.impact);
    const impactText = event.impact === 'high' ? 'HIGH IMPACT' : 'MEDIUM IMPACT';
    
    const embed = new EmbedBuilder()
        .setColor(event.impact === 'high' ? '#FF0000' : '#FF6600')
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
            c => c.name === 'trading-calender' && c.type === 0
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

function formatImpactLabel(impact) {
    if (impact === 'high') return 'High';
    if (impact === 'medium') return 'Medium';
    if (impact === 'low') return 'Low';
    return 'Low';
}

function formatEventTime(event) {
    if (event.eventDateTimeUtc) {
        return DateTime.fromISO(event.eventDateTimeUtc, { zone: 'utc' })
            .setZone('Europe/Paris')
            .toFormat('HH:mm');
    }
    return event.time || 'All Day';
}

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
            .setFooter({ text: 'Data from forexfactory.com • Use !economic for refresh' });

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
            const impactLabel = formatImpactLabel(event.impact);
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
                c => c.name === 'trading-calender' && c.type === 0 // GuildText = 0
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
