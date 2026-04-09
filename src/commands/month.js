const { EmbedBuilder } = require('discord.js');
const { DateTime } = require('luxon');
const db = require('../database/db');
const { calculateStats } = require('../utils/statsCalculator');

module.exports = {
    name: 'month',
    description: 'Display monthly trading performance',
    async execute(message, args) {
        try {
            // Parse month and year from arguments using Europe/Paris timezone
            const now = DateTime.now().setZone('Europe/Paris');
            let month = now.month;
            let year = now.year;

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
                return message.reply(`📭 No trades found for ${monthNames[month - 1]} ${year}.`);
            }

            const stats = calculateStats(trades);

            // Count green/red days
            const greenDays = Object.values(stats.dailyPnL).filter(pnl => pnl > 0).length;
            const redDays = Object.values(stats.dailyPnL).filter(pnl => pnl < 0).length;

            // Best and worst day
            const dailyEntries = Object.entries(stats.dailyPnL);
            let bestDay = { date: '-', pnl: 0 };
            let worstDay = { date: '-', pnl: 0 };

            if (dailyEntries.length > 0) {
                dailyEntries.forEach(([date, pnl]) => {
                    if (pnl > bestDay.pnl) bestDay = { date, pnl };
                    if (pnl < worstDay.pnl) worstDay = { date, pnl };
                });
            }

            const embed = new EmbedBuilder()
                .setColor(stats.totalPnL >= 0 ? 0x00FF00 : 0xFF0000)
                .setTitle(`📅 ${monthNames[month - 1]} ${year} - ${message.author.username}`)
                .setThumbnail(message.author.displayAvatarURL())
                .addFields(
                    { name: '💰 Monthly PnL', value: `**${stats.totalPnL >= 0 ? '+' : ''}${stats.totalPnL.toFixed(2)} $**`, inline: true },
                    { name: '🎯 Win Rate', value: `**${stats.winRate}%**`, inline: true },
                    { name: '📊 Profit Factor', value: `**${stats.profitFactor}**`, inline: true },
                    { name: '📈 Total Trades', value: `**${stats.count}**`, inline: true },
                    { name: '🟢 Green Days', value: `**${greenDays}**`, inline: true },
                    { name: '🔴 Red Days', value: `**${redDays}**`, inline: true },
                    { name: '🏆 Best Day', value: `${bestDay.date.split('-')[2] || '-'}: +${bestDay.pnl.toFixed(2)} $`, inline: true },
                    { name: '💀 Worst Day', value: `${worstDay.date.split('-')[2] || '-'}: ${worstDay.pnl.toFixed(2)} $`, inline: true },
                    { name: '💵 Commission', value: `${stats.commission.toFixed(2)} $`, inline: true }
                )
                .setFooter({ text: 'Use !month [MM] [YYYY] for other months • !calendar for visual' })
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Month command error:', error);
            await message.reply('❌ An error occurred while fetching monthly data.');
        }
    }
};
