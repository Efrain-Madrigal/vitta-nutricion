import React from 'react';
import { NavLink } from 'react-router-dom';
import { FaTachometerAlt, FaCalendarAlt, FaUsers, FaChartBar, FaCog, FaChartLine, FaTimes, FaUtensils } from 'react-icons/fa';
import vittaMark from '../../Assets/Image/vitta-mark.png';
import './Sidebar.css';

function Sidebar({ isOpen, onClose, user }) {
  return (
    <aside className={`sidebar${isOpen ? ' sidebar-open' : ' sidebar-closed'}`} aria-label="Menú principal">
      <div className="sidebar-brand">
        <img className="sidebar-logo" src={vittaMark} alt="" />
        <div className="sidebar-brand-copy"><h2 className="sidebar-title">Vitta</h2><span className="sidebar-tagline">Nutrición inteligente</span></div>
        <button className="sidebar-mobile-close" type="button" aria-label="Cerrar menú" onClick={onClose}><FaTimes /></button>
      </div>
      <ul className="sidebar-menu">
        <li>
          <NavLink to="/" title="Dashboard" className={({ isActive }) => isActive ? "active-link" : ""}>
            <FaTachometerAlt className="icon" /> Dashboard
          </NavLink>
        </li>
        {user?.role !== 'usuario' && <li><NavLink to="/Usuarios" title={user?.role === 'administrador' ? 'Pacientes' : 'Usuarios'} className={({ isActive }) => isActive ? "active-link" : ""}><FaUsers className="icon" /> {user?.role === 'administrador' ? 'Pacientes' : 'Usuarios'}</NavLink></li>}
        <li>
          <NavLink to="/Citas" title={user?.role === 'usuario' ? 'Mis citas' : 'Agenda de citas'} className={({ isActive }) => isActive ? "active-link" : ""}>
            <FaCalendarAlt className="icon" /> {user?.role === 'usuario' ? 'Mis citas' : 'Citas'}
          </NavLink>
        </li>
        <li>
          <NavLink to="/Seguimiento" title="Seguimiento nutricional" className={({ isActive }) => isActive ? "active-link" : ""}>
            <FaChartLine className="icon" /> Seguimiento
          </NavLink>
        </li>
        <li>
          <NavLink to="/PlanAlimenticio" title={user?.role === 'usuario' ? 'Mi plan alimenticio' : 'Planes alimenticios'} className={({ isActive }) => isActive ? "active-link" : ""}>
            <FaUtensils className="icon" /> {user?.role === 'usuario' ? 'Mi plan' : 'Planes alimenticios'}
          </NavLink>
        </li>
        {user?.role !== 'usuario' && <li>
          <NavLink to="/Reportes" title="Reportes" className={({ isActive }) => isActive ? "active-link" : ""}>
            <FaChartBar className="icon" /> Reportes
          </NavLink>
        </li>}
        {user?.role !== 'usuario' && <li>
          <NavLink to="/Configuracion" title="Configuración" className={({ isActive}) => isActive ? "active-link" : ""}>
            <FaCog className="icon" /> Configuración
          </NavLink>
        </li>}
      </ul>
    </aside>
  );
}

export default Sidebar;
