const { ChannelType, PermissionsBitField, EmbedBuilder } = require('discord.js');
const { DateTime } = require('luxon');
const { getEconomicCalendar } = require('../services/newsService');

/**
 * Creates a bot info channel when the bot joins a new server
 * @param {import('discord.js').Guild} guild 
 */
async function createBotInfoChannel(guild) {
    const channelsToCreate = [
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

            // Send economic calendar immediately to trading-calender channel
            await postEconomicCalendar(newChannel);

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

        // Use Europe/Paris timezone for the date
        const today = DateTime.now().setZone('Europe/Paris');
        const todayStr = today.toFormat('yyyy-MM-dd');
        const todayDate = today.toJSDate();

        const events = await getEconomicCalendar(todayDate);

        if (!events || events.length === 0) {
            await loadingMsg.edit('✅ No economic events found for today.');
            return;
        }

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

module.exports = { createBotInfoChannel };
