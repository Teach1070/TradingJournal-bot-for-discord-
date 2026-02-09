const { EmbedBuilder } = require('discord.js');
const db = require('../database/db');

module.exports = {
    name: 'worst',
    description: 'Display your worst trades',
    async execute(message, args) {
        try {
            const trades = await db.getTrades(message.author.id);

            if (!trades || trades.length === 0) {
                return message.reply('📭 No trades found. Upload an Excel file to get started!');
            }

            // Sort by profit (ascending - worst first)
            const sortedTrades = [...trades]
                .map(t => ({
                    instrument: t['Instrument'] || t['instrument'] || 'Unknown',
                    profit: parseFloat(t['Profit'] || t['profit']) || 0,
                    exitTime: t['Exit time'] || t['exitTime'] || '',
                    direction: t['Market pos.'] || t['marketPos'] || ''
                }))
                .filter(t => t.profit < 0)
                .sort((a, b) => a.profit - b.profit)
                .slice(0, 10);

            if (sortedTrades.length === 0) {
                return message.reply('🎉 No losing trades found! Keep it up!');
            }

            let description = '';
            sortedTrades.forEach((trade, index) => {
                const skull = index === 0 ? '💀' : index === 1 ? '☠️' : index === 2 ? '👎' : `#${index + 1}`;
                const date = trade.exitTime ? new Date(trade.exitTime).toLocaleDateString() : 'N/A';
                const arrow = trade.direction.toLowerCase() === 'long' ? '📈' : '📉';
                description += `${skull} **${trade.profit.toFixed(2)} $** • ${trade.instrument} ${arrow} • ${date}\n`;
            });

            const totalWorstPnL = sortedTrades.reduce((sum, t) => sum + t.profit, 0);

            const embed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle(`💀 Worst Trades - ${message.author.username}`)
                .setDescription(description)
                .addFields(
                    { name: '💸 Total Loss from Top 10', value: `**${totalWorstPnL.toFixed(2)} $**`, inline: true },
                    { name: '📊 Showing', value: `**${sortedTrades.length}** trades`, inline: true }
                )
                .setFooter({ text: 'Learn from your mistakes! Use !best to see your wins' })
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Worst command error:', error);
            await message.reply('❌ An error occurred.');
        }
    }
};
