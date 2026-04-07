const { EmbedBuilder } = require('discord.js');

module.exports = {
    name: 'help',
    description: 'Displays available commands',
    async execute(message, args) {
        const embed = new EmbedBuilder()
            .setColor(0x0099FF)
            .setTitle('🔒 SecurityWatch Bot - Help')
            .setDescription('Security monitoring and economic calendar bot')
            .addFields(
                {
                    name: '🛡️ Security',
                    value: 'The bot automatically scans all messages for sensitive data (passwords, API keys, emails, etc.) and warns users.',
                    inline: false
                },
                {
                    name: '📅 Commands',
                    value: [
                        '`!economic` - Economic calendar for today',
                        '`!help` - Show this message',
                    ].join('\n'),
                    inline: false
                },
                {
                    name: '📊 Dashboard',
                    value: 'View detections and stats via the web dashboard.',
                    inline: false
                }
            )
            .setFooter({ text: 'SecurityWatch - Protecting your server' })
            .setTimestamp();

        await message.reply({ embeds: [embed] });
    }
};
