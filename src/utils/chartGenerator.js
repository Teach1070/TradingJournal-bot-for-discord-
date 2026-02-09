const { ChartJSNodeCanvas } = require('chartjs-node-canvas');

const width = 900;
const height = 450;
const backgroundColour = '#2C2F33'; // Discord dark theme color

const chartCallback = (ChartJS) => {
    ChartJS.defaults.responsive = true;
    ChartJS.defaults.maintainAspectRatio = false;
    ChartJS.defaults.color = '#FFFFFF';
    ChartJS.defaults.borderColor = '#4A4A4A';
    ChartJS.defaults.font.family = 'Arial';
};

const chartJSNodeCanvas = new ChartJSNodeCanvas({ 
    width, 
    height, 
    backgroundColour,
    chartCallback 
});

async function generateEquityCurve(data) {
    if (!data || !Array.isArray(data) || data.length === 0) {
        data = [{ x: 0, y: 0 }];
    }

    // Determine if overall profitable
    const finalValue = data[data.length - 1]?.y || 0;
    const lineColor = finalValue >= 0 ? 'rgb(46, 204, 113)' : 'rgb(231, 76, 60)';
    const fillColor = finalValue >= 0 ? 'rgba(46, 204, 113, 0.2)' : 'rgba(231, 76, 60, 0.2)';

    const configuration = {
        type: 'line',
        data: {
            labels: data.map((d, i) => i + 1),
            datasets: [{
                label: 'Cumulative P&L ($)',
                data: data.map(d => d.y || 0),
                borderColor: lineColor,
                backgroundColor: fillColor,
                tension: 0.3,
                fill: true,
                pointRadius: data.length > 50 ? 0 : 3,
                pointBackgroundColor: lineColor,
                borderWidth: 2
            }]
        },
        options: {
            plugins: {
                title: { 
                    display: true, 
                    text: '📈 Equity Curve',
                    font: { size: 18, weight: 'bold' },
                    color: '#FFFFFF',
                    padding: 20
                },
                legend: { 
                    display: true,
                    labels: { color: '#FFFFFF', font: { size: 12 } }
                }
            },
            scales: {
                y: { 
                    beginAtZero: false,
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    ticks: { 
                        color: '#FFFFFF',
                        callback: function(value) { return value + ' $'; }
                    },
                    title: { display: true, text: 'Cumulative P&L ($)', color: '#FFFFFF' }
                },
                x: { 
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    ticks: { color: '#FFFFFF' },
                    title: { display: true, text: 'Trade #', color: '#FFFFFF' }
                }
            }
        }
    };
    return await chartJSNodeCanvas.renderToBuffer(configuration);
}

async function generatePnLChart(pnlData) {
    if (!pnlData || !Array.isArray(pnlData) || pnlData.length === 0) {
        pnlData = [0];
    }

    // Create gradient colors for bars
    const backgroundColors = pnlData.map(v => 
        v >= 0 ? 'rgba(46, 204, 113, 0.8)' : 'rgba(231, 76, 60, 0.8)'
    );
    const borderColors = pnlData.map(v => 
        v >= 0 ? 'rgb(46, 204, 113)' : 'rgb(231, 76, 60)'
    );

    const configuration = {
        type: 'bar',
        data: {
            labels: pnlData.map((_, i) => i + 1),
            datasets: [{
                label: 'P&L per Trade ($)',
                data: pnlData,
                backgroundColor: backgroundColors,
                borderColor: borderColors,
                borderWidth: 1,
                borderRadius: 4
            }]
        },
        options: {
            plugins: {
                title: { 
                    display: true, 
                    text: '📊 P&L Distribution',
                    font: { size: 18, weight: 'bold' },
                    color: '#FFFFFF',
                    padding: 20
                },
                legend: { display: false }
            },
            scales: {
                y: { 
                    beginAtZero: true,
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    ticks: { 
                        color: '#FFFFFF',
                        callback: function(value) { return value + ' $'; }
                    }
                },
                x: { 
                    grid: { display: false },
                    ticks: { 
                        color: '#FFFFFF',
                        maxTicksLimit: 20
                    }
                }
            }
        }
    };
    return await chartJSNodeCanvas.renderToBuffer(configuration);
}

async function generateHourlyChart(trades) {
    // Initialize hours array (0-23)
    const hourlyData = Array(24).fill(0);
    const hourlyTrades = Array(24).fill(0);

    trades.forEach(trade => {
        const exitTime = trade['Exit time'] || trade['exitTime'];
        if (exitTime) {
            const date = new Date(exitTime);
            if (!isNaN(date.getTime())) {
                const hour = date.getHours();
                const profit = parseFloat(trade['Profit'] || trade['profit']) || 0;
                hourlyData[hour] += profit;
                hourlyTrades[hour]++;
            }
        }
    });

    const labels = Array.from({ length: 24 }, (_, i) => `${i}:00`);
    const backgroundColors = hourlyData.map(v => 
        v >= 0 ? 'rgba(46, 204, 113, 0.8)' : 'rgba(231, 76, 60, 0.8)'
    );

    const configuration = {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'P&L by Hour ($)',
                data: hourlyData,
                backgroundColor: backgroundColors,
                borderRadius: 4
            }]
        },
        options: {
            plugins: {
                title: { 
                    display: true, 
                    text: '⏰ Performance by Hour',
                    font: { size: 18, weight: 'bold' },
                    color: '#FFFFFF',
                    padding: 20
                },
                legend: { display: false }
            },
            scales: {
                y: { 
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    ticks: { 
                        color: '#FFFFFF',
                        callback: function(value) { return value + ' $'; }
                    }
                },
                x: { 
                    grid: { display: false },
                    ticks: { color: '#FFFFFF' }
                }
            }
        }
    };
    return await chartJSNodeCanvas.renderToBuffer(configuration);
}

async function generateWeekdayChart(trades) {
    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const weekdayData = Array(7).fill(0);
    const weekdayTrades = Array(7).fill(0);

    trades.forEach(trade => {
        const exitTime = trade['Exit time'] || trade['exitTime'];
        if (exitTime) {
            const date = new Date(exitTime);
            if (!isNaN(date.getTime())) {
                const day = date.getDay();
                const profit = parseFloat(trade['Profit'] || trade['profit']) || 0;
                weekdayData[day] += profit;
                weekdayTrades[day]++;
            }
        }
    });

    const backgroundColors = weekdayData.map(v => 
        v >= 0 ? 'rgba(46, 204, 113, 0.8)' : 'rgba(231, 76, 60, 0.8)'
    );

    const configuration = {
        type: 'bar',
        data: {
            labels: weekdays,
            datasets: [{
                label: 'P&L by Day ($)',
                data: weekdayData,
                backgroundColor: backgroundColors,
                borderRadius: 4
            }]
        },
        options: {
            plugins: {
                title: { 
                    display: true, 
                    text: '📆 Performance by Day of Week',
                    font: { size: 18, weight: 'bold' },
                    color: '#FFFFFF',
                    padding: 20
                },
                legend: { display: false }
            },
            scales: {
                y: { 
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    ticks: { 
                        color: '#FFFFFF',
                        callback: function(value) { return value + ' $'; }
                    }
                },
                x: { 
                    grid: { display: false },
                    ticks: { color: '#FFFFFF' }
                }
            }
        }
    };
    return await chartJSNodeCanvas.renderToBuffer(configuration);
}

module.exports = { generateEquityCurve, generatePnLChart, generateHourlyChart, generateWeekdayChart };
