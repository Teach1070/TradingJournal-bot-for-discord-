const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, '../../trades.sqlite');
const db = new sqlite3.Database(dbPath);

// Initialize DB
db.serialize(() => {
    // Drop old table if exists and recreate with better unique constraint
    db.run(`CREATE TABLE IF NOT EXISTS trades (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId TEXT NOT NULL,
        tradeId TEXT,
        instrument TEXT,
        marketPos TEXT,
        exitTime TEXT,
        profit REAL,
        commission REAL,
        UNIQUE(userId, tradeId, exitTime, instrument)
    )`);
});

const dbModule = {
    addTrades: (userId, trades) => {
        return new Promise((resolve, reject) => {
            // 1. Aggregation Step
            const aggregatedTrades = {};

            trades.forEach(trade => {
                // Create a unique key using Trade number + Exit time + Instrument
                const exitTime = trade['Exit time'] || '';
                const instrument = trade['Instrument'] || '';
                const tradeNum = trade['Trade number'] || '';
                
                // Parse the date to normalize it
                let normalizedExitTime = exitTime;
                const dateObj = new Date(exitTime);
                if (!isNaN(dateObj.getTime())) {
                    normalizedExitTime = dateObj.toISOString();
                }
                
                // Unique key: combines trade number + exit time + instrument
                // This ensures same trade number from different days are different entries
                const uniqueKey = `${tradeNum}-${normalizedExitTime}-${instrument}`;

                if (!aggregatedTrades[uniqueKey]) {
                    aggregatedTrades[uniqueKey] = {
                        ...trade,
                        'Profit': parseFloat(trade['Profit']) || 0,
                        'Commission': parseFloat(trade['Commission']) || 0,
                        'Trade number': tradeNum,
                        'Exit time': normalizedExitTime,
                        '_uniqueKey': uniqueKey
                    };
                } else {
                    // Accumulate split executions
                    aggregatedTrades[uniqueKey]['Profit'] += (parseFloat(trade['Profit']) || 0);
                    aggregatedTrades[uniqueKey]['Commission'] += (parseFloat(trade['Commission']) || 0);
                }
            });

            const uniqueTrades = Object.values(aggregatedTrades);
            let insertedCount = 0;

            const stmt = db.prepare(`INSERT OR IGNORE INTO trades (userId, tradeId, instrument, marketPos, exitTime, profit, commission) VALUES (?, ?, ?, ?, ?, ?, ?)`);

            db.serialize(() => {
                db.run("BEGIN TRANSACTION");

                uniqueTrades.forEach(trade => {
                    const exitTime = trade['Exit time'];
                    const tradeId = trade['_uniqueKey'] || `${trade['Trade number']}-${exitTime}`;

                    stmt.run(
                        userId,
                        tradeId,
                        trade['Instrument'],
                        trade['Market pos.'],
                        exitTime,
                        trade['Profit'],
                        trade['Commission'],
                        function (err) {
                            if (!err && this.changes > 0) insertedCount++;
                        }
                    );
                });

                db.run("COMMIT", (err) => {
                    if (err) reject(err);
                    else resolve(insertedCount);
                });
            });
            stmt.finalize();
        });
    },

    getTrades: (userId) => {
        return new Promise((resolve, reject) => {
            db.all("SELECT * FROM trades WHERE userId = ? ORDER BY exitTime ASC", [userId], (err, rows) => {
                if (err) reject(err);
                else {
                    const formattedRows = rows.map(r => ({
                        'Instrument': r.instrument,
                        'Market pos.': r.marketPos,
                        'Exit time': r.exitTime,
                        'Profit': r.profit,
                        'Commission': r.commission
                    }));
                    resolve(formattedRows);
                }
            });
        });
    },

    resetTrades: (userId) => {
        return new Promise((resolve, reject) => {
            db.run("DELETE FROM trades WHERE userId = ?", [userId], function(err) {
                if (err) reject(err);
                else resolve(this.changes); // Return number of deleted trades
            });
        });
    },

    getTradesByMonth: (userId, month, year) => {
        return new Promise((resolve, reject) => {
            const monthStr = month.toString().padStart(2, '0');
            const pattern = `${year}-${monthStr}-%`;

            db.all("SELECT * FROM trades WHERE userId = ? AND exitTime LIKE ? ORDER BY exitTime ASC", [userId, pattern], (err, rows) => {
                if (err) reject(err);
                else {
                    const formattedRows = rows.map(r => ({
                        'Instrument': r.instrument,
                        'Market pos.': r.marketPos,
                        'Exit time': r.exitTime,
                        'Profit': r.profit,
                        'Commission': r.commission
                    }));
                    resolve(formattedRows);
                }
            });
        });
    },

    getAllUserIds: () => {
        return new Promise((resolve, reject) => {
            db.all("SELECT DISTINCT userId FROM trades", [], (err, rows) => {
                if (err) reject(err);
                else resolve(rows.map(r => r.userId));
            });
        });
    }
};

module.exports = dbModule;
