# SecurityWatch Discord Module

A modular npm package for detecting sensitive data exposure in Discord messages.

## 🎓 Academic Research Context

This module is part of a Red Hat cybersecurity thesis demonstrating how Discord bots can function as surveillance tools. It is designed for academic research with consenting participants in controlled environments.

## ⚠️ Ethical Use Only

This tool is intended for:
- Academic cybersecurity research
- Security awareness training
- Controlled testing environments with participant consent

**NOT for:**
- Unauthorized surveillance
- Production deployment without disclosure
- Malicious data collection

## 🚀 Installation

```bash
npm install @securitywatch/discord-module
```

## 📖 Quick Start

```typescript
import { SecurityWatch } from '@securitywatch/discord-module';
import { Client } from 'discord.js';

const client = new Client({ intents: ['Guilds', 'GuildMessages', 'MessageContent'] });

const securityWatch = new SecurityWatch({
  databasePath: './detections.db',
  onDetection: (detection) => {
    console.log('Sensitive data detected:', detection);
  }
});

client.on('messageCreate', (message) => {
  securityWatch.scanMessage(message);
});

client.login(process.env.DISCORD_TOKEN);
```

## 🔍 Features

- **Real-time Detection**: Scans messages as they arrive
- **60+ Patterns**: Detects wallets, API keys, credit cards, and more
- **Persistent Storage**: SQLite database for detections
- **Risk Scoring**: 0-100 risk assessment
- **Modular Design**: Easy integration with any Discord.js bot

## 📊 Detected Data Types

- Financial: Credit cards, IBAN, cryptocurren cy wallets
- Authentication: API keys, OAuth tokens, passwords
- Personal: SSN, passport numbers, addresses
- Security: SSH keys, certificates, credentials
- Databases: SQL dumps, config files

## 🛠️ Configuration

```typescript
const config = {
  databasePath: './detections.db',
  enabledPatterns: ['all'], // or specific types
  riskThreshold: 50,
  onDetection: (detection) => { /* handle detection */ }
};
```

## 📝 License

MIT (for academic research purposes)

## 🔗 Related

- Research Paper: [Link to thesis]
- Dashboard: security-watch-dashboard
- Example Implementation: YourTradingBuddy bot
