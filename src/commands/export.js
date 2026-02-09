const { EmbedBuilder, AttachmentBuilder } = require('discord.js');
const db = require('../database/db');

module.exports = {
    name: 'export',
    description: 'Export your trades to a CSV file',
    async execute(message, args) {
        try {
            const trades = await db.getTrades(message.author.id);

            if (!trades || trades.length === 0) {
                return message.reply('📭 No trades to export.');
            }

            // Build CSV
            const headers = ['Exit Time', 'Instrument', 'Position', 'Profit', 'Commission'];
            const rows = trades.map(t => [
                t['Exit time'] || t['exitTime'] || '',
                t['Instrument'] || t['instrument'] || '',
                t['Market pos.'] || t['marketPos'] || '',
                t['Profit'] || t['profit'] || 0,
                t['Commission'] || t['commission'] || 0
            ]);

            let csv = headers.join(',') + '\n';
            rows.forEach(row => {
                csv += row.map(cell => {
                    const str = String(cell);
                    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                        return `"${str.replace(/"/g, '""')}"`;
                    }
                    return str;
                }).join(',') + '\n';
            });

            // Create file
            const buffer = Buffer.from(csv, 'utf-8');
            const filename = `trades_${message.author.username}_${Date.now()}.csv`;
            const attachment = new AttachmentBuilder(buffer, { name: filename });

            const embed = new EmbedBuilder()
                .setColor(0x00FF00)
                .setTitle('✅ Export Successful')
                .setDescription(`**${trades.length}** trades exported successfully!`)
                .setTimestamp();

            await message.reply({ embeds: [embed], files: [attachment] });

        } catch (error) {
            console.error('Export command error:', error);
            await message.reply('❌ An error occurred during export.');
        }
    }
};
