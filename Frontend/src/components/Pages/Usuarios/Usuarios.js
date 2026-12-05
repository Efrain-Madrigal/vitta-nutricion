import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../App';
import { authApi } from '../../../authApi';
import { normalizarBusqueda } from '../../../demoData';
import Pacientes from '../Pacientes/Pacientes';
import RecordEditor from '../RecordEditor';
import Loader from '../../Loaders/Loaders';
import './Usuarios.css';

function UserManagement() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'usuario', nutriologoId: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const loadUsers = useCallback(() => authApi.users(window.localStorage.getItem('la-nutria-token')).then(({ users: list }) => setUsers(list)).catch((requestError) => setError(requestError.message)).finally(() => setLoading(false)), []);
  useEffect(() => { loadUsers(); }, [loadUsers]);
  useEffect(() => { setSearch(searchParams.get('q') || ''); }, [searchParams]);

  const nutritionists = useMemo(() => users.filter((account) => account.role === 'administrador' && account.active), [users]);
  const groups = useMemo(() => ({
    nutritionists: users.filter((account) => account.role === 'administrador'),
    patients: users.filter((account) => account.role === 'usuario'),
    superusers: users.filter((account) => account.role === 'superusuario'),
  }), [users]);
  const filteredGroups = useMemo(() => {
    const term = normalizarBusqueda(search);
    return Object.fromEntries(Object.entries(groups).map(([key, accounts]) => [key, accounts.filter((account) => normalizarBusqueda(`${account.name} ${account.email} ${account.nutriologoName || ''}`).includes(term))]));
  }, [groups, search]);
  const nutritionistOversight = useMemo(() => {
    const term = normalizarBusqueda(search);
    const allNutritionists = users.filter((account) => account.role === 'administrador');
    const allPatients = users.filter((account) => account.role === 'usuario');
    const matches = (account) => normalizarBusqueda(`${account.name} ${account.email} ${account.nutriologoName || ''}`).includes(term);
    const groupsByNutritionist = allNutritionists.map((nutritionist) => {
      const patients = allPatients.filter((patient) => patient.nutriologoId === nutritionist.id);
      const matchesNutritionist = matches(nutritionist);
      const matchingPatients = patients.filter(matches);
      if (term && !matchesNutritionist && !matchingPatients.length) return null;
      return { nutritionist, patients: term && !matchesNutritionist ? matchingPatients : patients };
    }).filter(Boolean);
    const nutritionistIds = new Set(allNutritionists.map((nutritionist) => nutritionist.id));
    const unassignedPatients = allPatients.filter((patient) => !nutritionistIds.has(patient.nutriologoId)).filter(matches);
    return { groups: groupsByNutritionist, unassignedPatients };
  }, [users, search]);

  async function submit(event) {
    event.preventDefault(); setError(''); setMessage(''); setSaving(true);
    try {
      await authApi.createUser(window.localStorage.getItem('la-nutria-token'), form);
      setForm({ name: '', email: '', password: '', role: 'usuario', nutriologoId: '' });
      setShowPassword(false);
      setMessage('Cuenta creada correctamente.'); await loadUsers();
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  async function saveUser(values) {
    if (!values.password) { values = { ...values }; delete values.password; }
    await authApi.updateUser(window.localStorage.getItem('la-nutria-token'), editing.id, values);
    setEditing(null); await loadUsers();
  }

  async function deleteUser(account) {
    if (!window.confirm(`¿Eliminar la cuenta de ${account.name}?`)) return;
    setError(''); setMessage('');
    try { await authApi.deleteUser(window.localStorage.getItem('la-nutria-token'), account.id); setMessage('Cuenta eliminada.'); await loadUsers(); }
    catch (requestError) { setError(requestError.message); }
  }

  const roleLabels = { superusuario: 'Superusuario', administrador: 'Nutriólogo', usuario: 'Paciente' };
  const editFields = [
    { name: 'name', label: 'Nombre' },
    { name: 'email', label: 'Correo electrónico', type: 'email' },
    { name: 'password', label: 'Nueva contraseña', type: 'password', required: false, minLength: 10, helpText: 'Déjala vacía para conservarla. Por seguridad, las contraseñas actuales no se pueden consultar; puedes establecer una nueva (mínimo 10 caracteres).' },
    { name: 'role', label: 'Rol', options: [{ value: 'usuario', label: 'Paciente' }, { value: 'administrador', label: 'Nutriólogo' }, { value: 'superusuario', label: 'Superusuario' }] },
    { name: 'nutriologoId', label: 'Nutriólogo responsable (se usa si el rol es paciente)', required: false, options: [{ value: '', label: 'Sin asignar' }, ...nutritionists.map((nutritionist) => ({ value: nutritionist.id, label: `${nutritionist.name} · ${nutritionist.email}` }))] },
    { name: 'active', label: 'Cuenta activa', type: 'checkbox' },
  ];

  function renderGroup(title, subtitle, accounts, kind) {
    return <section className={`users-list users-group users-group-${kind}`} key={kind}>
      <div className="users-group-heading"><div><h2>{title}</h2><p>{subtitle}</p></div><span className="users-count">{accounts.length}</span></div>
      {accounts.length === 0 ? <p className="users-empty">No hay cuentas en esta sección.</p> : <ul>{accounts.map((account) => <li key={account.id}>
        <span className="users-avatar">{account.name.slice(0, 1).toUpperCase()}</span>
        <span className="users-person"><strong>{account.name}{account.id === user?.id ? ' (tú)' : ''}</strong><small>{account.email}</small>
          {kind === 'patients' && <small className="patient-nutritionist">Nutriólogo: {account.nutriologoName || 'Sin asignar'}{account.nutriologoEmail ? ` · ${account.nutriologoEmail}` : ''}</small>}
        </span>
        <span className={`users-role role-${account.role}`}>{roleLabels[account.role]}{!account.active ? ' · Inactiva' : ''}</span>
        <span className="user-row-actions"><button type="button" onClick={() => setEditing({ ...account, nutriologoId: account.nutriologoId || '' })}>Editar</button>{account.id !== user?.id && <button className="user-delete-action" type="button" onClick={() => deleteUser(account)}>Eliminar</button>}</span>
      </li>)}</ul>}
    </section>;
  }

  function renderNutritionistOversight() {
    const { groups: nutritionistGroups, unassignedPatients } = nutritionistOversight;
    return <>
      <section className="users-list users-group users-oversight">
        <div className="users-group-heading"><div><h2>Nutriólogos y sus pacientes</h2><p>Supervisa quién atiende a cada paciente y administra ambas cuentas.</p></div><span className="users-count">{nutritionistGroups.length} nutriólogos</span></div>
        {nutritionistGroups.length === 0 ? <p className="users-empty">No hay nutriólogos que coincidan con la búsqueda.</p> : <div className="nutritionist-oversight-list">{nutritionistGroups.map(({ nutritionist, patients: assignedPatients }) => <article className="nutritionist-oversight-card" key={nutritionist.id}>
          <header className="nutritionist-oversight-header">
            <span className="users-avatar">{nutritionist.name.slice(0, 1).toUpperCase()}</span>
            <span className="users-person"><strong>{nutritionist.name}</strong><small>{nutritionist.email}</small></span>
            <span className={`users-role role-${nutritionist.role}`}>Nutriólogo{nutritionist.active ? '' : ' · Inactivo'}</span>
            <span className="nutritionist-patient-count">{assignedPatients.length} {assignedPatients.length === 1 ? 'paciente' : 'pacientes'}</span>
            <span className="user-row-actions"><button type="button" onClick={() => setEditing({ ...nutritionist, nutriologoId: nutritionist.nutriologoId || '' })}>Editar</button>{nutritionist.id !== user?.id && <button className="user-delete-action" type="button" onClick={() => deleteUser(nutritionist)}>Eliminar</button>}</span>
          </header>
          <div className="nutritionist-patients">
            <h3>Pacientes asignados</h3>
            {assignedPatients.length === 0 ? <p className="nutritionist-no-patients">Este nutriólogo todavía no tiene pacientes asignados.</p> : <ul>{assignedPatients.map((patient) => <li key={patient.id}>
              <span className="assigned-patient-avatar">{patient.name.slice(0, 1).toUpperCase()}</span>
              <span className="users-person"><strong>{patient.name}</strong><small>{patient.email}</small></span>
              <span className={`users-role role-${patient.role}`}>Paciente{patient.active ? '' : ' · Inactivo'}</span>
              <span className="user-row-actions"><button type="button" onClick={() => setEditing({ ...patient, nutriologoId: patient.nutriologoId || '' })}>Editar</button><button className="user-delete-action" type="button" onClick={() => deleteUser(patient)}>Eliminar</button></span>
            </li>)}</ul>}
          </div>
        </article>)}</div>}
      </section>
      {unassignedPatients.length > 0 && renderGroup('Pacientes sin nutriólogo asignado', 'Revisa estos pacientes y asígnalos a un nutriólogo activo.', unassignedPatients, 'patients')}
    </>;
  }

  return <section className="users-page">
    <header><div><p className="users-kicker">CONTROL DE ACCESO</p><h1>Usuarios</h1><p>Organiza nutriólogos y pacientes y asigna cada paciente a su responsable.</p></div><span className="users-count">{users.length} cuentas</span></header>
    {error && <p className="users-error" role="alert">{error}</p>}{message && <p className="users-success" role="status">{message}</p>}
    <div className="users-grid">
      <form className="users-form" onSubmit={submit}><h2>Crear cuenta</h2>
        <label>Nombre<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength="100" /></label>
        <label>Correo electrónico<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
        <label>Contraseña temporal<div className="users-password-wrap"><input type={showPassword ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength="10" autoComplete="new-password" /><button type="button" className="users-password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword}>{showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}</button></div><small>Mínimo 10 caracteres.</small></label>
        <label>Tipo de cuenta<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value, nutriologoId: '' })}><option value="usuario">Paciente</option><option value="administrador">Nutriólogo</option><option value="superusuario">Superusuario</option></select></label>
        {form.role === 'usuario' && <label>Nutriólogo responsable<select value={form.nutriologoId} onChange={(e) => setForm({ ...form, nutriologoId: e.target.value })} required><option value="">Selecciona un nutriólogo</option>{nutritionists.map((nutritionist) => <option value={nutritionist.id} key={nutritionist.id}>{nutritionist.name} · {nutritionist.email}</option>)}</select>{nutritionists.length === 0 && <small>Primero crea una cuenta de nutriólogo.</small>}</label>}
        <button type="submit" disabled={saving || (form.role === 'usuario' && !nutritionists.length)}>{saving ? 'Guardando…' : 'Crear cuenta'}</button>
      </form>
      <div className="users-groups">
        <label className="users-filter"><span>Buscar cuentas</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nombre, correo o nutriólogo" /></label>
        {loading ? <Loader message="Cargando cuentas…" compact /> : <>
          {renderNutritionistOversight()}
          {renderGroup('Superusuarios', 'Cuentas con acceso completo al sistema', filteredGroups.superusers, 'superusers')}
        </>}
      </div>
    </div>
    {editing && <RecordEditor title="Editar cuenta" fields={editFields} initialValues={editing} onCancel={() => setEditing(null)} onSave={saveUser} />}
  </section>;
}

function Usuarios() {
  const { user } = useAuth();
  return user?.role === 'administrador' ? <Pacientes /> : <UserManagement />;
}

export default Usuarios;
