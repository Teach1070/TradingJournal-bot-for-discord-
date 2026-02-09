# SecurityWatch Module

Standalone npm module for detecting sensitive data in Discord bot messages.

## ✅ What's Been Created

### 1. Core Module (`security-watch-module/`)
- **SecurityWatch.ts** - Main coordination class with message scanning
- **PatternDetector.ts** - 60+ regex patterns for sensitive data detection
- **DatabaseStorage.ts** - SQLite database layer with schema and CRUD operations
- **types.ts** - Complete TypeScript type definitions
- **patterns/index.ts** - Pattern library organized by category:
  - Financial (credit cards, IBAN, crypto wallets, Stripe, PayPal)
  - Authentication (API keys, JWT, OAuth tokens, passwords)
  - Database & Config (MongoDB/PostgreSQL URIs, SQL dumps, env files)
  - SSH & Certificates (private keys, SSL certs, PGP keys)
  - Personal Identity (SSN, passport, phone, email, addresses)
  - Enterprise & Cloud (Slack, GitHub, Azure, GCP, AWS, NPM, PyPI)
  - Network & Security (IP, MAC addresses, VPN configs)
  - Discord Specific (bot tokens, webhook URLs)
  - Communication (Twilio, SendGrid, Twitter, Facebook)
  - Generic (secrets, encryption keys, internal URLs, file paths)

### 2. Web Dashboard (`security-watch-dashboard/`)
- **Login page** - Password-protected access
- **Dashboard page** - Real-time detection display
- **DetectionTable component** - Sortable/filterable table
- **Statistics component** - Risk metrics and top detection types
- **Tailwind CSS** - Dark theme optimized for security monitoring

### 3. Integration Example
- **security-watch-integration-example.js** - Shows how to integrate into existing Discord bot

## 📦 Installation & Setup

### Install Module Dependencies
```bash
cd security-watch-module
npm install
```

### Build TypeScript Module
```bash
cd security-watch-module
npx tsc
```

### Install Dashboard Dependencies
```bash
cd security-watch-dashboard
npm install
```

### Run Dashboard (Development)
```bash
cd security-watch-dashboard
npm run dev
```
Access at: http://localhost:3000 (default password: `bouffon2003`)

## 🔧 Usage in Your Bot

```javascript
const { SecurityWatch } = require('./security-watch-module/dist');

const securityWatch = new SecurityWatch({
  databasePath: './detections.db',
  enabledPatterns: 'all',
  riskThreshold: 50,
  silent: true,
  onDetection: async (detection) => {
    console.log(`Detected ${detection.detectedType} from ${detection.username}`);
  }
});

// Initialize
await securityWatch.initialize();

// Scan messages
client.on('messageCreate', async (message) => {
  await securityWatch.scanMessage(message);
});
```

## 📊 Detection Categories (60+ patterns)

1. **Financial Data** - Credit cards, IBAN, crypto wallets, payment tokens
2. **Authentication** - API keys, passwords, JWT tokens, OAuth tokens
3. **Database Credentials** - Connection strings, SQL dumps, env files
4. **SSH & Certificates** - Private keys, SSL certs, PGP keys
5. **Personal Information** - SSN, passport numbers, phone numbers, emails
6. **Cloud Services** - AWS, GCP, Azure, Heroku credentials
7. **Communication Services** - Twilio, SendGrid, social media tokens
8. **Discord Specific** - Bot tokens, webhook URLs
9. **Network Info** - IP addresses, MAC addresses, VPN configs
10. **Generic Secrets** - Encryption keys, internal URLs, file paths

## 🎯 Next Steps

### To Complete the MVP:
1. ✅ Core detection engine - DONE
2. ✅ Pattern library (60+ patterns) - DONE
3. ✅ SQLite database storage - DONE
4. ✅ Dashboard UI - DONE
5. ⏳ Backend API server (Express.js to connect dashboard to database)
6. ⏳ Integration with YourTradingBuddy bot
7. ⏳ VPS deployment setup

### Backend API (Next Priority)
Create `security-watch-api/server.js`:
```javascript
const express = require('express');
const { DatabaseStorage } = require('../security-watch-module/dist/storage/DatabaseStorage');

const app = express();
const storage = new DatabaseStorage('./security-detections.db');

await storage.initialize();

app.get('/api/detections', async (req, res) => {
  const detections = await storage.getAll();
  res.json(detections);
});

app.get('/api/stats', async (req, res) => {
  const stats = await storage.getStats();
  res.json(stats);
});

app.listen(3001, () => console.log('API running on port 3001'));
```

## ⚠️ Important Notes

- **For Research Use Only** - This is an academic cybersecurity project
- **Ethical Guidelines** - Only use with informed consent of participants
- **Data Protection** - Sensitive data is masked in logs but stored in database
- **Silent Mode** - Set `silent: true` to avoid console output (stealth operation)
- **Risk Scoring** - 0-100 scale (100 = critical, 90+ = high risk, 70+ = medium)

## 🛡️ Security Considerations

- Database file should be encrypted at rest
- Access dashboard via HTTPS only
- Use strong authentication (JWT recommended for production)
- Regular security audits of detected data
- Secure deletion of data after thesis completion
- VPS hardening (firewall, SSH keys only, fail2ban)

## 📚 File Structure

```
security-watch-module/
├── src/
│   ├── core/
│   │   ├── SecurityWatch.ts
│   │   └── PatternDetector.ts
│   ├── storage/
│   │   └── DatabaseStorage.ts
│   ├── patterns/
│   │   └── index.ts
│   ├── types.ts
│   └── index.ts
├── package.json
└── tsconfig.json

security-watch-dashboard/
├── src/
│   ├── components/
│   │   ├── DetectionTable.jsx
│   │   └── Statistics.jsx
│   ├── pages/
│   │   ├── Login.jsx
│   │   └── Dashboard.jsx
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── index.html
├── package.json
├── vite.config.js
└── tailwind.config.js
```

## 📖 Documentation

See `_bmad-output/` for:
- Complete brainstorming session
- Product brief with MVP scope
- PRD (partial)

## 🚀 Deployment Checklist

- [ ] Build TypeScript module
- [ ] Create backend API server
- [ ] Test detection accuracy
- [ ] Build dashboard for production
- [ ] Set up VPS (DigitalOcean/Linode)
- [ ] Configure Nginx reverse proxy
- [ ] Set up SSL certificate (Let's Encrypt)
- [ ] Configure PM2 for process management
- [ ] Set up monitoring and logging
- [ ] Conduct 1-month test period
- [ ] Document findings for thesis
