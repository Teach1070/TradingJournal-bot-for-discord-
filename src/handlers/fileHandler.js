const https = require('https');
const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');
const db = require('../database/db');
const { ensurePrivateChannel } = require('../utils/channelManager');
const { calculateStats } = require('../utils/statsCalculator');
const { generateEquityCurve, generatePnLChart } = require('../utils/chartGenerator');
const { generateCalendarChart } = require('../utils/calendarGenerator');
const { getBadges } = require('../utils/gamification');
const { AttachmentBuilder, EmbedBuilder } = require('discord.js');

/**
 * Extracts date from NinjaTrader filename
 * Example: "NinjaTrader Grid 2026-02-01 11-22.xlsx" -> "2026-02-01"
 * @param {string} filename 
 * @returns {string|null} Date in YYYY-MM-DD format or null
 */
function extractDateFromFilename(filename) {
    // Pattern: YYYY-MM-DD (with optional time after)
    const datePattern = /(\d{4}-\d{2}-\d{2})/;
    const match = filename.match(datePattern);
    
    if (match) {
        const dateStr = match[1];
        // Validate it's a real date
        const date = new Date(dateStr);
        if (!isNaN(date.getTime())) {
            return dateStr;
        }
    }
    
    // Alternative pattern: DD-MM-YYYY or MM-DD-YYYY
    const altPattern = /(\d{2})-(\d{2})-(\d{4})/;
    const altMatch = filename.match(altPattern);
    
    if (altMatch) {
        // Assume DD-MM-YYYY format
        const dateStr = `${altMatch[3]}-${altMatch[2]}-${altMatch[1]}`;
        const date = new Date(dateStr);
        if (!isNaN(date.getTime())) {
            return dateStr;
        }
    }
    
    return null;
}

/**
 * Applies the extracted date to trades that don't have a valid date
 * @param {Array} trades 
 * @param {string} baseDate - Date in YYYY-MM-DD format
 * @returns {Array} Modified trades
 */
function applyDateToTrades(trades, baseDate) {
    return trades.map(trade => {
        let exitTime = trade['Exit time'];
        
        // Convert Excel serial date to ISO string
        if (exitTime && typeof exitTime === 'number') {
            // Excel serial date conversion
            const excelEpoch = new Date(1899, 11, 30);
            const date = new Date(excelEpoch.getTime() + exitTime * 86400000);
            trade['Exit time'] = date.toISOString();
            return trade;
        }
        
        // Convert to string if it's some other type
        if (exitTime && typeof exitTime !== 'string') {
            exitTime = String(exitTime);
        }
        
        if (exitTime && typeof exitTime === 'string') {
            // Check if the exit time already has a valid date
            const existingDate = new Date(exitTime);
            
            if (!isNaN(existingDate.getTime())) {
                // If only time is present (e.g., "14:30:00"), combine with baseDate
                if (exitTime.match(/^\d{1,2}:\d{2}(:\d{2})?$/)) {
                    trade['Exit time'] = `${baseDate}T${exitTime}`;
                } else {
                    // Already has valid date, keep as is
                    trade['Exit time'] = existingDate.toISOString();
                }
                return trade;
            }
        }
        
        // If no valid exit time, use baseDate with a placeholder time
        if (!exitTime || exitTime === '') {
            trade['Exit time'] = `${baseDate}T12:00:00`;
        }
        
        return trade;
    });
}

/**
 * Validates a date string in YYYY-MM-DD format
 * @param {string} dateStr 
 * @returns {boolean} True if valid, false otherwise
 */
function isValidDateFormat(dateStr) {
    const pattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!pattern.test(dateStr)) return false;
    const date = new Date(dateStr);
    return !isNaN(date.getTime());
}

