const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../database/db');
const { calculateStats } = require('../utils/statsCalculator');
const { generateEquityCurve, generatePnLChart } = require('../utils/chartGenerator');
const { generateCalendarChart } = require('../utils/calendarGenerator');
const { AttachmentBuilder } = require('discord.js');

module.exports = {
    name: 'stats',
    description: 'Display your global trading statistics',
    async execute(message, args) {
        try {
            const trades = await db.getTrades(message.author.id);

            if (!trades || trades.length === 0) {
                return message.reply('📭 No trades found. Upload an Excel file to get started!');
            }

            const stats = calculateStats(trades);

            // Create interactive buttons
            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId(`equity_${message.author.id}`)
                        .setLabel('📈 Equity Curve')
                        .setStyle(ButtonStyle.Primary),
                    new ButtonBuilder()
                        .setCustomId(`calendar_${message.author.id}`)
                        .setLabel('📅 Calendar')
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId(`pnldist_${message.author.id}`)
                        .setLabel('📊 P&L Distribution')
                        .setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder()
                        .setCustomId(`instruments_${message.author.id}`)
                        .setLabel('💹 By Instrument')
                        .setStyle(ButtonStyle.Secondary)
                );

            const row2 = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId(`best_${message.author.id}`)
                        .setLabel('🏆 Best Trades')
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId(`worst_${message.author.id}`)
                        .setLabel('💀 Worst Trades')
                        .setStyle(ButtonStyle.Danger),
                    new ButtonBuilder()
                        .setCustomId(`export_${message.author.id}`)
                        .setLabel('📥 Export CSV')
                        .setStyle(ButtonStyle.Secondary)
                );

            const embed = new EmbedBuilder()
                .setColor(stats.totalPnL >= 0 ? 0x00FF00 : 0xFF0000)
                .setTitle(`📊 Trading Dashboard - ${message.author.username}`)
                .setThumbnail(message.author.displayAvatarURL())
                .setDescription(`Analysis based on **${stats.count}** trades\n\n**Click the buttons below to explore your data!**`)
                .addFields(
                    { name: '💰 Total PnL', value: `**${stats.totalPnL >= 0 ? '+' : ''}${stats.totalPnL.toFixed(2)} $**`, inline: true },
                    { name: '🎯 Win Rate', value: `**${stats.winRate}%**`, inline: true },
                    { name: '📊 Profit Factor', value: `**${stats.profitFactor}**`, inline: true },
                    { name: '📈 Long PnL', value: `${stats.longPnL >= 0 ? '+' : ''}${stats.longPnL.toFixed(2)} $`, inline: true },
                    { name: '📉 Short PnL', value: `${stats.shortPnL >= 0 ? '+' : ''}${stats.shortPnL.toFixed(2)} $`, inline: true },
                    { name: '💵 Commission', value: `${stats.commission.toFixed(2)} $`, inline: true },
                    { name: '🔥 Current Streak', value: `${stats.currentStreak} day(s)`, inline: true },
                    { name: '🏆 Max Streak', value: `${stats.maxStreak} day(s)`, inline: true },
                    { name: '📅 Days Traded', value: `${Object.keys(stats.dailyPnL).length}`, inline: true }
                )
                .setFooter({ text: 'Trading Journal Bot • Buttons expire in 5 minutes' })
                .setTimestamp();

            await message.reply({ embeds: [embed], components: [row, row2] });

        } catch (error) {
            console.error('Stats command error:', error);
            await message.reply('❌ An error occurred while fetching statistics.');
        }
    }
};
