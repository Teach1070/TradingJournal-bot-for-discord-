const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require('discord.js');
const db = require('../database/db');
const { calculateStats } = require('../utils/statsCalculator');
const { generateHourlyChart, generateWeekdayChart } = require('../utils/chartGenerator');

module.exports = {
    name: 'analyze',
    description: 'Advanced trading analysis',
    async execute(message, args) {
        try {
            const trades = await db.getTrades(message.author.id);

            if (!trades || trades.length === 0) {
                return message.reply('📭 No trades found. Upload an Excel file to get started!');
            }

            const stats = calculateStats(trades);

            // Calculate advanced metrics
            const wins = stats.pnlDistribution.filter(p => p > 0);
            const losses = stats.pnlDistribution.filter(p => p < 0);
            
            const avgWin = wins.length > 0 ? wins.reduce((a, b) => a + b, 0) / wins.length : 0;
            const avgLoss = losses.length > 0 ? Math.abs(losses.reduce((a, b) => a + b, 0) / losses.length) : 0;
            const expectancy = stats.count > 0 ? stats.totalPnL / stats.count : 0;
            const riskReward = avgLoss > 0 ? (avgWin / avgLoss).toFixed(2) : '∞';

            // Calculate max drawdown
            let maxDrawdown = 0;
            let peak = 0;
            let runningPnL = 0;
            trades.forEach(t => {
                runningPnL += parseFloat(t['Profit'] || t['profit']) || 0;
                if (runningPnL > peak) peak = runningPnL;
                const drawdown = peak - runningPnL;
                if (drawdown > maxDrawdown) maxDrawdown = drawdown;
            });

            // Create buttons for charts
            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId(`hourly_${message.author.id}`)
                        .setLabel('⏰ By Hour')
                        .setStyle(ButtonStyle.Primary),
                    new ButtonBuilder()
                        .setCustomId(`weekday_${message.author.id}`)
                        .setLabel('📆 By Weekday')
                        .setStyle(ButtonStyle.Primary),
                    new ButtonBuilder()
                        .setCustomId(`equity_${message.author.id}`)
                        .setLabel('📈 Equity')
                        .setStyle(ButtonStyle.Success)
                );

            const embed = new EmbedBuilder()
                .setColor(0x9B59B6)
                .setTitle(`🔬 Advanced Analysis - ${message.author.username}`)
                .setThumbnail(message.author.displayAvatarURL())
                .setDescription('Deep dive into your trading performance')
                .addFields(
                    { name: '📊 Basic Stats', value: `Trades: **${stats.count}** | Win Rate: **${stats.winRate}%**`, inline: false },
                    { name: '💰 Average Win', value: `**+${avgWin.toFixed(2)} $**`, inline: true },
                    { name: '💸 Average Loss', value: `**-${avgLoss.toFixed(2)} $**`, inline: true },
                    { name: '⚖️ Risk/Reward', value: `**${riskReward}**`, inline: true },
                    { name: '🎯 Expectancy', value: `**${expectancy >= 0 ? '+' : ''}${expectancy.toFixed(2)} $/trade**`, inline: true },
                    { name: '📉 Max Drawdown', value: `**-${maxDrawdown.toFixed(2)} $**`, inline: true },
                    { name: '📈 Profit Factor', value: `**${stats.profitFactor}**`, inline: true }
                )
                .setFooter({ text: 'Click buttons for detailed charts' })
                .setTimestamp();

            // Add recommendation
            let recommendation = '';
            if (parseFloat(stats.winRate) >= 50 && parseFloat(riskReward) >= 1.5) {
                recommendation = '✅ **Excellent!** High win rate with good R:R ratio.';
            } else if (parseFloat(stats.winRate) < 50 && parseFloat(riskReward) >= 2) {
                recommendation = '👍 **Good strategy!** Low win rate compensated by high R:R.';
            } else if (parseFloat(stats.winRate) >= 60 && parseFloat(riskReward) < 1) {
                recommendation = '⚠️ **Warning:** High win rate but R:R is low. Consider taking bigger wins.';
            } else {
                recommendation = '💡 **Tip:** Focus on improving either win rate or risk/reward ratio.';
            }
            
            embed.addFields({ name: '💡 Recommendation', value: recommendation, inline: false });

            await message.reply({ embeds: [embed], components: [row] });

        } catch (error) {
            console.error('Analyze command error:', error);
            await message.reply('❌ An error occurred.');
        }
    }
};
