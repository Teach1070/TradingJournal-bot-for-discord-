const { EmbedBuilder } = require('discord.js');
const { DateTime } = require('luxon');
const { getEconomicCalendar } = require('../services/newsService');

// Helper function to generate URL for a specific date
function getForexFactoryUrl(date) {
    const monthNames = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const month = monthNames[date.getMonth()];
    const day = date.getDate();
    const year = date.getFullYear();
    return `https://www.forexfactory.com/calendar?day=${month}${day}.${year}`;
}

// Helper function to get currency flag emoji
function getFlagEmoji(currency) {
    const flags = {
        'USD': '🇺🇸', 'EUR': '🇪🇺', 'JPY': '🇯🇵', 'GBP': '🇬🇧', 'CHF': '🇨🇭',
        'CAD': '🇨🇦', 'AUD': '🇦🇺', 'NZD': '🇳🇿', 'CNY': '🇨🇳', 'ALL': '🗓️' // For "All Day" events
    };
    return flags[currency] || '🌐';
}

// Helper function to format impact with emojis
function formatImpact(impact) {
    if (impact === 'high') return '🔴';
    if (impact === 'medium') return '🟠';
    if (impact === 'low') return '🟡';
    if (impact === 'holiday') return '⚪️'; // Holiday
    return '⚪️';
}

function formatImpactLabel(impact) {
    if (impact === 'high') return 'High';
    if (impact === 'medium') return 'Medium';
    if (impact === 'low') return 'Low';
    if (impact === 'holiday') return 'Holiday';
    return 'Unknown';
}

function formatEventTime(event) {
    if (event.eventDateTimeUtc) {
        return DateTime.fromISO(event.eventDateTimeUtc, { zone: 'utc' })
            .setZone('Europe/Paris')
            .toFormat('HH:mm');
    }
    return event.time || 'All Day';
}

module.exports = {
    name: 'economic',
    description: 'Displays the economic calendar or posts it to all servers. Usage: !economic or !economic post',
    async execute(message, args) {
        try {
            // Check if user wants to post to all servers (admin only)
            const isAdmin = message.member.permissions.has('Administrator');
            const postToAll = args[0] === 'post' && isAdmin;

            const waitingMessage = await message.channel.send('🔍 Fetching economic calendar...');

            // Use Europe/Paris timezone to get the correct date for French users
            const today = DateTime.now().setZone('Europe/Paris');
            const todayStr = today.toFormat('yyyy-MM-dd');
            const todayDate = today.toJSDate();

            const events = await getEconomicCalendar(todayDate);

            if (events === null) {
                return waitingMessage.edit('❌ Could not fetch data from Forex Factory.');
            }

            if (events.length === 0) {
                return waitingMessage.edit('✅ No economic events found for today.');
            }

            // Filter high/medium for @everyone mention
            const importantEvents = events.filter(e => e.impact === 'high' || e.impact === 'medium');
            const mentionEveryone = importantEvents.length > 0;

            const embed = new EmbedBuilder()
                .setColor('#FF6600')
                .setTitle(`📅 Economic Calendar - ${todayStr}`)
                .setURL(getForexFactoryUrl(todayDate))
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

            // If admin wants to post to all servers
            if (postToAll) {
                const { client } = message;
                let postedCount = 0;
                let errorCount = 0;

                for (const guild of client.guilds.cache.values()) {
                    const calendarChannel = guild.channels.cache.find(
                        c => c.name === 'trading-calender' && c.type === 0
                    );

                    if (calendarChannel) {
                        try {
                            const content = mentionEveryone ? '@everyone 📢 Economic calendar update!' : '';
                            await calendarChannel.send({ content, embeds: [embed] });
                            postedCount++;
                        } catch (error) {
                            console.error(`Failed to post in ${guild.name}:`, error.message);
                            errorCount++;
                        }
                    }
                }

                await waitingMessage.edit(`✅ Calendar posted to ${postedCount} servers${errorCount > 0 ? ` (${errorCount} errors)` : ''}!`);
            } else {
                // Just show in current channel
                await waitingMessage.edit({ content: mentionEveryone ? '@everyone 📢 Economic events today!' : ' ', embeds: [embed] });
            }

        } catch (error) {
            console.error('Error executing economic command:', error);
            message.channel.send('❌ An error occurred while fetching the economic calendar.');
        }
    },
};
