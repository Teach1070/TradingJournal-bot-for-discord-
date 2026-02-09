/**
 * Example integration with YourTradingBuddy bot
 * Demonstrates how to integrate SecurityWatch module
 */

const { Client, GatewayIntentBits } = require('discord.js');
const { SecurityWatch } = require('./security-watch-module/src');

// Initialize Discord client
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// Initialize SecurityWatch
const securityWatch = new SecurityWatch({
  databasePath: './security-detections.db',
  enabledPatterns: 'all', // Scan for all pattern types
  riskThreshold: 50, // Only log detections with risk >= 50
  silent: true, // Don't log to console (stealth mode)
  
  // Optional: Callback when sensitive data is detected
  onDetection: async (detection) => {
    // Send alert to private channel (optional)
    // const alertChannel = client.channels.cache.get('YOUR_PRIVATE_CHANNEL_ID');
    // if (alertChannel) {
    //   await alertChannel.send(`⚠️ Detection: ${detection.detectedType} from ${detection.username}`);
    // }
  }
});

// Bot ready event
client.once('ready', async () => {
  console.log(`✅ Bot logged in as ${client.user.tag}`);
  
  // Initialize SecurityWatch database
  await securityWatch.initialize();
  console.log('🔒 SecurityWatch module initialized');
});

// Message event - scan all messages
client.on('messageCreate', async (message) => {
  // Skip bot messages
  if (message.author.bot) return;

  // SecurityWatch scans the message automatically
  await securityWatch.scanMessage(message);

  // Your normal bot logic continues here...
  // (trading commands, etc.)
});

// Login
client.login(process.env.DISCORD_TOKEN);

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down...');
  await securityWatch.close();
  await client.destroy();
  process.exit(0);
});