module.exports = {
    async handle(message, attachment) {
        let targetChannel = message.channel;
        if (message.guild) { // File handler should only create private channels in a guild context
            try {
                targetChannel = await ensurePrivateChannel(message.guild, message.author);
                if (message.channel.id !== targetChannel.id) {
                    await message.reply(`🔒 For your privacy, results have been sent to your private channel: ${targetChannel}.`);
                }
            } catch (err) {
                console.error('Error creating private channel:', err);
                return message.reply('❌ Could not create or access your private channel. Please check my permissions.');
            }
        }

        // Extract date from filename
        let extractedDate = extractDateFromFilename(attachment.name);
        
        if (extractedDate) {
            await targetChannel.send(`📅 Detected trading date from filename: **${extractedDate}**`);
        } else {
            // Ask user for the date
            const askEmbed = new EmbedBuilder()
                .setColor(0xFFA500)
                .setTitle('📅 Date Required')
                .setDescription(
                    `I couldn't detect the trading date from the filename.\n\n` +
                    `**Please reply with the date in format:** \`YYYY-MM-DD\`\n` +
                    `Example: \`2025-01-15\`\n\n` +
                    `Or reply \`today\` to use today's date.\n` +
                    `Or reply \`skip\` to use dates from the Excel file.`
                )
                .setFooter({ text: 'You have 60 seconds to respond' });

            await targetChannel.send({ embeds: [askEmbed] });

            // Wait for user response
            const filter = (m) => m.author.id === message.author.id;
            
            try {
                const collected = await targetChannel.awaitMessages({
                    filter,
                    max: 1,
                    time: 60000,
                    errors: ['time']
                });

                const response = collected.first().content.trim().toLowerCase();

                if (response === 'today') {
                    extractedDate = new Date().toISOString().split('T')[0];
                    await targetChannel.send(`✅ Using today's date: **${extractedDate}**`);
                } else if (response === 'skip') {
                    await targetChannel.send(`⏭️ Skipping date override. Using dates from the Excel file.`);
                    extractedDate = null;
                } else if (isValidDateFormat(response)) {
                    extractedDate = response;
                    await targetChannel.send(`✅ Using date: **${extractedDate}**`);
                } else {
                    await targetChannel.send(`⚠️ Invalid date format. Using dates from the Excel file.\n💡 Tip: Name your file like \`NinjaTrader Grid 2025-01-15.xlsx\` for automatic detection.`);
                    extractedDate = null;
                }
            } catch (err) {
                await targetChannel.send(`⏰ No response received. Using dates from the Excel file.`);
                extractedDate = null;
            }
        }

        const tempDir = path.join(__dirname, '../../temp');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }
        const filePath = path.join(tempDir, attachment.name);

        const fileStream = fs.createWriteStream(filePath);
        https.get(attachment.url, function (response) {
            response.pipe(fileStream);
            fileStream.on('finish', async () => {
                fileStream.close();
                try {
                    await processExcel(filePath, targetChannel, message.author, extractedDate);
                } catch (err) {
                    console.error('Error processing Excel file:', err);
                    await targetChannel.send('❌ A critical error occurred while processing the file. Please ensure it is a valid NinjaTrader export.');
                } finally {
                    if (fs.existsSync(filePath)) {
                        fs.unlinkSync(filePath);
                    }
                }
            });
        }).on('error', (err) => {
            console.error('Error downloading file:', err);
            message.reply('❌ Failed to download the attachment.');
        });
    }
};

