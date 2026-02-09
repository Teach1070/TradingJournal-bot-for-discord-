const { EmbedBuilder } = require('discord.js');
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

            // Get start and end of current week (Monday to Sunday)
            const now = new Date();
            const dayOfWeek = now.getDay();
            const diff = now.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
            const startOfWeek = new Date(now.setDate(diff));
            startOfWeek.setHours(0, 0, 0, 0);
            const endOfWeek = new Date(startOfWeek);
            endOfWeek.setDate(startOfWeek.getDate() + 6);
            endOfWeek.setHours(23, 59, 59, 999);

            // Filter this week's trades
            const weekTrades = allTrades.filter(t => {
                const exitTime = t['Exit time'] || t['exitTime'];
                if (!exitTime) return false;
                const tradeDate = new Date(exitTime);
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
                .setDescription(`**Week of ${startOfWeek.toISOString().split('T')[0]}**`)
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
