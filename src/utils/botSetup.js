const { ChannelType, PermissionsBitField, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { DateTime } = require('luxon');
const { getEconomicCalendar } = require('../services/newsService');

/**
 * Creates a bot info channel when the bot joins a new server
 * @param {import('discord.js').Guild} guild 
 */
async function createBotInfoChannel(guild) {
    const channelsToCreate = [
        { name: 'yourtradingbuddy', topic: '🤖 Your Trading Buddy - Welcome & Commands Hub' },
        { name: 'trading-calender', topic: '📅 Trading Calendar - Schedule & Events' }
    ];

    const createdChannels = [];

    for (const channelConfig of channelsToCreate) {
        const channelName = channelConfig.name;

        // Check if channel already exists
        const existingChannel = guild.channels.cache.find(
            c => c.name === channelName && c.type === ChannelType.GuildText
        );

        if (existingChannel) {
            createdChannels.push(existingChannel);
            continue;
        }

        try {
            // Create the channel
            const newChannel = await guild.channels.create({
                name: channelName,
                type: ChannelType.GuildText,
                topic: channelConfig.topic,
                permissionOverwrites: [
                    {
                        id: guild.id, // @everyone
                        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.ReadMessageHistory],
                        deny: [PermissionsBitField.Flags.SendMessages] // Read-only for users
                    },
                    {
                        id: guild.client.user.id, // Bot
                        allow: [
                            PermissionsBitField.Flags.ViewChannel,
                            PermissionsBitField.Flags.SendMessages,
                            PermissionsBitField.Flags.EmbedLinks,
                            PermissionsBitField.Flags.AttachFiles
                        ]
                    }
                ]
            });

            // Send welcome message only to yourtradingbuddy channel
            if (channelName === 'yourtradingbuddy') {
                await sendWelcomeMessage(newChannel);
            }

            // Send economic calendar immediately to trading-calender channel
            if (channelName === 'trading-calender') {
                await postEconomicCalendar(newChannel);
            }

            console.log(`[INFO] Created channel #${channelName} in guild: ${guild.name}`);
            createdChannels.push(newChannel);

        } catch (error) {
            console.error(`[ERROR] Failed to create channel #${channelName} in ${guild.name}:`, error);
        }
    }

    return createdChannels;
}

/**
 * Posts the economic calendar to the specified channel
 * @param {import('discord.js').TextChannel} channel 
 */
async function postEconomicCalendar(channel) {
    try {
        // Send loading message
        const loadingMsg = await channel.send('📅 Loading today\'s economic calendar...');

        const events = await getEconomicCalendar();

        if (!events || events.length === 0) {
            await loadingMsg.edit('✅ No economic events found for today.');
            return;
        }

        const today = new Date();
        const todayStr = today.toLocaleDateString('en-CA');

        // Build embed
        const embed = new EmbedBuilder()
            .setColor('#FF6600')
            .setTitle(`📅 Economic Calendar - ${todayStr}`)
            .setURL(`https://www.forexfactory.com/calendar?day=${today.toLocaleDateString('en-US', { month: 'short' }).toLowerCase()}${today.getDate()}.${today.getFullYear()}`)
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

        await loadingMsg.edit({ content: null, embeds: [embed] });
        console.log(`[INFO] Posted economic calendar to #trading-calender in ${channel.guild.name}`);

    } catch (error) {
        console.error('[ERROR] Failed to post economic calendar:', error);
        await channel.send('❌ Failed to load economic calendar. Use `!economic` to retry.');
    }
}

// Helper functions for calendar formatting
function getFlagEmoji(currency) {
    const flags = {
        'USD': '🇺🇸', 'EUR': '🇪🇺', 'JPY': '🇯🇵', 'GBP': '🇬🇧', 'CHF': '🇨🇭',
        'CAD': '🇨🇦', 'AUD': '🇦🇺', 'NZD': '🇳🇿', 'CNY': '🇨🇳', 'ALL': '🗓️'
    };
    return flags[currency] || '🌐';
}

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

/**
 * Sends the welcome/info embed to the channel with "Create my private space" button
 * @param {import('discord.js').TextChannel} channel 
 */
async function sendWelcomeMessage(channel) {
    const welcomeEmbed = new EmbedBuilder()
        .setColor(0x0099FF)
        .setTitle('📊 Welcome to Trading Journal Bot!')
        .setDescription(
            'I help you track and analyze your trading performance.\n\n' +
            '**How to use:**\n' +
            '1️⃣ Export your trades from NinjaTrader as `.xlsx`\n' +
            '2️⃣ Drag & drop the file in any channel\n' +
            '3️⃣ Get instant statistics, charts, and insights!\n\n' +
            '🔒 Your data is private - I create a personal channel just for you.'
        )
        .setThumbnail(channel.client.user.displayAvatarURL())
        .setTimestamp();

    const commandsEmbed = new EmbedBuilder()
        .setColor(0x00FF00)
        .setTitle('📋 Available Commands')
        .addFields(
            {
                name: '📁 Import Trades',
                value: 'Drag & drop your `.xlsx` file (NinjaTrader export)',
                inline: false
            },
            {
                name: '📊 Statistics',
                value: [
                    '`!stats` - Global trading statistics',
                    '`!today` - Today\'s performance',
                    '`!week` - Weekly performance',
                    '`!month [MM] [YYYY]` - Monthly performance',
                    '`!calendar [MM] [YYYY]` - Visual calendar',
                    '`!pnl` - P&L breakdown by instrument',
                    '`!compare` - Compare this month vs last month',
                ].join('\n'),
                inline: false
            },
            {
                name: '🏆 Trades & Ranking',
                value: [
                    '`!best` - Your top 10 winning trades',
                    '`!worst` - Your top 10 losing trades',
                    '`!leaderboard` - Server ranking',
                    '`!rank` - Your position in ranking',
                ].join('\n'),
                inline: false
            },
            {
                name: '⚙️ Management',
                value: [
                    '`!export` - Export trades to CSV',
                    '`!reset` - ⚠️ Delete all your data',
                    '`!help` - Show help message',
                ].join('\n'),
                inline: false
            }
        )
        .setFooter({ text: 'Use these commands in any channel!' });

    const featuresEmbed = new EmbedBuilder()
        .setColor(0xFFD700)
        .setTitle('✨ Features')
        .addFields(
            { name: '📈 Equity Curve', value: 'Visual chart of your cumulative profits', inline: true },
            { name: '📅 Calendar Heatmap', value: 'Daily P&L visualization', inline: true },
            { name: '🎯 Win Rate', value: 'Track your success rate', inline: true },
            { name: '💰 Profit Factor', value: 'Risk/reward analysis', inline: true },
            { name: '🔥 Streaks', value: 'Track your winning streaks', inline: true },
            { name: '🏆 Badges', value: 'Earn achievements', inline: true }
        );

    // Create "Create my private space" button
    const privateSpaceButton = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('create_private_space')
                .setLabel('🔒 Create my private space')
                .setStyle(ButtonStyle.Primary)
        );

    await channel.send({ 
        embeds: [welcomeEmbed, commandsEmbed, featuresEmbed],
        components: [privateSpaceButton]
    });
}

module.exports = { createBotInfoChannel, sendWelcomeMessage };
