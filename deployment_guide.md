# Deployment & Scaling Guide (VPS + Database)

YourTradingBuddy is production ready on a single machine, but this guide outlines how to host it 24/7 and prepare for thousands of traders.

## 1. Hosting Options

| Option | Recommended Providers | Est. Cost | Pros | Cons |
| --- | --- | --- | --- | --- |
| **VPS (DIY Linux)** | OVH, Hetzner, DigitalOcean | €4–6 / month | Full control, predictable resources, cheapest option | You manage security updates + backups |
| **PaaS (Managed)** | Railway, Render, Heroku | €5–8 / month | GitHub auto-deploys, zero server maintenance | Slightly higher cost for same specs |

👉 **Recommendation:** Start with an OVH or Hetzner VPS (Ubuntu 22.04). It’s inexpensive and powerful enough for multi-server bots.

## 2. Database Choices

SQLite is perfect for single-machine setups, but for larger deployments switch to PostgreSQL.

| Option | Provider | Est. Cost | Pros | Migration Effort |
| --- | --- | --- | --- | --- |
| **Managed Postgres** | Supabase, Neon, Railway | Free tier → €10–25 | Automated backups, dashboards, instant scaling | Easy |
| **Self-hosted Postgres** | Same VPS | Included | Zero vendor lock-in | You must handle backups & monitoring |

👉 **Recommendation:** Supabase’s free tier (500 MB) comfortably stores millions of trades while providing point-in-time recovery.

## 3. Expected Monthly Budget

- **Entry level:** ~€5 (small VPS + free Postgres tier)
- **High volume:** ~€30 (larger VPS + paid managed database)

## 4. Migration Steps

Complexity: **Low to moderate (3/10)**

1. Replace `sqlite3` with `pg` inside `src/database/db.js`.
2. Update SQL statements where syntax differs (mostly `AUTOINCREMENT` → `SERIAL`).
3. Add DB credentials to `.env` (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE`).
4. Provision Supabase/Neon or install Postgres on the VPS.
5. Use `pm2` (or systemd) to keep `npm start` running after reboots/crashes.

Need help with the PostgreSQL migration? Open an issue or reach out and we can script the changes.
