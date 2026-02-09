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
    description: 'Displays the economic calendar by scraping Forex Factory.',
    async execute(message, args) {
        try {
            const waitingMessage = await message.channel.send('🔍 Scraping Forex Factory for economic events, please wait...');

            const events = await getEconomicCalendar();

            if (events === null) {
                return waitingMessage.edit('❌ Could not scrape data from Forex Factory. The site might be down or its structure has changed.');
            }

            if (events.length === 0) {
                return waitingMessage.edit('✅ No economic events found on Forex Factory for today.');
            }

            const today = new Date();
            const todayStr = today.toLocaleDateString('en-CA'); // YYYY-MM-DD format

            const embed = new EmbedBuilder()
                .setColor('#FF6600') // Forex Factory orange
                .setTitle(`📅 Economic Calendar - ${todayStr}`)
                .setURL(getForexFactoryUrl(today))
                .setDescription('Key economic events for today (times converted to Paris timezone).')
                .setTimestamp()
                .setFooter({ text: 'Data scraped from forexfactory.com' });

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

            // Discord has a limit on embed description length
            if (description.length > 4096) {
                description = description.substring(0, 4090) + '...';
            }
            
            embed.setDescription(description || 'No events to display.');

            await waitingMessage.edit({ content: ' ', embeds: [embed] });

        } catch (error) {
            console.error('Error executing economic command:', error);
            message.channel.send('❌ An error occurred while fetching the economic calendar.');
        }
    },
};
