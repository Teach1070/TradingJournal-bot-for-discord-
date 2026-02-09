/**
 * Calculates key trading metrics from parsed data.
 * @param {Array} trades 
 * @returns {Object} Stats object
 */
function calculateStats(trades) {
    // Handle empty or invalid input
    if (!trades || !Array.isArray(trades) || trades.length === 0) {
        return {
            count: 0,
            totalPnL: 0,
            winRate: 0,
            profitFactor: '0',
            commission: 0,
            longPnL: 0,
            shortPnL: 0,
            currentStreak: 0,
            maxStreak: 0,
            dailyPnL: {},
            equityData: [{ x: 0, y: 0 }],
            pnlDistribution: [0]
        };
    }

    let totalTrades = 0;
    let totalPnL = 0;
    let winningTrades = 0;
    let losingTrades = 0;
    let totalCommission = 0;
    let longPnL = 0;
    let shortPnL = 0;

    // Filter out invalid rows (e.g. empty lines)
    const validTrades = trades.filter(t => t && (t['Instrument'] || t['instrument']) && (t['Exit time'] || t['exitTime']));

    if (validTrades.length === 0) {
        return {
            count: 0,
            totalPnL: 0,
            winRate: 0,
            profitFactor: '0',
            commission: 0,
            longPnL: 0,
            shortPnL: 0,
            currentStreak: 0,
            maxStreak: 0,
            dailyPnL: {},
            equityData: [{ x: 0, y: 0 }],
            pnlDistribution: [0]
        };
    }

    const dailyPnL = {};
    let currentStreak = 0;
    let maxStreak = 0;

    // Sort trades by date for correct streak calculation
    validTrades.sort((a, b) => {
        const dateA = new Date(a['Exit time'] || a['exitTime']);
        const dateB = new Date(b['Exit time'] || b['exitTime']);
        return dateA - dateB;
    });

    validTrades.forEach(trade => {
        totalTrades++;

        // Convert to numbers (handle string format if necessary)
        const profit = parseFloat(trade['Profit'] || trade['profit']) || 0;
        const commission = Math.abs(parseFloat(trade['Commission'] || trade['commission'])) || 0;
        const direction = trade['Market pos.'] || trade['marketPos'] || '';
        const exitTime = trade['Exit time'] || trade['exitTime'];

        totalPnL += profit;
        totalCommission += commission;

        if (profit > 0) {
            winningTrades++;
        } else if (profit < 0) {
            losingTrades++;
        }

        if (direction === 'Long' || direction === 'long') {
            longPnL += profit;
        } else if (direction === 'Short' || direction === 'short') {
            shortPnL += profit;
        }

        // Daily PnL Aggregation
        const dateObj = new Date(exitTime);
        if (!isNaN(dateObj.getTime())) {
            const dateKey = dateObj.toISOString().split('T')[0]; // YYYY-MM-DD
            dailyPnL[dateKey] = (dailyPnL[dateKey] || 0) + profit;
        }
    });

    const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;

    // Calculate Streaks based on Daily PnL
    const sortedDates = Object.keys(dailyPnL).sort();
    let tempStreak = 0;
    sortedDates.forEach(date => {
        if (dailyPnL[date] > 0) {
            tempStreak++;
            if (tempStreak > maxStreak) maxStreak = tempStreak;
        } else {
            tempStreak = 0;
        }
    });
    currentStreak = tempStreak;

    // Profit Factor Calculation
    const grossWin = validTrades.reduce((acc, t) => {
        const p = parseFloat(t['Profit'] || t['profit']) || 0;
        return acc + (p > 0 ? p : 0);
    }, 0);
    
    const grossLoss = Math.abs(validTrades.reduce((acc, t) => {
        const p = parseFloat(t['Profit'] || t['profit']) || 0;
        return acc + (p < 0 ? p : 0);
    }, 0));
    
    const profitFactor = grossLoss > 0 ? (grossWin / grossLoss).toFixed(2) : '∞';

    // Calculate Equity Curve dynamically (Running Total)
    let runningEquity = 0;
    const equityData = validTrades.map((t, index) => {
        runningEquity += (parseFloat(t['Profit'] || t['profit']) || 0);
        return { x: index + 1, y: runningEquity };
    });

    // PnL Distribution
    const pnlDistribution = validTrades.map(t => parseFloat(t['Profit'] || t['profit']) || 0);

    return {
        count: totalTrades,
        totalPnL: parseFloat(totalPnL.toFixed(2)),
        winRate: parseFloat(winRate.toFixed(2)),
        profitFactor: profitFactor,
        commission: parseFloat(totalCommission.toFixed(2)),
        longPnL: parseFloat(longPnL.toFixed(2)),
        shortPnL: parseFloat(shortPnL.toFixed(2)),
        currentStreak: currentStreak,
        maxStreak: maxStreak,
        dailyPnL: dailyPnL,
        equityData: equityData.length > 0 ? equityData : [{ x: 0, y: 0 }],
        pnlDistribution: pnlDistribution.length > 0 ? pnlDistribution : [0]
    };
}

module.exports = { calculateStats };
