const { ChartJSNodeCanvas } = require('chartjs-node-canvas');

const width = 1000;
const height = 400;
const backgroundColour = '#2C2F33';

const chartCallback = (ChartJS) => {
    ChartJS.defaults.color = '#FFFFFF';
    ChartJS.defaults.font.family = 'Arial';
};

const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height, backgroundColour, chartCallback });

async function generateCalendarChart(dailyPnL, month = null, year = null) {
    // Handle empty data
    if (!dailyPnL || typeof dailyPnL !== 'object' || Object.keys(dailyPnL).length === 0) {
        dailyPnL = { [new Date().toISOString().split('T')[0]]: 0 };
    }

    let dates = Object.keys(dailyPnL).sort();

    // If specific month requested, generate ALL days for that month
    if (month && year) {
        dates = [];
        const daysInMonth = new Date(year, month, 0).getDate();

        for (let d = 1; d <= daysInMonth; d++) {
            const dateStr = `${year}-${month.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
            dates.push(dateStr);
        }
    }

    const values = dates.map(d => dailyPnL[d] || 0);
    
    // Enhanced gradient colors
    const backgroundColors = values.map(v => {
        if (v > 100) return 'rgba(46, 204, 113, 1)';      // Strong green
        if (v > 0) return 'rgba(46, 204, 113, 0.6)';      // Light green
        if (v < -100) return 'rgba(231, 76, 60, 1)';      // Strong red
        if (v < 0) return 'rgba(231, 76, 60, 0.6)';       // Light red
        return 'rgba(149, 165, 166, 0.3)';                 // Grey for 0
    });

    const borderColors = values.map(v => {
        if (v > 0) return 'rgb(46, 204, 113)';
        if (v < 0) return 'rgb(231, 76, 60)';
        return 'rgb(149, 165, 166)';
    });

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const title = month ? `📅 ${monthNames[month - 1]} ${year}` : '📅 Performance Calendar';

    const configuration = {
        type: 'bar',
        data: {
            labels: dates.map(d => {
                const parts = d.split('-');
                return `${parts[2]}/${parts[1]}`; // DD/MM format
            }),
            datasets: [{
                label: 'Daily P&L ($)',
                data: values,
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
                    text: title,
                    font: { size: 18, weight: 'bold' },
                    color: '#FFFFFF',
                    padding: 20
                },
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `P&L: ${context.raw >= 0 ? '+' : ''}${context.raw.toFixed(2)} $`;
                        }
                    }
                }
            },
            scales: {
                y: { 
                    beginAtZero: true,
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    ticks: { 
                        color: '#FFFFFF',
                        callback: function(value) { return value + ' $'; }
                    },
                    title: { display: true, text: 'P&L ($)', color: '#FFFFFF' }
                },
                x: { 
                    grid: { display: false },
                    ticks: { 
                        color: '#FFFFFF',
                        maxRotation: 45,
                        minRotation: 45
                    },
                    title: { display: true, text: 'Date', color: '#FFFFFF' }
                }
            }
        }
    };

    return await chartJSNodeCanvas.renderToBuffer(configuration);
}

module.exports = { generateCalendarChart };
