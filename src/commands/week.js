const { EmbedBuilder } = require('discord.js');
const { DateTime } = require('luxon');
const db = require('../database/db');
const { calculateStats } = require('../utils/statsCalculator');

module.exports = {
    name: 'week',
    description: 'Display this week\'s trading performance',
    async execute(message, args) {
        try {
            const allTrades = await db.getTrades(message.author.id);

            if (!allTrades || allTrades.length === 0) {
                return message.reply('📭 No trades found. Upload an Excel file to get started!');
            }

            // Get start and end of current week (Monday to Sunday) using Europe/Paris timezone
            const now = DateTime.now().setZone('Europe/Paris');
            const startOfWeek = now.startOf('week'); // Monday
            const endOfWeek = now.endOf('week');     // Sunday

            // Filter this week's trades
            const weekTrades = allTrades.filter(t => {
                const exitTime = t['Exit time'] || t['exitTime'];
                if (!exitTime) return false;
                const tradeDate = DateTime.fromISO(exitTime, { zone: 'Europe/Paris' });
                return tradeDate >= startOfWeek && tradeDate <= endOfWeek;
            });

            if (weekTrades.length === 0) {
                return message.reply(`📭 No trades found for this week.`);
            }

            const stats = calculateStats(weekTrades);

            // Daily breakdown
            const dailyPnL = stats.dailyPnL;
            const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
            let dailyBreakdown = '';
            
            Object.keys(dailyPnL).sort().forEach(date => {
                const pnl = dailyPnL[date];
                const emoji = pnl >= 0 ? '🟢' : '🔴';
                const dayName = days[new Date(date).getDay() - 1] || 'Sun';
                dailyBreakdown += `${emoji} **${dayName}** (${date.split('-')[2]}): ${pnl >= 0 ? '+' : ''}${pnl.toFixed(2)} $\n`;
            });

            const embed = new EmbedBuilder()
                .setColor(stats.totalPnL >= 0 ? 0x00FF00 : 0xFF0000)
                .setTitle(`📅 Weekly Performance - ${message.author.username}`)
                .setDescription(`**Week of ${startOfWeek.toFormat('yyyy-MM-dd')}**`)
                .addFields(
                    { name: '💰 Weekly PnL', value: `**${stats.totalPnL >= 0 ? '+' : ''}${stats.totalPnL.toFixed(2)} $**`, inline: true },
                    { name: '🎯 Win Rate', value: `**${stats.winRate}%**`, inline: true },
                    { name: '📊 Trades', value: `**${stats.count}**`, inline: true },
                    { name: '📋 Daily Breakdown', value: dailyBreakdown || 'No data', inline: false }
                )
                .setFooter({ text: 'Trading Journal Bot' })
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Week command error:', error);
            await message.reply('❌ An error occurred.');
        }
    }
};
