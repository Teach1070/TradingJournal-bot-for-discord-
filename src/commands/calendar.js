const db = require('../database/db');
const { calculateStats } = require('../utils/statsCalculator');
const { generateCalendarChart } = require('../utils/calendarGenerator');
const { AttachmentBuilder, EmbedBuilder } = require('discord.js');
const { ensurePrivateChannel } = require('../utils/channelManager');

module.exports = {
    name: 'calendar',
    description: 'Display performance calendar',
    async execute(message, args) {
        // Enforce private channel for results
        let targetChannel = message.channel;
        if (!message.channel.name.startsWith('stats-')) {
            try {
                targetChannel = await ensurePrivateChannel(message.guild, message.author);
                // If we are in public, notify we moved
                if (message.channel.id !== targetChannel.id) {
                    await message.reply(`🔒 Résultat envoyé dans votre canal privé ${targetChannel}.`);
                }
            } catch (err) {
                return message.reply('❌ Impossible d\'accéder à votre canal privé.');
            }
        }

        try {
            // Parse month and year from arguments
            const now = new Date();
            let month = now.getMonth() + 1;
            let year = now.getFullYear();

            if (args.length >= 1) {
                const parsedMonth = parseInt(args[0]);
                if (!isNaN(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12) {
                    month = parsedMonth;
                }
            }
            if (args.length >= 2) {
                const parsedYear = parseInt(args[1]);
                if (!isNaN(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100) {
                    year = parsedYear;
                }
            }

            const trades = await db.getTradesByMonth(message.author.id, month, year);

            const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December'];

            if (!trades || trades.length === 0) {
                return targetChannel.send(`📭 No trades found for ${monthNames[month - 1]} ${year}.`);
            }

            const stats = calculateStats(trades);

            // Generate calendar chart
            const calendarBuffer = await generateCalendarChart(stats.dailyPnL, month, year);
            const attachment = new AttachmentBuilder(calendarBuffer, { name: 'calendar.png' });

            // Count green/red days
            const greenDays = Object.values(stats.dailyPnL).filter(pnl => pnl > 0).length;
            const redDays = Object.values(stats.dailyPnL).filter(pnl => pnl < 0).length;

            const embed = new EmbedBuilder()
                .setColor(stats.totalPnL >= 0 ? 0x00FF00 : 0xFF0000)
                .setTitle(`📅 Calendar - ${monthNames[month - 1]} ${year}`)
                .setDescription(`Performance for **${message.author.username}**`)
                .addFields(
                    { name: '💰 Monthly PnL', value: `**${stats.totalPnL >= 0 ? '+' : ''}${stats.totalPnL.toFixed(2)} $**`, inline: true },
                    { name: '📊 Trades', value: `**${stats.count}**`, inline: true },
                    { name: '🎯 Win Rate', value: `**${stats.winRate}%**`, inline: true },
                    { name: '🟢 Green Days', value: `**${greenDays}**`, inline: true },
                    { name: '🔴 Red Days', value: `**${redDays}**`, inline: true },
                    { name: '📈 Days Traded', value: `**${greenDays + redDays}**`, inline: true }
                )
                .setImage('attachment://calendar.png')
                .setFooter({ text: 'Use !calendar [month] [year] for other months' })
                .setTimestamp();

            await targetChannel.send({ embeds: [embed], files: [attachment] });

        } catch (error) {
            console.error('Calendar command error:', error);
            await targetChannel.send('❌ An error occurred while generating the calendar.');
        }
    },
};
