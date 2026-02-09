const { EmbedBuilder } = require('discord.js');
const db = require('../database/db');

module.exports = {
    name: 'leaderboard',
    aliases: ['lb', 'top'],
    description: 'Display the server trading leaderboard',
    async execute(message, args) {
        try {
            const allUserIds = await db.getAllUserIds();

            if (!allUserIds || allUserIds.length === 0) {
                return message.reply('📭 No traders found in the database.');
            }

            const leaderboardData = [];

            for (const odometer of allUserIds) {
                try {
                    const member = await message.guild.members.fetch(odometer).catch(() => null);
                    if (!member) continue;

                    const trades = await db.getTrades(odometer);
                    if (!trades || trades.length === 0) continue;

                    const totalPnL = trades.reduce((sum, t) => sum + (parseFloat(t['Profit'] || t['profit']) || 0), 0);
                    const wins = trades.filter(t => (parseFloat(t['Profit'] || t['profit']) || 0) > 0).length;
                    const winRate = trades.length > 0 ? (wins / trades.length) * 100 : 0;

                    leaderboardData.push({
                        userId: odometer,
                        username: member.user.username,
                        totalPnL,
                        trades: trades.length,
                        winRate
                    });
                } catch (err) {
                    // User not in server, skip
                }
            }

            if (leaderboardData.length === 0) {
                return message.reply('📭 No traders with data found in this server.');
            }

            leaderboardData.sort((a, b) => b.totalPnL - a.totalPnL);

            const top10 = leaderboardData.slice(0, 10);
            let description = '';

            top10.forEach((user, index) => {
                const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`;
                const pnlSign = user.totalPnL >= 0 ? '+' : '';
                description += `${medal} **${user.username}** • ${pnlSign}${user.totalPnL.toFixed(2)} $ • ${user.winRate.toFixed(1)}% WR • ${user.trades} trades\n`;
            });

            const embed = new EmbedBuilder()
                .setColor(0xFFD700)
                .setTitle('🏆 Trading Leaderboard')
                .setDescription(description || 'No data')
                .setFooter({ text: `${leaderboardData.length} traders • Sorted by PnL` })
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Leaderboard command error:', error);
            await message.reply('❌ An error occurred while loading the leaderboard.');
        }
    }
};
