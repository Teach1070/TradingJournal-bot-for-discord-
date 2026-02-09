const { EmbedBuilder } = require('discord.js');
const db = require('../database/db');

module.exports = {
    name: 'rank',
    description: 'Display your position in the server ranking',
    async execute(message, args) {
        try {
            const allUserIds = await db.getAllUserIds();

            if (!allUserIds || allUserIds.length === 0) {
                return message.reply('📭 No traders found in the database.');
            }

            // Get stats for all users in this server
            const leaderboardData = [];

            for (const odometer of allUserIds) {
                try {
                    const member = await message.guild.members.fetch(userId).catch(() => null);
                    if (!member) continue;

                    const trades = await db.getTrades(userId);
                    if (!trades || trades.length === 0) continue;

                    const totalPnL = trades.reduce((sum, t) => sum + (parseFloat(t['Profit'] || t['profit']) || 0), 0);

                    leaderboardData.push({
                        odometer: odometer,
                        username: member.user.username,
                        totalPnL,
                        trades: trades.length
                    });
                } catch (err) {
                    // User not in server, skip
                }
            }

            // Sort by PnL
            leaderboardData.sort((a, b) => b.totalPnL - a.totalPnL);

            // Find user's position
            const userIndex = leaderboardData.findIndex(u => u.userId === message.author.id);

            if (userIndex === -1) {
                return message.reply('📭 You don\'t have any trades yet. Upload an Excel file to get started!');
            }

            const userData = leaderboardData[userIndex];
            const position = userIndex + 1;
            const totalTraders = leaderboardData.length;

            // Determine medal/rank emoji
            let rankEmoji = `#${position}`;
            if (position === 1) rankEmoji = '🥇';
            else if (position === 2) rankEmoji = '🥈';
            else if (position === 3) rankEmoji = '🥉';

            // Get nearby traders
            let nearbyTraders = '';
            const start = Math.max(0, userIndex - 2);
            const end = Math.min(leaderboardData.length, userIndex + 3);

            for (let i = start; i < end; i++) {
                const u = leaderboardData[i];
                const pos = i + 1;
                const medal = pos === 1 ? '🥇' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : `#${pos}`;
                const isUser = u.userId === message.author.id;
                const line = `${medal} ${isUser ? '**' : ''}${u.username}${isUser ? '**' : ''} • ${u.totalPnL >= 0 ? '+' : ''}${u.totalPnL.toFixed(2)} $\n`;
                nearbyTraders += line;
            }

            const embed = new EmbedBuilder()
                .setColor(userData.totalPnL >= 0 ? 0x00FF00 : 0xFF0000)
                .setTitle(`🏆 Your Ranking - ${message.author.username}`)
                .setThumbnail(message.author.displayAvatarURL())
                .addFields(
                    { name: '📊 Your Position', value: `**${rankEmoji}** out of **${totalTraders}** traders`, inline: false },
                    { name: '💰 Your PnL', value: `**${userData.totalPnL >= 0 ? '+' : ''}${userData.totalPnL.toFixed(2)} $**`, inline: true },
                    { name: '📈 Your Trades', value: `**${userData.trades}**`, inline: true },
                    { name: '📋 Nearby Traders', value: nearbyTraders || 'No data', inline: false }
                )
                .setFooter({ text: 'Use !leaderboard for full rankings' })
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Rank command error:', error);
            await message.reply('❌ An error occurred while fetching your rank.');
        }
    }
};
