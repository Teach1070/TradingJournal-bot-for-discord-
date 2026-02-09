const { EmbedBuilder } = require('discord.js');
const db = require('../database/db');
const { calculateStats } = require('../utils/statsCalculator');

module.exports = {
    name: 'today',
    description: 'Display today\'s trading performance',
    async execute(message, args) {
        try {
            const allTrades = await db.getTrades(message.author.id);

            if (!allTrades || allTrades.length === 0) {
                return message.reply('📭 No trades found. Upload an Excel file to get started!');
            }

            // Filter today's trades
            const today = new Date().toISOString().split('T')[0];
            const todayTrades = allTrades.filter(t => {
                const exitTime = t['Exit time'] || t['exitTime'];
                if (!exitTime) return false;
                const tradeDate = new Date(exitTime).toISOString().split('T')[0];
                return tradeDate === today;
            });

            if (todayTrades.length === 0) {
                return message.reply(`📭 No trades found for today (${today}).`);
            }

            const stats = calculateStats(todayTrades);

            const embed = new EmbedBuilder()
                .setColor(stats.totalPnL >= 0 ? 0x00FF00 : 0xFF0000)
                .setTitle(`📅 Today's Performance - ${message.author.username}`)
                .setDescription(`**${today}** • ${stats.count} trades`)
                .addFields(
                    { name: '💰 Today\'s PnL', value: `**${stats.totalPnL >= 0 ? '+' : ''}${stats.totalPnL.toFixed(2)} $**`, inline: true },
                    { name: '🎯 Win Rate', value: `**${stats.winRate}%**`, inline: true },
                    { name: '📊 Trades', value: `**${stats.count}**`, inline: true }
                )
                .setFooter({ text: 'Trading Journal Bot' })
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Today command error:', error);
            await message.reply('❌ An error occurred.');
        }
    }
};
