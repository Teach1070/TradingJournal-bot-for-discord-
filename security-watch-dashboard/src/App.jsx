import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Setup from './pages/Setup';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import { isApiConfigured } from './config/api';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [apiConfigured, setApiConfigured] = useState(null);

  useEffect(() => {
    // Vérifier si l'API est configurée au chargement
    setApiConfigured(isApiConfigured());
  }, []);

  // Afficher un loader pendant la vérification
  if (apiConfigured === null) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-400">Chargement...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      <Routes>
        {/* Page de configuration (premier démarrage) */}
        <Route 
          path="/setup" 
          element={
            apiConfigured ? 
              <Navigate to="/login" /> : 
              <Setup />
          } 
        />
        
        {/* Page de login */}
        <Route 
          path="/login" 
          element={
            !apiConfigured ? 
              <Navigate to="/setup" /> :
              isAuthenticated ? 
                <Navigate to="/dashboard" /> : 
                <Login onLogin={() => setIsAuthenticated(true)} />
          } 
        />
        
        {/* Dashboard */}
        <Route 
          path="/dashboard" 
          element={
            !apiConfigured ? 
              <Navigate to="/setup" /> :
              isAuthenticated ? 
                <Dashboard onLogout={() => setIsAuthenticated(false)} /> : 
                <Navigate to="/login" />
          } 
        />
        
        {/* Redirection par défaut */}
        <Route 
          path="*" 
          element={
            <Navigate to={apiConfigured ? "/login" : "/setup"} />
          } 
        />
      </Routes>
    </div>
  );
}

export default App;
