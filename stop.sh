#!/bin/bash

# Script d'arrêt pour TradingJournal Bot + Dashboard
# Usage: ./stop.sh

echo "🛑 Arrêt des services..."
echo ""

# Arrêter le bot
BOT_PID=$(pgrep -f "node index.js" | head -1)
if [ -n "$BOT_PID" ]; then
    kill $BOT_PID 2>/dev/null
    echo "✅ Bot arrêté (PID: $BOT_PID)"
else
    echo "⚠️  Bot non trouvé"
fi

# Arrêter l'API
API_PID=$(pgrep -f "node server.js" | head -1)
if [ -n "$API_PID" ]; then
    kill $API_PID 2>/dev/null
    echo "✅ API arrêtée (PID: $API_PID)"
else
    echo "⚠️  API non trouvée"
fi

# Arrêter le dashboard
DASH_PID=$(pgrep -f "vite" | head -1)
if [ -n "$DASH_PID" ]; then
    kill $DASH_PID 2>/dev/null
    echo "✅ Dashboard arrêté (PID: $DASH_PID)"
else
    echo "⚠️  Dashboard non trouvé"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Tous les services sont arrêtés !"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
