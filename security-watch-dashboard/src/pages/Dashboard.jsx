import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, getApiUrl } from '../config/api';
import DetectionTable from '../components/DetectionTable';
import Statistics from '../components/Statistics';

function Dashboard({ onLogout }) {
  const [detections, setDetections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchDetections();
    // Rafraîchir toutes les 10 secondes
    const interval = setInterval(fetchDetections, 10000);
    return () => clearInterval(interval);
  }, []);

  const fetchDetections = async () => {
    try {
      setError(null);
      const response = await apiRequest('/api/detections');
      
      if (!response) return; // Redirection déjà gérée par apiRequest
      
      const data = await response.json();
      
      if (data.success) {
        setDetections(data.detections);
      }
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching detections:', error);
      setError('Erreur de connexion à l\'API');
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    onLogout();
  };

  const filteredDetections = detections.filter(d => {
    if (filter !== 'all' && d.detectedType !== filter) return false;
    if (searchTerm && !d.username?.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">🔒 SecurityWatch Dashboard</h1>
            <p className="text-gray-400 text-sm">
              Surveillance en temps réel • API: {getApiUrl()}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded transition-colors"
          >
            Déconnexion
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {error && (
          <div className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-3 rounded mb-6">
            {error}
          </div>
        )}

        {/* Statistics */}
        <Statistics detections={detections} />

        {/* Filters */}
        <div className="bg-gray-800 rounded-lg p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Rechercher par utilisateur..."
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
              <option value="all">Tous les types</option>
              <option value="api-key">Clés API</option>
              <option value="credit-card">Cartes de crédit</option>
              <option value="cvv">CVV</option>
              <option value="password">Mots de passe</option>
              <option value="ssh-key">Clés SSH</option>
              <option value="discord-token">Tokens Discord</option>
            </select>
          </div>
        </div>

        {/* Detection Table */}
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
            <p className="mt-4 text-gray-400">Chargement des détections...</p>
          </div>
        ) : (
          <DetectionTable detections={filteredDetections} />
        )}
      </main>
    </div>
  );
}

export default Dashboard;
