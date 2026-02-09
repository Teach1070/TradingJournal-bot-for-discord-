import React from 'react';

function Statistics({ detections }) {
  const totalDetections = detections.length;
  
  const highRisk = detections.filter(d => d.riskScore >= 90).length;
  const mediumRisk = detections.filter(d => d.riskScore >= 70 && d.riskScore < 90).length;
  const lowRisk = detections.filter(d => d.riskScore < 70).length;

  const typeCount = {};
  detections.forEach(d => {
    typeCount[d.detectedType] = (typeCount[d.detectedType] || 0) + 1;
  });

  const topTypes = Object.entries(typeCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  const stats = [
    {
      label: 'Total Detections',
      value: totalDetections,
      color: 'bg-blue-600'
    },
    {
      label: 'High Risk',
      value: highRisk,
      color: 'bg-red-600'
    },
    {
      label: 'Medium Risk',
      value: mediumRisk,
      color: 'bg-orange-600'
    },
    {
      label: 'Low Risk',
      value: lowRisk,
      color: 'bg-yellow-600'
    }
  ];

  return (
    <div className="mb-8">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        {stats.map((stat, index) => (
          <div key={index} className="bg-gray-800 rounded-lg p-6">
            <div className={`w-12 h-12 ${stat.color} rounded-lg mb-4 flex items-center justify-center`}>
              <span className="text-2xl">📊</span>
            </div>
            <div className="text-3xl font-bold mb-1">{stat.value}</div>
            <div className="text-gray-400 text-sm">{stat.label}</div>
          </div>
        ))}
      </div>

      {topTypes.length > 0 && (
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4">Top Detection Types</h3>
          <div className="space-y-3">
            {topTypes.map(([type, count], index) => (
              <div key={index} className="flex items-center">
                <div className="flex-1">
                  <div className="flex justify-between mb-1">
                    <span className="text-sm text-gray-300">{type}</span>
                    <span className="text-sm font-semibold">{count}</span>
                  </div>
                  <div className="bg-gray-700 rounded-full h-2">
                    <div
                      className="bg-blue-500 rounded-full h-2 transition-all"
                      style={{ width: `${(count / totalDetections) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default Statistics;
