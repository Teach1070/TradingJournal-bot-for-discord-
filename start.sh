#!/bin/bash

# Script de lancement pour TradingJournal Bot + Dashboard
# Usage: ./start.sh

# Aller dans le dossier du projet
cd /home/hannibal/Bureau/TradingJournal-bot-for-discord--main/TradingJournal-bot-for-discord--main

echo "🚀 Démarrage des services..."
echo ""

# Configuration du chemin Node.js
export PATH="/home/hannibal/.var/app/com.visualstudio.code/config/nvm/versions/node/v24.13.0/bin:$PATH"

# Créer le dossier logs s'il n'existe pas (chemin absolu)
mkdir -p /home/hannibal/Bureau/TradingJournal-bot-for-discord--main/TradingJournal-bot-for-discord--main/logs

echo "1️⃣  Lancement du BOT Discord..."
cd /home/hannibal/Bureau/TradingJournal-bot-for-discord--main/TradingJournal-bot-for-discord--main
nohup node index.js > /home/hannibal/Bureau/TradingJournal-bot-for-discord--main/TradingJournal-bot-for-discord--main/logs/bot.log 2>&1 &
echo "   Bot lancé (PID: $!)"

echo ""
echo "2️⃣  Lancement de l'API Backend..."
cd /home/hannibal/Bureau/TradingJournal-bot-for-discord--main/TradingJournal-bot-for-discord--main/security-watch-api
nohup node server.js > /home/hannibal/Bureau/TradingJournal-bot-for-discord--main/TradingJournal-bot-for-discord--main/logs/api.log 2>&1 &
echo "   API lancée (PID: $!)"

echo ""
echo "3️⃣  Lancement du Dashboard..."
cd /home/hannibal/Bureau/TradingJournal-bot-for-discord--main/TradingJournal-bot-for-discord--main/security-watch-dashboard
nohup npm run dev > /home/hannibal/Bureau/TradingJournal-bot-for-discord--main/TradingJournal-bot-for-discord--main/logs/dashboard.log 2>&1 &
echo "   Dashboard lancé (PID: $!)"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Tous les services sont lancés !"
echo ""
echo "📊 Dashboard: http://localhost:3000"
echo "🔑 Mot de passe: 2013"
echo ""
echo "📁 Logs disponibles dans:"
echo "   - /home/hannibal/Bureau/TradingJournal-bot-for-discord--main/TradingJournal-bot-for-discord--main/logs/bot.log"
echo "   - /home/hannibal/Bureau/TradingJournal-bot-for-discord--main/TradingJournal-bot-for-discord--main/logs/api.log"
echo "   - /home/hannibal/Bureau/TradingJournal-bot-for-discord--main/TradingJournal-bot-for-discord--main/logs/dashboard.log"
echo ""
echo "Pour arrêter: ./stop.sh"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
