# 📘 YourTradingBuddy – User Guide

Welcome! This guide walks you through onboarding, importing trades, and getting the most out of YourTradingBuddy.

## 🚀 Quick Install

1. Clone the repository, run `npm install`, and start the bot with `npm start`.
2. Invite the Discord application to your server with **Administrator** privileges (the bot auto-creates channels).
3. Once the console says “Bot is online”, YourTradingBuddy is ready.

## 📥 Importing Trades

1. Export your trade history from **NinjaTrader** as an Excel `.xlsx` file.
2. Drag-and-drop the file into any channel where the bot is present.
3. The bot instantly creates (or reuses) your private channel `myprivatejournal-username`, parses the file, and posts charts + stats inside that room.
4. Future commands (`!stats`, `!today`, `!calendar`, etc.) must be executed from your private journal to keep data isolated.

## 📰 Automated Macro Calendar

- When the bot joins a guild it creates/normalizes the `#trading-calendar` channel.
- Every day at 08:00 Europe/Paris, it publishes the ForexFactory schedule with CET/CEST times, impact badges, and deep links.
- A reminder worker pings `@everyone` 15 minutes before medium/high-impact news.
- Use `!economic` at any time to regenerate the daily embed.

## 📅 Core Features

### Multi-user calendars
- Command: `!calendar [month] [year]`
- Example: `!calendar 09 2025`
- Output: heatmap PNG + summary embed in your private journal.

### Gamification
- Unlock badges such as **Sniper** (win rate > 60%), **Diamond Hands** (profit factor > 2), **Hot Streak** (3+ winning days), etc.

### Data management
- `!reset` wipes your local history after a confirmation prompt.
- `!export` downloads every stored trade as CSV.

## 🔒 Privacy

- All trade data remains in `trades.sqlite` on your machine.
- Only you (and server admins) can view your `myprivatejournal-*` channel; everyone else sees just the `#yourtradingbuddy` hub.
- Each user’s imports, stats, and charts are fully isolated—multiple traders can coexist on the same server safely.

---
Happy trading! 📈
