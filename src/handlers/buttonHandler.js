const db = require('../database/db');
const { calculateStats } = require('../utils/statsCalculator');
const { generateEquityCurve, generatePnLChart, generateHourlyChart, generateWeekdayChart } = require('../utils/chartGenerator');
const { generateCalendarChart } = require('../utils/calendarGenerator');
const { EmbedBuilder, AttachmentBuilder, ChannelType, PermissionsBitField } = require('discord.js');

module.exports = {
    name: 'interactionCreate',
    async execute(interaction) {
        if (!interaction.isButton()) return;

        const parts = interaction.customId.split('_');
        const action = parts[0];
        
        // Handle create_private_space button (no user ID in customId)
        if (action === 'create' && parts[1] === 'private' && parts[2] === 'space') {
            return handleCreatePrivateSpace(interaction);
        }

        const buttonUserId = parts[1];
        
        // Only allow the user who created the button to use it
        if (buttonUserId !== interaction.user.id) {
            return interaction.reply({ content: '❌ These buttons are not for you!', ephemeral: true });
        }

        await interaction.deferReply();

        try {
            const trades = await db.getTrades(buttonUserId);
            
            if (!trades || trades.length === 0) {
                return interaction.editReply('📭 No trades found.');
            }

            const stats = calculateStats(trades);

            switch (action) {
                case 'equity': {
                    const buffer = await generateEquityCurve(stats.equityData);
                    const attachment = new AttachmentBuilder(buffer, { name: 'equity-curve.png' });
                    
                    const embed = new EmbedBuilder()
                        .setColor(0x00FF00)
                        .setTitle('📈 Equity Curve')
                        .setDescription(`Cumulative P&L over **${stats.count}** trades`)
                        .setImage('attachment://equity-curve.png')
                        .setTimestamp();
                    
                    await interaction.editReply({ embeds: [embed], files: [attachment] });
                    break;
                }

                case 'calendar': {
                    const buffer = await generateCalendarChart(stats.dailyPnL);
                    const attachment = new AttachmentBuilder(buffer, { name: 'calendar.png' });
                    
                    const greenDays = Object.values(stats.dailyPnL).filter(p => p > 0).length;
                    const redDays = Object.values(stats.dailyPnL).filter(p => p < 0).length;
                    
                    const embed = new EmbedBuilder()
                        .setColor(0x0099FF)
                        .setTitle('📅 Performance Calendar')
                        .setDescription(`🟢 Green Days: **${greenDays}** | 🔴 Red Days: **${redDays}**`)
                        .setImage('attachment://calendar.png')
                        .setTimestamp();
                    
                    await interaction.editReply({ embeds: [embed], files: [attachment] });
                    break;
                }

                case 'pnldist': {
                    const buffer = await generatePnLChart(stats.pnlDistribution);
                    const attachment = new AttachmentBuilder(buffer, { name: 'pnl-dist.png' });
                    
                    const avgWin = stats.pnlDistribution.filter(p => p > 0);
                    const avgLoss = stats.pnlDistribution.filter(p => p < 0);
                    const avgWinVal = avgWin.length > 0 ? (avgWin.reduce((a, b) => a + b, 0) / avgWin.length).toFixed(2) : 0;
                    const avgLossVal = avgLoss.length > 0 ? (avgLoss.reduce((a, b) => a + b, 0) / avgLoss.length).toFixed(2) : 0;
                    
                    const embed = new EmbedBuilder()
                        .setColor(0x9B59B6)
                        .setTitle('📊 P&L Distribution')
                        .setDescription(`Avg Win: **+${avgWinVal} $** | Avg Loss: **${avgLossVal} $**`)
                        .setTimestamp();
                    
                    await interaction.editReply({ embeds: [embed], files: [attachment] });
                    break;
                }

                case 'instruments': {
                    const instruments = {};
                    trades.forEach(trade => {
                        const instrument = trade['Instrument'] || trade['instrument'] || 'Unknown';
                        const profit = parseFloat(trade['Profit'] || trade['profit']) || 0;
                        
                        if (!instruments[instrument]) {
                            instruments[instrument] = { totalPnL: 0, trades: 0, wins: 0 };
                        }
                        instruments[instrument].totalPnL += profit;
                        instruments[instrument].trades++;
                        if (profit > 0) instruments[instrument].wins++;
                    });

                    const sorted = Object.entries(instruments).sort((a, b) => b[1].totalPnL - a[1].totalPnL);
                    
                    let description = '';
                    sorted.slice(0, 10).forEach(([name, data]) => {
                        const winRate = data.trades > 0 ? ((data.wins / data.trades) * 100).toFixed(0) : 0;
                        const emoji = data.totalPnL >= 0 ? '🟢' : '🔴';
                        const sign = data.totalPnL >= 0 ? '+' : '';
                        description += `${emoji} **${name}**: ${sign}${data.totalPnL.toFixed(2)} $ (${data.trades} trades, ${winRate}% WR)\n`;
                    });

                    const embed = new EmbedBuilder()
                        .setColor(0x3498DB)
                        .setTitle('💹 P&L by Instrument')
                        .setDescription(description || 'No data')
                        .setTimestamp();
                    
                    await interaction.editReply({ embeds: [embed] });
                    break;
                }

                case 'best': {
                    const sortedTrades = [...trades]
                        .map(t => ({
                            instrument: t['Instrument'] || t['instrument'] || 'Unknown',
                            profit: parseFloat(t['Profit'] || t['profit']) || 0,
                            exitTime: t['Exit time'] || t['exitTime'] || ''
                        }))
                        .filter(t => t.profit > 0)
                        .sort((a, b) => b.profit - a.profit)
                        .slice(0, 10);

                    let description = '';
                    sortedTrades.forEach((trade, index) => {
                        const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`;
                        const date = trade.exitTime ? new Date(trade.exitTime).toLocaleDateString() : 'N/A';
                        description += `${medal} **+${trade.profit.toFixed(2)} $** • ${trade.instrument} • ${date}\n`;
                    });

                    const embed = new EmbedBuilder()
                        .setColor(0x00FF00)
                        .setTitle('🏆 Top 10 Best Trades')
                        .setDescription(description || 'No winning trades yet')
                        .setTimestamp();
                    
                    await interaction.editReply({ embeds: [embed] });
                    break;
                }

                case 'worst': {
                    const sortedTrades = [...trades]
                        .map(t => ({
                            instrument: t['Instrument'] || t['instrument'] || 'Unknown',
                            profit: parseFloat(t['Profit'] || t['profit']) || 0,
                            exitTime: t['Exit time'] || t['exitTime'] || ''
                        }))
                        .filter(t => t.profit < 0)
                        .sort((a, b) => a.profit - b.profit)
                        .slice(0, 10);

                    let description = '';
                    sortedTrades.forEach((trade, index) => {
                        const skull = index === 0 ? '💀' : index === 1 ? '☠️' : index === 2 ? '👎' : `#${index + 1}`;
                        const date = trade.exitTime ? new Date(trade.exitTime).toLocaleDateString() : 'N/A';
                        description += `${skull} **${trade.profit.toFixed(2)} $** • ${trade.instrument} • ${date}\n`;
                    });

                    const embed = new EmbedBuilder()
                        .setColor(0xFF0000)
                        .setTitle('💀 Top 10 Worst Trades')
                        .setDescription(description || 'No losing trades! 🎉')
                        .setTimestamp();
                    
                    await interaction.editReply({ embeds: [embed] });
                    break;
                }

                case 'export': {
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

                    const buffer = Buffer.from(csv, 'utf-8');
                    const filename = `trades_${interaction.user.username}_${Date.now()}.csv`;
                    const attachment = new AttachmentBuilder(buffer, { name: filename });

                    const embed = new EmbedBuilder()
                        .setColor(0x00FF00)
                        .setTitle('📥 Export Successful')
                        .setDescription(`**${trades.length}** trades exported!`)
                        .setTimestamp();

                    await interaction.editReply({ embeds: [embed], files: [attachment] });
                    break;
                }

                case 'hourly': {
                    const buffer = await generateHourlyChart(trades);
                    const attachment = new AttachmentBuilder(buffer, { name: 'hourly-analysis.png' });
                    
                    const embed = new EmbedBuilder()
                        .setColor(0x3498DB)
                        .setTitle('⏰ Performance by Hour')
                        .setDescription('See which hours are most profitable for you')
                        .setImage('attachment://hourly-analysis.png')
                        .setTimestamp();
                    
                    await interaction.editReply({ embeds: [embed], files: [attachment] });
                    break;
                }

                case 'weekday': {
                    const buffer = await generateWeekdayChart(trades);
                    const attachment = new AttachmentBuilder(buffer, { name: 'weekday-analysis.png' });
                    
                    const embed = new EmbedBuilder()
                        .setColor(0xE67E22)
                        .setTitle('📆 Performance by Day of Week')
                        .setDescription('See which days are most profitable for you')
                        .setImage('attachment://weekday-analysis.png')
                        .setTimestamp();
                    
                    await interaction.editReply({ embeds: [embed], files: [attachment] });
                    break;
                }

                default:
                    await interaction.editReply('❌ Unknown action.');
            }

        } catch (error) {
            console.error('Button interaction error:', error);
            await interaction.editReply('❌ An error occurred.');
        }
    }
};

