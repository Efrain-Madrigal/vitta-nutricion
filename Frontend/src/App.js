import React, { createContext, useContext, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout/Layout';
import Dashboard from './components/Pages/Dashboard/Dashboard';
import Configuracion from './components/Pages/Configuracion/Configuracion';
import Perfil from './components/Pages/Perfil/Perfil';
import Reportes from './components/Pages/Reportes/Reportes';
import Citas from './components/Pages/Citas/Citas';
import Login from './components/Pages/Login/Login';
import { authApi } from './authApi';
import Usuarios from './components/Pages/Usuarios/Usuarios';
import Loader from './components/Loaders/Loaders';
import Seguimiento from './components/Pages/Seguimiento/Seguimiento';
import PlanAlimenticio from './components/Pages/PlanAlimenticio/PlanAlimenticio';
import './App.css';
import './glass.css';

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

const roleRank = { usuario: 1, administrador: 2, superusuario: 3 };

function ProtectedRoute({ minimumRole = 'usuario', children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader message="Cargando sesión…" fullScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (roleRank[user.role] < roleRank[minimumRole]) return <Navigate to="/" replace />;
  return children;
}

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = window.localStorage.getItem('la-nutria-token');
    if (!token) { setLoading(false); return; }
    authApi.me(token).then(({ user: account }) => setUser(account)).catch(() => window.localStorage.removeItem('la-nutria-token')).finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const result = await authApi.login(email, password);
    window.localStorage.setItem('la-nutria-token', result.token);
    setUser(result.user);
  }

  function logout() {
    setUser(null);
    window.localStorage.removeItem('la-nutria-token');
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={loading ? <Loader message="Cargando sesión…" fullScreen /> : user ? <Navigate to="/" replace /> : <Login />} />
          <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/Citas" element={<Citas />} />
            <Route path="/Seguimiento" element={<Seguimiento />} />
            <Route path="/PlanAlimenticio" element={<PlanAlimenticio />} />
            <Route path="/Perfil" element={<Perfil />} />
            <Route path="/Reportes" element={<ProtectedRoute minimumRole="administrador"><Reportes /></ProtectedRoute>} />
            <Route path="/Configuracion" element={<ProtectedRoute minimumRole="administrador"><Configuracion /></ProtectedRoute>} />
            <Route path="/Usuarios" element={<ProtectedRoute minimumRole="administrador"><Usuarios /></ProtectedRoute>} />
          </Route>
          <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
        </Routes>
      </BrowserRouter>
    </AuthContext.Provider>
  );
}

export default App;
