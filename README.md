# 🤖 YourTradingBuddy – Discord Trading Journal Bot

YourTradingBuddy automates every step of running a trading journal directly inside Discord. It ingests NinjaTrader exports, generates private analytics spaces for each trader, posts ForexFactory news, and keeps the entire flow secure on your own infrastructure.

## ✨ Highlights

- 📁 **One‑click ingestion:** drag any NinjaTrader `.xlsx` file and the bot parses, cleans, and stores every trade.
- 🔒 **My Private Journal:** each trader receives a dedicated channel named `myprivatejournal-username`, invisible to everyone except admins.
- 🧠 **Rich analytics:** dashboards, heatmaps, distribution charts, and leaderboards powered by Chart.js + Luxon.
- 🏅 **Gamification:** badges for streaks, profit factor, consistency, and more.
- 📰 **Automated macro feed:** the `#trading-calendar` channel publishes the ForexFactory calendar daily (CET/CEST) with @everyone reminders 15 minutes before medium/high-impact releases.
- ⚙️ **Self-hosted & private:** SQLite stays on your machine, no cloud sync, no external API calls beyond the ForexFactory XML feed.

## 🗺️ Feature Breakdown

| Area | Details |
| --- | --- |
| Trade Imports | Excel parser, serial-date conversion, automatic date detection from filenames, duplicate prevention using `(userId, tradeId, exitTime, instrument)` |
| Visualizations | Equity curve, P&L distribution, calendar heatmap, hourly/day-of-week charts, instrument breakdowns |
| Commands | 16 Discord commands (`!stats`, `!today`, `!compare`, `!economic`, …) plus button interactions for quick drill-downs |
| Private UX | `#yourtradingbuddy` hub posts the welcome embeds + button, `myprivatejournal-*` channels hold every user’s files and command output |
| Macro Coverage | Daily embed + on-demand `!economic`, cached responses, automatic retries on HTTP 429, reminder worker |
| Security | Local SQLite DB, per-user permissions, admin overrides, zero logging of trade payloads |

## 🧱 Tech Stack

- Node.js 18, discord.js v14
- SQLite3 for persistent storage
- Luxon, axios, xml2js for timezones + XML parsing
- chart.js-node-canvas for PNG generation
- node-cron for daily publishing
- Jest for unit tests (`newsService` suite)

## 🗂️ Project Layout

```
Discord-bot-for-trading/
├── index.js                 # Bot bootstrap + events + cron jobs
├── package.json             # Scripts and dependencies
├── trades.sqlite            # Local journal data
├── src/
│   ├── commands/            # !stats, !today, !month, !economic, ...
│   ├── handlers/            # fileHandler (imports), buttonHandler (interactions)
│   ├── utils/               # botSetup, channelManager, chart/calendar generators
│   ├── services/newsService # ForexFactory fetcher + cache
│   └── database/db.js       # SQLite queries
├── docs/                    # Supplementary guides
└── README.md                # You are here
```

## 🚀 Getting Started

### Requirements

- Node.js 18+
- Discord bot token + client ID
- NinjaTrader exports in `.xlsx` format

### Setup

```bash
git clone <repo>
cd Discord-bot-for-trading
npm install
```

Create a `.env` file:

```
DISCORD_TOKEN=your_discord_bot_token
CLIENT_ID=your_application_client_id
```

Start the bot:

```bash
npm start
```

The console will confirm:

```
✅ Bot is online! Logged in as YourTradingBuddy#XXXX
📊 Loaded 16 commands.
🌐 Active in N server(s).
```

## 📥 Using the Bot

1. Export trades from NinjaTrader (`File → Utilities → Export → Excel`).
2. Drag the `.xlsx` file into any Discord channel where the bot is present.
3. YourTradingBuddy detects the file, creates `myprivatejournal-username` if needed, moves the conversation there, and posts charts + stats.

Key commands (run **inside** your private journal):

| Command | Description |
| --- | --- |
| `!stats` | Interactive dashboard with buttons for equity, calendar, distribution, instruments, etc. |
| `!today`, `!week`, `!month [MM] [YYYY]` | Time-sliced performance |
| `!calendar [MM] [YYYY]` | Calendar heatmap export |
| `!pnl`, `!compare`, `!analyze` | Advanced analytics |
| `!best`, `!worst`, `!leaderboard`, `!rank` | Leaderboards + trade highlights |
| `!economic` | Regenerate today’s ForexFactory embed |
| `!export`, `!reset`, `!help` | Management utilities |

The button labeled **“Create my private space”** inside `#yourtradingbuddy` jump-starts the onboarding for new traders.

## 📰 Automated Macro Coverage

- `#trading-calendar` is created on every guild join (legacy `#trading-news` channels are renamed automatically).
- Daily post at 08:00 Europe/Paris with grouped times, impact icons, country flags, and clickable event links.
- Reminder worker checks every minute and pings `@everyone` 15 minutes before medium/high-impact releases.
- `!economic` allows manual refresh if the feed was updated mid-day.

## 🔐 Privacy & Reliability

- SQLite DB stays on disk (`trades.sqlite`). No cloud syncing.
- Private journals deny `@everyone` and allow only the owner, admins, and the bot.
- Per-guild locks prevent duplicate channel creation or race conditions.
- File attachments are processed and then discarded—no persistent upload store.

## 🧪 Testing

```bash
npx jest
```

Unit tests cover the ForexFactory parser (time sanitation, Luxon conversions, caching). Extend this suite when adding new services.

## 🛣️ Roadmap Ideas

- PostgreSQL/Supabase backend option for multi-server scale
- Docker + GitHub Actions deployment pipeline
- Strategy tagging + journaling notes
- Interactive web dashboard companion

## 📄 License & Support

Personal-use license. For bugs or feature requests, open an issue or reach out directly.

---

**Current Version:** 1.2.0  
**Last Updated:** 3 Feb 2026  
**Status:** ✅ Production ready

