import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getApiUrl, clearApiUrl } from '../config/api';

function Login({ onLogin }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    const apiUrl = getApiUrl();
    
    if (!apiUrl) {
      setError('URL de l\'API non configurée');
      setLoading(false);
      return;
    }
    
    try {
      const response = await fetch(`${apiUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password })
      });

      const data = await response.json();

      if (data.success) {
        // Store JWT token
        localStorage.setItem('token', data.token);
        onLogin();
      } else {
        setError(data.error || 'Mot de passe incorrect');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError('Impossible de se connecter à l\'API. Vérifiez l\'URL.');
    } finally {
      setLoading(false);
    }
  };

  const handleChangeApiUrl = () => {
    clearApiUrl();
    navigate('/setup');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900 px-4">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto h-16 w-16 bg-blue-600 rounded-full flex items-center justify-center mb-4">
            <svg className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-3xl font-bold text-white">
            SecurityWatch
          </h2>
          <p className="mt-2 text-gray-400">
            Dashboard Administration
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-3 rounded">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-300 mb-2">
              Mot de passe
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Entrez le mot de passe admin"
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 rounded-lg text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>

        <div className="mt-6">
          <button
            onClick={handleChangeApiUrl}
            className="w-full py-2 px-4 text-gray-400 hover:text-gray-300 text-sm transition-colors"
          >
            🔄 Changer l'URL de l'API
          </button>
        </div>

        <div className="mt-8 text-center">
          <p className="text-xs text-gray-500">
            API connectée: <span className="text-gray-400">{getApiUrl()}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;
