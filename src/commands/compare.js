const { EmbedBuilder } = require('discord.js');
const db = require('../database/db');
const { calculateStats } = require('../utils/statsCalculator');

module.exports = {
    name: 'compare',
    description: 'Compare two time periods',
    async execute(message, args) {
        try {
            const allTrades = await db.getTrades(message.author.id);

            if (!allTrades || allTrades.length === 0) {
                return message.reply('📭 No trades found. Upload an Excel file to get started!');
            }

            const now = new Date();
            const currentMonth = now.getMonth() + 1;
            const currentYear = now.getFullYear();

            // Get last month
            let lastMonth = currentMonth - 1;
            let lastYear = currentYear;
            if (lastMonth === 0) {
                lastMonth = 12;
                lastYear--;
            }

            // Get trades for both months
            const currentMonthTrades = await db.getTradesByMonth(message.author.id, currentMonth, currentYear);
            const lastMonthTrades = await db.getTradesByMonth(message.author.id, lastMonth, lastYear);

            const currentStats = calculateStats(currentMonthTrades);
            const lastStats = calculateStats(lastMonthTrades);

            const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

            // Calculate differences
            const pnlDiff = currentStats.totalPnL - lastStats.totalPnL;
            const wrDiff = currentStats.winRate - lastStats.winRate;
            const tradesDiff = currentStats.count - lastStats.count;

            const pnlEmoji = pnlDiff >= 0 ? '📈' : '📉';
            const wrEmoji = wrDiff >= 0 ? '📈' : '📉';

            const embed = new EmbedBuilder()
                .setColor(pnlDiff >= 0 ? 0x00FF00 : 0xFF0000)
                .setTitle(`📊 Monthly Comparison - ${message.author.username}`)
                .setDescription(`Comparing **${monthNames[currentMonth - 1]} ${currentYear}** vs **${monthNames[lastMonth - 1]} ${lastYear}**`)
                .addFields(
                    { 
                        name: `📅 ${monthNames[lastMonth - 1]} ${lastYear}`, 
                        value: `PnL: **${lastStats.totalPnL >= 0 ? '+' : ''}${lastStats.totalPnL.toFixed(2)} $**\nWR: **${lastStats.winRate}%**\nTrades: **${lastStats.count}**`, 
                        inline: true 
                    },
                    { 
                        name: `📅 ${monthNames[currentMonth - 1]} ${currentYear}`, 
                        value: `PnL: **${currentStats.totalPnL >= 0 ? '+' : ''}${currentStats.totalPnL.toFixed(2)} $**\nWR: **${currentStats.winRate}%**\nTrades: **${currentStats.count}**`, 
                        inline: true 
                    },
                    { 
                        name: `${pnlEmoji} Difference`, 
                        value: `PnL: **${pnlDiff >= 0 ? '+' : ''}${pnlDiff.toFixed(2)} $**\nWR: **${wrDiff >= 0 ? '+' : ''}${wrDiff.toFixed(2)}%**\nTrades: **${tradesDiff >= 0 ? '+' : ''}${tradesDiff}**`, 
                        inline: true 
                    }
                )
                .setFooter({ text: 'Keep improving! 💪' })
                .setTimestamp();

            // Add verdict
            let verdict = '';
            if (pnlDiff > 0 && wrDiff > 0) {
                verdict = '🎉 **Great progress!** Both PnL and Win Rate improved!';
            } else if (pnlDiff > 0) {
                verdict = '💰 **Good job!** PnL improved despite lower win rate.';
            } else if (wrDiff > 0) {
                verdict = '🎯 **Better accuracy!** Win rate improved, focus on trade size.';
            } else {
                verdict = '💪 **Keep learning!** Every month is a new opportunity.';
            }

            embed.addFields({ name: '📝 Verdict', value: verdict, inline: false });

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Compare command error:', error);
            await message.reply('❌ An error occurred.');
        }
    }
};
