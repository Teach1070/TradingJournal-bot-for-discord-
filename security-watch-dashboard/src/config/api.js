// Configuration API pour SecurityWatch Dashboard
// L'URL est stockée dans le localStorage pour persistance

export const getApiUrl = () => {
  const url = localStorage.getItem('apiUrl');
  return url || null;
};

export const setApiUrl = (url) => {
  localStorage.setItem('apiUrl', url);
};

export const clearApiUrl = () => {
  localStorage.removeItem('apiUrl');
};

export const isApiConfigured = () => {
  return !!getApiUrl();
};

// Helper pour faire des requêtes API
export const apiRequest = async (endpoint, options = {}) => {
  const baseUrl = getApiUrl();
  
  if (!baseUrl) {
    throw new Error('API URL non configurée');
  }

  const url = `${baseUrl}${endpoint}`;
  
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
    },
  };

  // Ajouter le token JWT si présent
  const token = localStorage.getItem('token');
  if (token) {
    defaultOptions.headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, { ...defaultOptions, ...options });
  
  if (response.status === 401) {
    // Token expiré, déconnecter
    localStorage.removeItem('token');
    window.location.href = '/login';
    return;
  }

  return response;
};
