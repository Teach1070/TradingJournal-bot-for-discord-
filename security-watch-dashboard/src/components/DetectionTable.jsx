import React from 'react';
import { format } from 'date-fns';

function DetectionTable({ detections }) {
  const getRiskColor = (score) => {
    if (score >= 90) return 'text-red-400';
    if (score >= 70) return 'text-orange-400';
    if (score >= 50) return 'text-yellow-400';
    return 'text-green-400';
  };

  const getTypeColor = (type) => {
    const colors = {
      'api-key': 'bg-red-900 text-red-200',
      'credit-card': 'bg-purple-900 text-purple-200',
      'password': 'bg-red-900 text-red-200',
      'ssh-key': 'bg-orange-900 text-orange-200',
      'discord-token': 'bg-pink-900 text-pink-200',
    };
    return colors[type] || 'bg-gray-700 text-gray-200';
  };

  if (detections.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg p-8 text-center">
        <div className="text-gray-400 text-lg">No detections found</div>
        <p className="text-gray-500 text-sm mt-2">Monitoring is active...</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-800 rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-700">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-semibold">Timestamp</th>
              <th className="px-4 py-3 text-left text-sm font-semibold">User</th>
              <th className="px-4 py-3 text-left text-sm font-semibold">Channel</th>
              <th className="px-4 py-3 text-left text-sm font-semibold">Type</th>
              <th className="px-4 py-3 text-left text-sm font-semibold">Pattern</th>
              <th className="px-4 py-3 text-left text-sm font-semibold">Detected Value</th>
              <th className="px-4 py-3 text-left text-sm font-semibold">Risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-700">
            {detections.map((detection) => (
              <tr key={detection.id} className="hover:bg-gray-750">
                <td className="px-4 py-3 text-sm text-gray-300">
                  {format(new Date(detection.timestamp), 'MMM dd, HH:mm:ss')}
                </td>
                <td className="px-4 py-3 text-sm font-mono">{detection.username}</td>
                <td className="px-4 py-3 text-sm text-gray-400">#{detection.channelName}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded text-xs font-semibold ${getTypeColor(detection.detectedType)}`}>
                    {detection.detectedType}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-gray-300">{detection.matchedPattern}</td>
                <td className="px-4 py-3 text-sm font-mono text-red-400 break-all max-w-xs">
                  {detection.matchedValue}
                </td>
                <td className="px-4 py-3">
                  <span className={`font-bold ${getRiskColor(detection.riskScore)}`}>
                    {detection.riskScore}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default DetectionTable;
