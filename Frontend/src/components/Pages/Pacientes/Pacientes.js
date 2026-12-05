import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaEye, FaEyeSlash, FaSearch, FaTimes } from 'react-icons/fa';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../App';
import { authApi } from '../../../authApi';
import { normalizarBusqueda } from '../../../demoData';
import Loader from '../../Loaders/Loaders';
import '../Pages.css';
import './Pacientes.css';

function Pacientes() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [patients, setPatients] = useState([]);
  const [nutritionists, setNutritionists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', nutriologoId: '' });
  const token = window.localStorage.getItem('la-nutria-token');

  const loadPatients = useCallback(async () => {
    setError('');
    try {
      const token = window.localStorage.getItem('la-nutria-token');
      const result = await authApi.patients(token); setPatients(result.patients);
      if (user?.role === 'superusuario') setNutritionists((await authApi.users(token)).users.filter((account) => account.role === 'administrador' && account.active));
    }
    catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [user?.role]);

  useEffect(() => { setSearch(searchParams.get('q') || ''); }, [searchParams]);
  useEffect(() => { loadPatients(); }, [loadPatients]);

  const filtered = useMemo(() => {
    const term = normalizarBusqueda(search);
    return patients.filter((patient) => normalizarBusqueda(`${patient.name} ${patient.email}`).includes(term));
  }, [patients, search]);

  async function addPatient(event) {
    event.preventDefault(); setSaving(true); setError(''); setSuccess('');
    try {
      await authApi.createPatient(token, form);
      setForm({ name: '', email: '', password: '', nutriologoId: '' });
      setShowPassword(false);
      setSuccess('Paciente agregado. Comparte con él su correo y contraseña temporal de forma segura.');
      await loadPatients();
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  async function deletePatient(patient) {
    if (!window.confirm(`¿Eliminar la cuenta de ${patient.name}?`)) return;
    setError(''); setSuccess('');
    try { await authApi.deletePatient(token, patient.id); setSuccess('Paciente eliminado.'); await loadPatients(); }
    catch (requestError) { setError(requestError.message); }
  }

  return <section className="page-container patients-page">
    <header className="page-heading"><div><p className="page-eyebrow">ATENCIÓN NUTRICIONAL</p><h1>Pacientes</h1><p>Agrega cuentas de pacientes o elimina las que ya no necesites.</p></div><span className="page-count">{patients.length} pacientes</span></header>
    {error && <p className="data-error" role="alert">{error}</p>}{success && <p className="appointment-success" role="status">{success}</p>}

    <form className="data-card patient-form" onSubmit={addPatient}>
      <div className="appointment-section-heading"><div><h2>Agregar paciente</h2><p>Se creará una cuenta con acceso de usuario. La contraseña debe tener al menos 10 caracteres.</p></div></div>
      <div className="patient-form-grid">
        <label className="form-field"><span>Nombre completo</span><input value={form.name} maxLength="100" onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
        <label className="form-field"><span>Correo electrónico</span><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
        <label className="form-field"><span>Contraseña temporal</span><div className="patient-password-wrap"><input type={showPassword ? 'text' : 'password'} minLength="10" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /><button type="button" className="patient-password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword}>{showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}</button></div></label>
        {user?.role === 'superusuario' && <label className="form-field"><span>Nutriólogo responsable</span><select value={form.nutriologoId} onChange={(event) => setForm({ ...form, nutriologoId: event.target.value })} required><option value="">Selecciona un nutriólogo</option>{nutritionists.map((nutritionist) => <option key={nutritionist.id} value={nutritionist.id}>{nutritionist.name} · {nutritionist.email}</option>)}</select></label>}
      </div>
      <div className="appointment-form-actions"><button className="primary-button" type="submit" disabled={saving || (user?.role === 'superusuario' && !nutritionists.length)}>{saving ? 'Guardando…' : 'Agregar paciente'}</button></div>
    </form>

    <div className="patient-table-section">
      <div className="page-toolbar patients-toolbar"><div className="patients-searchbar"><FaSearch aria-hidden="true" /><label className="sr-only" htmlFor="patient-search">Buscar pacientes por nombre o correo</label><input id="patient-search" type="search" autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar paciente por nombre o correo" aria-controls="patients-results" aria-describedby="patient-result-count" />{search && <button type="button" onClick={() => setSearch('')} aria-label="Limpiar búsqueda"><FaTimes aria-hidden="true" /></button>}</div><span id="patient-result-count" className="patients-filter-count" aria-live="polite">Mostrando {filtered.length} de {patients.length} pacientes</span></div>
      {loading ? <Loader message="Cargando pacientes…" compact /> : <div className="data-card table-scroll"><table className="data-table">
        <thead><tr><th>Paciente</th><th>Correo electrónico</th><th>Nutriólogo</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody id="patients-results">{filtered.map((patient) => <tr key={patient.id}><td className="cell-primary">{patient.name}</td><td>{patient.email}</td><td>{patient.nutriologoName || user?.name || 'Tú'}</td><td><span className="status-pill status-ok">Activo</span></td><td className="row-actions patient-actions"><button type="button" onClick={() => navigate(`/Seguimiento?patient=${encodeURIComponent(patient.id)}`)}>Seguimiento</button><button type="button" onClick={() => navigate(`/PlanAlimenticio?patient=${encodeURIComponent(patient.id)}`)}>Plan alimenticio</button><button type="button" onClick={() => navigate(`/Citas?patient=${encodeURIComponent(patient.id)}`)}>Agendar cita</button><button className="danger-action" type="button" onClick={() => deletePatient(patient)}>Eliminar</button></td></tr>)}
          {!filtered.length && <tr><td className="empty-state" colSpan="5">{patients.length ? 'No se encontraron pacientes con esa búsqueda.' : 'Aún no tienes pacientes asignados. Agrégalos con el formulario de arriba; aparecerán aquí al guardarse.'}</td></tr>}
        </tbody>
      </table></div>}
    </div>
  </section>;
}

export default Pacientes;
