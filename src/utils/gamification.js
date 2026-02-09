/**
 * Computes badges and gamification elements based on stats.
 * @param {Object} stats - Stats object from calculateStats
 * @returns {Array} List of badges/achievements
 */
function getBadges(stats) {
    const badges = [];
    const winRate = parseFloat(stats.winRate);
    const profitFactor = parseFloat(stats.profitFactor);
    const totalTrades = stats.count;

    // 🎯 Sniper: > 80% Winrate (min 5 trades)
    if (totalTrades >= 5 && winRate >= 80) {
        badges.push('🎯 **Sniper** (Winrate > 80%)');
    }

    // 💎 Diamond Hands: Profit Factor > 2.0 (min 10 trades)
    if (totalTrades >= 10 && profitFactor >= 2.0) {
        badges.push('💎 **Diamond Hands** (PF > 2.0)');
    }

    // 🛡️ Survivor: > 20 trades
    if (totalTrades >= 20) {
        badges.push('🛡️ **Survivor** (+20 Trades)');
    }

    // 🔥 Hot Streak: Max Streak >= 3
    if (stats.maxStreak >= 3) {
        badges.push(`🔥 **Hot Streak** (${stats.maxStreak} jours verts max)`);
    }

    // Encouragements
    // 🤕 Tilter logic needs consecutive losses which we computed daily, 
    // but simplified here we can use winrate < 30%
    if (totalTrades >= 5 && winRate < 30) {
        badges.push('🤕 **Hold Tight** (Ça va remonter !)');
    }

    return badges;
}

module.exports = { getBadges };
