const { EmbedBuilder } = require('discord.js');

module.exports = {
    name: 'help',
    description: 'Displays all available commands',
    async execute(message, args) {
        const embed = new EmbedBuilder()
            .setColor(0x0099FF)
            .setTitle('📖 Trading Journal Bot - Help Center')
            .setDescription('Your personal trading performance analyzer!')
            .addFields(
                {
                    name: '📁 Import Trades',
                    value: 'Simply **drag & drop** your `.xlsx` file (NinjaTrader export) into any channel.\nThe bot will automatically analyze and save your trades.',
                    inline: false
                },
                {
                    name: '📊 Statistics',
                    value: [
                        '`!stats` - **Interactive dashboard** with buttons',
                        '`!analyze` - **Advanced analysis** (R:R, drawdown, etc.)',
                        '`!today` - Today\'s performance',
                        '`!week` - Weekly performance',
                        '`!month [MM] [YYYY]` - Monthly performance',
                        '`!calendar [MM] [YYYY]` - Visual calendar',
                        '`!pnl` - P&L breakdown by instrument',
                        '`!compare` - Compare this month vs last month',
                    ].join('\n'),
                    inline: false
                },
                {
                    name: '🏆 Trades & Ranking',
                    value: [
                        '`!best` - Your top 10 winning trades',
                        '`!worst` - Your top 10 losing trades',
                        '`!leaderboard` - Server ranking',
                        '`!rank` - Your position in ranking',
                    ].join('\n'),
                    inline: false
                },
                {
                    name: '⚙️ Management',
                    value: [
                        '`!export` - Export trades to CSV',
                        '`!reset` - ⚠️ Delete ALL your data',
                        '`!help` - Show this message',
                    ].join('\n'),
                    inline: false
                },
                {
                    name: '🔒 Privacy',
                    value: 'Your data is stored locally. The bot creates a private channel for your results.',
                    inline: false
                }
            )
            .setFooter({ text: 'Trading Journal Bot • Made with ❤️' })
            .setTimestamp();

        await message.reply({ embeds: [embed] });
    }
};
