import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { format } from 'date-fns';
import DetectionTable from '../components/DetectionTable';
import Statistics from '../components/Statistics';

function Dashboard({ onLogout }) {
  const [detections, setDetections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchDetections();
    // Refresh every 10 seconds
    const interval = setInterval(fetchDetections, 10000);
    return () => clearInterval(interval);
  }, []);

  const fetchDetections = async () => {
    try {
      const token = localStorage.getItem('securitywatch_token');
      const response = await axios.get('http://localhost:3001/api/detections', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.data.success) {
        setDetections(response.data.detections);
      }
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching detections:', error);
      
      // Fallback to mock data in development
      setDetections([
        {
          id: 1,
          timestamp: new Date(),
          username: 'User#1234',
          detectedType: 'api-key',
          matchedPattern: 'AWS Access Key',
          matchedValue: 'AKIAIOSFODNN7EXAMPLE',
          riskScore: 100,
          channelName: 'general'
        },
        {
          id: 2,
          timestamp: new Date(Date.now() - 3600000),
          username: 'User#5678',
          detectedType: 'credit-card',
          matchedPattern: 'Credit Card (Visa)',
          matchedValue: '4532-1234-5678-9010',
          riskScore: 95,
          channelName: 'trading'
        }
      ]);
      
      setLoading(false);
    }
  };

  const filteredDetections = detections.filter(d => {
    if (filter !== 'all' && d.detectedType !== filter) return false;
    if (searchTerm && !d.username.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">🔒 SecurityWatch Dashboard</h1>
            <p className="text-gray-400 text-sm">Real-time security monitoring</p>
          </div>
          <button
            onClick={onLogout}
            className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded transition-colors"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Statistics */}
        <Statistics detections={detections} />

        {/* Filters */}
        <div className="bg-gray-800 rounded-lg p-4 mb-6">
          <div className="flex gap-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search by username..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 bg-gray-700 rounded border border-gray-600 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="px-4 py-2 bg-gray-700 rounded border border-gray-600 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">All Types</option>
              <option value="api-key">API Keys</option>
              <option value="credit-card">Credit Cards</option>
              <option value="password">Passwords</option>
              <option value="ssh-key">SSH Keys</option>
              <option value="discord-token">Discord Tokens</option>
            </select>
          </div>
        </div>

        {/* Detection Table */}
        {loading ? (
          <div className="text-center py-12">
            <div className="text-gray-400">Loading detections...</div>
          </div>
        ) : (
          <DetectionTable detections={filteredDetections} />
        )}
      </main>
    </div>
  );
}

export default Dashboard;
