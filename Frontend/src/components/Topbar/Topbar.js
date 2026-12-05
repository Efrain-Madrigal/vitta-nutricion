import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FaBars, FaCog, FaMoon, FaSearch, FaSun, FaTimes, FaUser, FaUserCircle } from 'react-icons/fa';
import { normalizarBusqueda } from '../../demoData';
import { authApi } from '../../authApi';
import './Topbar.css';

function Topbar({ onMenuClick, menuOpen, darkMode, onToggleTheme, user, onLogout }) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchRecords, setSearchRecords] = useState([]);
  const searchRef = useRef(null);
  const navigate = useNavigate();

  const termino = normalizarBusqueda(searchQuery);
  const searchResults = termino
    ? searchRecords.filter((registro) => normalizarBusqueda(registro.busqueda).includes(termino)).slice(0, 7)
    : [];

  function selectSearchResult(registro) {
    navigate(`${registro.ruta}?q=${encodeURIComponent(searchQuery.trim())}`);
    setSearchOpen(false);
    setSearchQuery('');
  }

  function submitSearch(event) {
    event.preventDefault();
    if (searchResults.length > 0) selectSearchResult(searchResults[0]);
  }

  useEffect(() => {
    if (!accountMenuOpen) return undefined;

    function closeOnOutsideClick(event) {
      if (!accountMenuRef.current?.contains(event.target)) {
        setAccountMenuOpen(false);
      }
    }

    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
        accountMenuRef.current?.querySelector('.account-toggle')?.focus();
      }
    }

    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [accountMenuOpen]);

  useEffect(() => {
    if (!searchOpen) return undefined;

    const token = window.localStorage.getItem('la-nutria-token');
    const loads = [authApi.appointments(token)];
    if (user?.role === 'administrador') loads.push(authApi.patients(token));
    if (user?.role === 'superusuario') loads.push(authApi.users(token));
    Promise.all(loads).then(([appointmentResult, accountResult]) => {
      const appointmentRecords = appointmentResult.appointments.map((cita) => ({
        tipo: 'Cita',
        nombre: user?.role === 'usuario' ? `${cita.fecha} ${cita.hora}` : cita.userName,
        detalle: `${cita.status} · ${cita.fecha} ${cita.hora}`,
        busqueda: `${cita.userName} ${cita.userEmail} ${cita.fecha} ${cita.hora} ${cita.status} ${cita.motivo}`,
        ruta: '/Citas',
      }));
      const accounts = accountResult?.patients || accountResult?.users || [];
      const accountRecords = accounts.map((account) => ({ tipo: account.role === 'administrador' ? 'Nutriólogo' : account.role === 'superusuario' ? 'Superusuario' : 'Paciente', nombre: account.name, detalle: account.email, busqueda: `${account.name} ${account.email}`, ruta: '/Usuarios' }));
      setSearchRecords([...appointmentRecords, ...accountRecords]);
    }).catch(() => setSearchRecords([]));

    function closeSearchOnOutsideClick(event) {
      if (!searchRef.current?.contains(event.target)) setSearchOpen(false);
    }

    function closeSearchOnEscape(event) {
      if (event.key === 'Escape') {
        setSearchOpen(false);
        searchRef.current?.querySelector('input')?.focus();
      }
    }

    document.addEventListener('mousedown', closeSearchOnOutsideClick);
    document.addEventListener('keydown', closeSearchOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeSearchOnOutsideClick);
      document.removeEventListener('keydown', closeSearchOnEscape);
    };
  }, [searchOpen, user?.role]);

  return (
    <div className="topbar">
      <button
        className="menu-toggle"
        type="button"
        aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
        aria-expanded={menuOpen}
        onClick={onMenuClick}
      >
        {menuOpen ? <FaTimes /> : <FaBars />}
      </button>
      <div className="global-search-wrap" ref={searchRef}>
        <form className="global-search" role="search" onSubmit={submitSearch}>
          <FaSearch className="global-search-icon" aria-hidden="true" />
          <input
            type="search"
            role="combobox"
            value={searchQuery}
            placeholder={user?.role === 'usuario' ? 'Buscar mis citas' : 'Buscar citas o clientes'}
            aria-label={user?.role === 'usuario' ? 'Buscar mis citas' : 'Buscar citas o clientes'}
            aria-controls="global-search-results"
            aria-autocomplete="list"
            aria-expanded={searchOpen}
            onFocus={() => setSearchOpen(true)}
            onChange={(event) => { setSearchQuery(event.target.value); setSearchOpen(true); }}
          />
          {searchQuery && (
            <button className="search-clear" type="button" aria-label="Limpiar búsqueda" onClick={() => { setSearchQuery(''); setSearchOpen(true); }}>
              <FaTimes aria-hidden="true" />
            </button>
          )}
        </form>
        {searchOpen && (
          <div className="global-search-results" id="global-search-results" role="listbox" aria-label="Resultados de búsqueda">
            {!termino && <p className="search-message">Escribe para buscar citas{user?.role !== 'usuario' ? ' y clientes' : ''}.</p>}
            {termino && searchResults.length === 0 && <p className="search-message" role="status">No se encontraron resultados.</p>}
            {searchResults.map((registro) => (
              <button
                className="global-search-result"
                type="button"
                role="option"
                aria-selected="false"
                key={`${registro.ruta}-${registro.nombre}`}
                onClick={() => selectSearchResult(registro)}
              >
                <span className="search-result-type">{registro.tipo}</span>
                <span className="search-result-copy"><strong>{registro.nombre}</strong><small>{registro.detalle}</small></span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="topbar-icons">
        <button
          className="theme-toggle"
          type="button"
          aria-label={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          aria-pressed={darkMode}
          onClick={onToggleTheme}
          title={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        >
          {darkMode ? <FaSun /> : <FaMoon />}
          <span>{darkMode ? 'Modo claro' : 'Modo oscuro'}</span>
        </button>
        <div className="account-menu-wrap" ref={accountMenuRef}>
          <button
            className="account-toggle"
            type="button"
            aria-label="Abrir opciones de cuenta"
            aria-haspopup="menu"
            aria-expanded={accountMenuOpen}
            onClick={() => setAccountMenuOpen((open) => !open)}
          >
            <FaUserCircle className="profile-icon" />
          </button>
          {accountMenuOpen && (
            <div className="account-menu" role="menu" aria-label="Opciones de cuenta">
              <p className="account-menu-heading">{user?.name || 'Cuenta'}<small>{user?.role}</small></p>
              <Link className="account-menu-item" to="/Perfil" role="menuitem" onClick={() => setAccountMenuOpen(false)}>
                <FaUser aria-hidden="true" />
                <span>Mi perfil</span>
              </Link>
              {user?.role !== 'usuario' && <Link className="account-menu-item" to="/Configuracion" role="menuitem" onClick={() => setAccountMenuOpen(false)}><FaCog aria-hidden="true" /><span>Configuración</span></Link>}
              <button className="account-menu-item account-logout" type="button" role="menuitem" onClick={() => { setAccountMenuOpen(false); onLogout(); navigate('/login'); }}><FaUser aria-hidden="true" /><span>Cerrar sesión</span></button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Topbar;
