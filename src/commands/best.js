const { EmbedBuilder } = require('discord.js');
const db = require('../database/db');

module.exports = {
    name: 'best',
    description: 'Display your best trades',
    async execute(message, args) {
        try {
            const trades = await db.getTrades(message.author.id);

            if (!trades || trades.length === 0) {
                return message.reply('📭 No trades found. Upload an Excel file to get started!');
            }

            // Sort by profit (descending)
            const sortedTrades = [...trades]
                .map(t => ({
                    instrument: t['Instrument'] || t['instrument'] || 'Unknown',
                    profit: parseFloat(t['Profit'] || t['profit']) || 0,
                    exitTime: t['Exit time'] || t['exitTime'] || '',
                    direction: t['Market pos.'] || t['marketPos'] || ''
                }))
                .filter(t => t.profit > 0)
                .sort((a, b) => b.profit - a.profit)
                .slice(0, 10);

            if (sortedTrades.length === 0) {
                return message.reply('📭 No winning trades found yet.');
            }

            let description = '';
            sortedTrades.forEach((trade, index) => {
                const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`;
                const date = trade.exitTime ? new Date(trade.exitTime).toLocaleDateString() : 'N/A';
                const arrow = trade.direction.toLowerCase() === 'long' ? '📈' : '📉';
                description += `${medal} **+${trade.profit.toFixed(2)} $** • ${trade.instrument} ${arrow} • ${date}\n`;
            });

            const totalBestPnL = sortedTrades.reduce((sum, t) => sum + t.profit, 0);

            const embed = new EmbedBuilder()
                .setColor(0x00FF00)
                .setTitle(`🏆 Best Trades - ${message.author.username}`)
                .setDescription(description)
                .addFields(
                    { name: '💰 Total from Top 10', value: `**+${totalBestPnL.toFixed(2)} $**`, inline: true },
                    { name: '📊 Showing', value: `**${sortedTrades.length}** trades`, inline: true }
                )
                .setFooter({ text: 'Use !worst to see your worst trades' })
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Best command error:', error);
            await message.reply('❌ An error occurred.');
        }
    }
};