/**
 * Handle the "Create my private space" button
 * @param {import('discord.js').ButtonInteraction} interaction 
 */
async function handleCreatePrivateSpace(interaction) {
    await interaction.deferReply({ ephemeral: true });

    try {
        const guild = interaction.guild;
        const user = interaction.user;

        // Clean username for channel name
        const cleanUsername = user.username.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const channelName = `myprivatejournal-${cleanUsername}`;

        // Check if channel already exists
        const existingChannel = guild.channels.cache.find(
            c => c.name === channelName && c.type === ChannelType.GuildText
        );

        if (existingChannel) {
            return interaction.editReply({
                content: `🔒 You already have a private channel: ${existingChannel}. All your future commands and imports will be sent there.`
            });
        }

        // Create private channel
        const newChannel = await guild.channels.create({
            name: channelName,
            type: ChannelType.GuildText,
            topic: `🔒 Private trading journal for ${user.username}`,
            permissionOverwrites: [
                {
                    id: guild.id, // @everyone
                    deny: [PermissionsBitField.Flags.ViewChannel],
                },
                {
                    id: user.id, // The user
                    allow: [
                        PermissionsBitField.Flags.ViewChannel,
                        PermissionsBitField.Flags.SendMessages,
                        PermissionsBitField.Flags.AttachFiles,
                        PermissionsBitField.Flags.ReadMessageHistory
                    ],
                },
                {
                    id: guild.client.user.id, // The bot
                    allow: [
                        PermissionsBitField.Flags.ViewChannel,
                        PermissionsBitField.Flags.SendMessages,
                        PermissionsBitField.Flags.AttachFiles,
                        PermissionsBitField.Flags.ManageChannels,
                        PermissionsBitField.Flags.ReadMessageHistory
                    ],
                }
            ],
            reason: `Private trading journal for ${user.tag}`
        });

        // Send welcome message to the new channel
        const welcomeEmbed = new EmbedBuilder()
            .setColor(0x00FF00)
            .setTitle(`🔒 Welcome to your private journal, ${user.username}!`)
            .setDescription(
                'This is your personal space where all your trading data will be stored.\n\n' +
                '**What you can do here:**\n' +
                '📁 Upload NinjaTrader `.xlsx` files\n' +
                '📊 View your trading statistics\n' +
                '📈 Track your performance over time\n\n' +
                '**Privacy:** Only you and server admins can see this channel.'
            )
            .setTimestamp();

        await newChannel.send({ content: `${user}`, embeds: [welcomeEmbed] });

        await interaction.editReply({
            content: `✅ Your private channel has been created: ${newChannel}\n\nYou can now upload your NinjaTrader files there and use all bot commands!`
        });

        console.log(`[INFO] Created private channel #${channelName} for user ${user.tag} in guild: ${guild.name}`);

    } catch (error) {
        console.error('Error creating private space:', error);
        await interaction.editReply({
            content: '❌ An error occurred while creating your private space. Please check my permissions or contact an admin.'
        });
    }
}
