const { ChannelType, PermissionsBitField } = require('discord.js');

/**
 * Ensures a private channel exists for the user.
 * @param {import('discord.js').Guild} guild 
 * @param {import('discord.js').User} user 
 * @returns {Promise<import('discord.js').TextChannel>}
 */
async function ensurePrivateChannel(guild, user) {
    const cleanUsername = user.username.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const channelName = `myprivatejournal-${cleanUsername}`;

    // Check if channel already exists
    const existingChannel = guild.channels.cache.find(c => c.name === channelName && c.type === ChannelType.GuildText);
    if (existingChannel) {
        return existingChannel;
    }

    // Create new private channel
    try {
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
        
        // Send welcome message
        const { EmbedBuilder } = require('discord.js');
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
        
        return newChannel;
    } catch (error) {
        console.error('Error creating private channel:', error);
        throw new Error('Failed to create private channel');
    }
}

module.exports = { ensurePrivateChannel };