async function processExcel(filePath, channel, user, extractedDate) {
    try {
        const workbook = xlsx.readFile(filePath);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        let data = xlsx.utils.sheet_to_json(sheet);

        if (!data || data.length === 0) {
            await channel.send('⚠️ The file appears to be empty or unreadable.');
            return;
        }

        // Clean profit and commission values (remove $ and convert commas to dots)
        data = data.map(trade => {
            if (trade['Profit'] && typeof trade['Profit'] === 'string') {
                trade['Profit'] = parseFloat(trade['Profit'].replace(/[$\s]/g, '').replace(',', '.')) || 0;
            }
            if (trade['Commission'] && typeof trade['Commission'] === 'string') {
                trade['Commission'] = parseFloat(trade['Commission'].replace(/[$\s]/g, '').replace(',', '.')) || 0;
            }
            return trade;
        });

        // Apply extracted date to trades if available
        if (extractedDate) {
            data = applyDateToTrades(data, extractedDate);
        }

        const addedCount = await db.addTrades(user.id, data);
        const allTrades = await db.getTrades(user.id);

        if (allTrades.length === 0) {
            await channel.send('❌ Error: No trades were found in your history after the import.');
            return;
        }

        // Show import summary with date info
        let importMessage = `📥 **Import Successful!**\n`;
        importMessage += `🆕 New trades added: **${addedCount}**\n`;
        importMessage += `📚 Total trades in history: **${allTrades.length}**`;
        
        if (extractedDate) {
            importMessage += `\n📅 Trading date: **${extractedDate}**`;
        }

        await channel.send(importMessage);

        const stats = calculateStats(allTrades);
        const badges = getBadges(stats);

        const equityBuffer = await generateEquityCurve(stats.equityData);
        const pnlBuffer = await generatePnLChart(stats.pnlDistribution);
        const calendarBuffer = await generateCalendarChart(stats.dailyPnL);

        const equityAttachment = new AttachmentBuilder(equityBuffer, { name: 'equity-curve.png' });
        const pnlAttachment = new AttachmentBuilder(pnlBuffer, { name: 'pnl-dist.png' });
        const calendarAttachment = new AttachmentBuilder(calendarBuffer, { name: 'calendar-pnl.png' });

        const statsEmbed = new EmbedBuilder()
            .setColor(stats.totalPnL >= 0 ? '#2ECC71' : '#E74C3C')
            .setTitle(`📊 Cumulative Report - ${user.username}`)
            .setDescription(`Analysis based on **${allTrades.length}** total trades.`)
            .addFields(
                { name: 'Total PnL', value: `${stats.totalPnL.toFixed(2)} $`, inline: true },
                { name: 'Winrate', value: `${stats.winRate}%`, inline: true },
                { name: 'Profit Factor', value: `${stats.profitFactor}`, inline: true },
                { name: 'Total Trades', value: `${stats.count}`, inline: true },
                { name: 'Long PnL', value: `${stats.longPnL.toFixed(2)} $`, inline: true },
                { name: 'Commission', value: `${stats.commission.toFixed(2)} $`, inline: true },
            )
            .setImage('attachment://equity-curve.png')
            .setTimestamp();

        if (badges.length > 0) {
            statsEmbed.addFields({ name: '🏆 Badges Earned', value: badges.join('\n'), inline: false });
        }

        if (stats.currentStreak > 0) {
            statsEmbed.addFields({ name: '🔥 Current Streak', value: `${stats.currentStreak} Winning Day(s)`, inline: true });
        }

        await channel.send({
            embeds: [statsEmbed],
            files: [equityAttachment]
        });

        // PnL by Instrument breakdown
        const instruments = {};
        allTrades.forEach(trade => {
            const instrument = trade['Instrument'] || trade['instrument'] || 'Unknown';
            const profit = parseFloat(trade['Profit'] || trade['profit']) || 0;
            
            if (!instruments[instrument]) {
                instruments[instrument] = { totalPnL: 0, trades: 0, wins: 0 };
            }
            instruments[instrument].totalPnL += profit;
            instruments[instrument].trades++;
            if (profit > 0) instruments[instrument].wins++;
        });

        const sortedInstruments = Object.entries(instruments).sort((a, b) => b[1].totalPnL - a[1].totalPnL);
        
        let instrumentBreakdown = '';
        sortedInstruments.slice(0, 8).forEach(([name, data]) => {
            const winRate = data.trades > 0 ? ((data.wins / data.trades) * 100).toFixed(0) : 0;
            const emoji = data.totalPnL >= 0 ? '🟢' : '🔴';
            const sign = data.totalPnL >= 0 ? '+' : '';
            instrumentBreakdown += `${emoji} **${name}**: ${sign}${data.totalPnL.toFixed(2)} $ (${data.trades} trades, ${winRate}% WR)\n`;
        });

        if (instrumentBreakdown) {
            const instrumentEmbed = new EmbedBuilder()
                .setColor(0x0099FF)
                .setTitle('💹 P&L by Instrument')
                .setDescription(instrumentBreakdown)
                .setFooter({ text: 'Use !pnl for detailed breakdown' });
            
            await channel.send({ embeds: [instrumentEmbed] });
        }

        await channel.send({
            content: '**📅 Global Performance Calendar (Daily PnL)**',
            files: [calendarAttachment]
        });

        await channel.send({
            content: '**📊 P&L Distribution**',
            files: [pnlAttachment]
        });

    } catch (error) {
        console.error('Error in processExcel:', error);
        await channel.send('❌ An error occurred during the database operation or statistics calculation.');
    }
}