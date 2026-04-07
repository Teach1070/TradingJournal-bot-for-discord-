import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

function Setup() {
  const [apiUrl, setApiUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // URL par défaut suggérée
  const defaultUrl = 'https://securitywatch-api.onrender.com';

  useEffect(() => {
    // Vérifier si l'URL est déjà configurée
    const savedUrl = localStorage.getItem('apiUrl');
    if (savedUrl) {
      navigate('/login');
    }
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    let url = apiUrl.trim();
    
    // Ajouter https:// si non présent
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url;
    }

    // Supprimer le slash final
    url = url.replace(/\/$/, '');

    try {
      // Tester la connexion à l'API
      const response = await fetch(`${url}/api/health`);
      
      if (response.ok) {
        const data = await response.json();
        if (data.status === 'running') {
          // Sauvegarder l'URL
          localStorage.setItem('apiUrl', url);
          console.log('✅ API URL configurée:', url);
          navigate('/login');
        } else {
          setError('L\'API ne répond pas correctement');
        }
      } else {
        setError(`Erreur ${response.status}: L'API n'est pas accessible`);
      }
    } catch (err) {
      setError('Impossible de se connecter à l\'API. Vérifiez l\'URL.');
      console.error('Erreur connexion API:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDefaultUrl = () => {
    setApiUrl(defaultUrl);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900 px-4">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto h-16 w-16 bg-blue-600 rounded-full flex items-center justify-center mb-4">
            <svg className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <h2 className="text-3xl font-bold text-white">
            Configuration
          </h2>
          <p className="mt-2 text-gray-400">
            Configurez l'URL de votre API SecurityWatch
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-3 rounded">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="apiUrl" className="block text-sm font-medium text-gray-300 mb-2">
              URL de l'API
            </label>
            <input
              id="apiUrl"
              name="apiUrl"
              type="text"
              required
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="securitywatch-api.onrender.com"
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="mt-2 text-sm text-gray-500">
              Exemple: securitywatch-api.onrender.com
            </p>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleDefaultUrl}
              className="flex-1 py-3 px-4 border border-gray-600 rounded-lg text-gray-300 hover:bg-gray-800 transition-colors text-sm"
            >
              Utiliser l'URL par défaut
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 px-4 bg-blue-600 hover:bg-blue-700 rounded-lg text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Connexion...' : 'Continuer'}
            </button>
          </div>
        </form>

        <div className="mt-6 bg-gray-800 rounded-lg p-4">
          <h3 className="text-sm font-medium text-gray-300 mb-2">
            📝 Instructions
          </h3>
          <ul className="text-sm text-gray-400 space-y-1 list-disc list-inside">
            <li>Déployez d'abord l'API sur Render</li>
            <li>Copiez l'URL de l'API (ex: xxx.onrender.com)</li>
            <li>Collez-la ci-dessus</li>
            <li>Cette configuration est sauvegardée localement</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default Setup;
