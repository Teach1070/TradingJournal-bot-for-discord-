const { EmbedBuilder } = require('discord.js');
const db = require('../database/db');

module.exports = {
    name: 'pnl',
    description: 'Display P&L breakdown by instrument',
    async execute(message, args) {
        try {
            const trades = await db.getTrades(message.author.id);

            if (!trades || trades.length === 0) {
                return message.reply('📭 No trades found. Upload an Excel file to get started!');
            }

            // Group trades by instrument
            const instruments = {};
            
            trades.forEach(trade => {
                const instrument = trade['Instrument'] || trade['instrument'] || 'Unknown';
                const profit = parseFloat(trade['Profit'] || trade['profit']) || 0;
                const commission = Math.abs(parseFloat(trade['Commission'] || trade['commission'])) || 0;
                
                if (!instruments[instrument]) {
                    instruments[instrument] = {
                        totalPnL: 0,
                        trades: 0,
                        wins: 0,
                        losses: 0,
                        commission: 0
                    };
                }
                
                instruments[instrument].totalPnL += profit;
                instruments[instrument].trades++;
                instruments[instrument].commission += commission;
                
                if (profit > 0) {
                    instruments[instrument].wins++;
                } else if (profit < 0) {
                    instruments[instrument].losses++;
                }
            });

            // Sort by PnL (best to worst)
            const sortedInstruments = Object.entries(instruments)
                .sort((a, b) => b[1].totalPnL - a[1].totalPnL);

            // Build the breakdown
            let breakdown = '';
            let totalPnL = 0;
            let totalTrades = 0;

            sortedInstruments.forEach(([name, data]) => {
                const winRate = data.trades > 0 ? ((data.wins / data.trades) * 100).toFixed(1) : 0;
                const emoji = data.totalPnL >= 0 ? '🟢' : '🔴';
                const sign = data.totalPnL >= 0 ? '+' : '';
                
                breakdown += `${emoji} **${name}**\n`;
                breakdown += `   PnL: \`${sign}${data.totalPnL.toFixed(2)} $\` • Trades: \`${data.trades}\` • WR: \`${winRate}%\`\n\n`;
                
                totalPnL += data.totalPnL;
                totalTrades += data.trades;
            });

            const embed = new EmbedBuilder()
                .setColor(totalPnL >= 0 ? 0x00FF00 : 0xFF0000)
                .setTitle(`💹 P&L Breakdown - ${message.author.username}`)
                .setDescription(breakdown || 'No data available')
                .addFields(
                    { name: '💰 Total PnL', value: `**${totalPnL >= 0 ? '+' : ''}${totalPnL.toFixed(2)} $**`, inline: true },
                    { name: '📊 Total Trades', value: `**${totalTrades}**`, inline: true },
                    { name: '📈 Instruments', value: `**${sortedInstruments.length}**`, inline: true }
                )
                .setFooter({ text: 'Trading Journal Bot • Sorted by PnL' })
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('PnL command error:', error);
            await message.reply('❌ An error occurred while fetching P&L data.');
        }
    }
};
