import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../App';
import { authApi } from '../../../authApi';
import { normalizarBusqueda } from '../../../demoData';
import Loader from '../../Loaders/Loaders';
import '../Pages.css';
import './PlanAlimenticio.css';

const blankPlan = () => ({ title: '', instructions: '', meals: [{ name: 'Desayuno', time: '', foods: '', portion: '' }] });
const todayLocal = () => { const date = new Date(); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 10); };
const formatDate = (date) => { const [year, month, day] = date.split('-').map(Number); return new Date(year, month - 1, day).toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' }); };

function PlanAlimenticio() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canEdit = ['administrador', 'superusuario'].includes(user?.role);
  const isSuperuser = user?.role === 'superusuario';
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(() => user?.role === 'usuario' ? user.id : searchParams.get('patient') || '');
  const [patientSearch, setPatientSearch] = useState('');
  const [plan, setPlan] = useState(null);
  const [planForm, setPlanForm] = useState(blankPlan);
  const [adherence, setAdherence] = useState([]);
  const [entry, setEntry] = useState({ fecha: todayLocal(), estado: 'completo', nota: '' });
  const [loadingPatients, setLoadingPatients] = useState(canEdit);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const selectedPatient = patients.find((patient) => patient.id === selectedPatientId);
  const patientName = user?.role === 'usuario' ? user.name : selectedPatient?.name;
  const filteredPatients = useMemo(() => {
    const term = normalizarBusqueda(patientSearch);
    return patients.filter((patient) => normalizarBusqueda(`${patient.name} ${patient.email} ${patient.nutriologoName || ''}`).includes(term));
  }, [patients, patientSearch]);

  const loadPatients = useCallback(async () => {
    if (!canEdit) return;
    setLoadingPatients(true);
    try {
      const { patients: result } = await authApi.patients(window.localStorage.getItem('la-nutria-token'));
      setPatients(result);
    } catch (requestError) { setError(requestError.message); }
    finally { setLoadingPatients(false); }
  }, [canEdit]);

  useEffect(() => { loadPatients(); }, [loadPatients]);
  useEffect(() => {
    if (!canEdit) return;
    const patientId = searchParams.get('patient');
    if (patientId && patients.some((patient) => patient.id === patientId)) {
      setSelectedPatientId(patientId);
      const nextParams = new URLSearchParams(searchParams); nextParams.delete('patient'); setSearchParams(nextParams, { replace: true });
    }
  }, [canEdit, patients, searchParams, setSearchParams]);

  useEffect(() => {
    if (!selectedPatientId) { setPlan(null); setPlanForm(blankPlan()); setAdherence([]); return undefined; }
    let current = true;
    setLoadingPlan(true); setError('');
    authApi.mealPlan(window.localStorage.getItem('la-nutria-token'), selectedPatientId)
      .then(({ plan: result, adherence: entries = [] }) => {
        if (!current) return;
        setPlan(result);
        setPlanForm({ ...blankPlan(), ...(result || {}), meals: result?.meals?.length ? result.meals : blankPlan().meals });
        setAdherence(entries);
      })
      .catch((requestError) => { if (current) setError(requestError.message); })
      .finally(() => { if (current) setLoadingPlan(false); });
    return () => { current = false; };
  }, [selectedPatientId]);

  function selectPatient(patientId) {
    setSelectedPatientId((current) => current === patientId ? '' : patientId); setPlan(null); setPlanForm(blankPlan()); setAdherence([]); setMessage(''); setError('');
  }

  function updateMeal(index, key, value) {
    setPlanForm((current) => ({ ...current, meals: current.meals.map((meal, mealIndex) => mealIndex === index ? { ...meal, [key]: value } : meal) }));
  }

  async function savePlan(event) {
    event.preventDefault();
    if (!selectedPatient || !canEdit) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const { plan: result } = await authApi.saveMealPlan(window.localStorage.getItem('la-nutria-token'), selectedPatient.id, planForm);
      setPlan(result); setPlanForm({ ...blankPlan(), ...result }); setMessage(`Plan guardado para ${selectedPatient.name}. Ya puede consultarlo desde su cuenta.`);
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  async function saveAdherence(event) {
    event.preventDefault();
    if (user?.role !== 'usuario' || !plan) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const { entry: saved } = await authApi.saveMealAdherence(window.localStorage.getItem('la-nutria-token'), user.id, entry);
      setAdherence((current) => [saved, ...current.filter((item) => item.fecha !== saved.fecha)].sort((a, b) => b.fecha.localeCompare(a.fecha)));
      setMessage('Tu registro de hoy quedó guardado.'); setEntry({ fecha: todayLocal(), estado: 'completo', nota: '' });
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  async function deletePlan() {
    if (!plan || !isSuperuser || !window.confirm(`¿Eliminar el plan alimenticio de ${selectedPatient?.name}? Los registros diarios de apego se conservarán.`)) return;
    setSaving(true); setError(''); setMessage('');
    try { await authApi.deleteMealPlan(window.localStorage.getItem('la-nutria-token'), selectedPatient.id); setPlan(null); setPlanForm(blankPlan()); setMessage('Plan eliminado. Se conservaron los registros diarios de apego.'); }
    catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  const completedEntries = adherence.filter((item) => item.estado === 'completo').length;
  const adherencePercent = adherence.length ? Math.round(completedEntries * 100 / adherence.length) : null;

  return <section className="page-container meal-plan-page">
    <header className="page-heading"><div><p className="page-eyebrow">PLAN NUTRICIONAL</p><h1>{user?.role === 'usuario' ? 'Mi plan alimenticio' : 'Planes alimenticios'}</h1><p>{user?.role === 'usuario' ? 'Consulta las indicaciones de tu nutriólogo y registra cómo seguiste el plan.' : isSuperuser ? 'Consulta y administra planes de todos los pacientes.' : 'Crea o actualiza planes para tus pacientes asignados.'}</p></div>{canEdit && !loadingPatients && <span className="page-count">{patients.length} pacientes</span>}</header>
    {error && <p className="data-error" role="alert">{error}</p>}{message && <p className="appointment-success" role="status">{message}</p>}

    {canEdit && <section className="meal-patient-picker"><div className="appointment-section-heading"><div><h2>Seleccionar paciente</h2><p>{isSuperuser ? 'Puedes consultar pacientes de cualquier nutriólogo.' : 'Solo aparecen tus pacientes asignados.'}</p></div></div><label className="search-field"><span className="sr-only">Buscar paciente</span><input value={patientSearch} onChange={(event) => setPatientSearch(event.target.value)} placeholder="Buscar por nombre o correo" /></label>{loadingPatients ? <Loader message="Cargando pacientes…" compact /> : !patients.length ? <div className="followup-picker-empty">No hay pacientes activos disponibles.</div> : !filteredPatients.length ? <div className="followup-picker-empty">No hay pacientes con ese nombre.</div> : <div className="meal-patient-list">{filteredPatients.map((patient) => <button type="button" key={patient.id} className={`meal-patient-option${selectedPatientId === patient.id ? ' meal-patient-active' : ''}`} onClick={() => selectPatient(patient.id)}><span className="meal-patient-avatar">{patient.name.slice(0, 1).toUpperCase()}</span><span><strong>{patient.name}</strong><small>{patient.email}</small>{isSuperuser && <small>Nutriólogo: {patient.nutriologoName || 'Sin asignar'}</small>}</span><span className="meal-patient-plan-status">{selectedPatientId === patient.id && plan ? 'Plan activo' : 'Abrir'}</span></button>)}</div>}</section>}

    {!selectedPatientId && canEdit ? <div className="followup-picker-empty">Selecciona un paciente para crear o consultar su plan.</div> : loadingPlan ? <Loader message="Cargando plan alimenticio…" compact /> : !plan && !canEdit ? <article className="meal-plan-empty"><h2>Aún no tienes un plan alimenticio</h2><p>Cuando tu nutriólogo lo comparta, lo encontrarás aquí.</p></article> : canEdit && selectedPatient ? <section className="meal-plan-editor-card"><div className="appointment-section-heading"><div><p className="page-eyebrow">PLAN INDIVIDUAL</p><h2>{plan ? `Editar plan · ${selectedPatient.name}` : `Crear plan · ${selectedPatient.name}`}</h2><p>Registra las indicaciones acordadas con este paciente.</p></div>{isSuperuser && plan && <button className="meal-plan-delete" type="button" disabled={saving} onClick={deletePlan}>Eliminar plan</button>}</div><form onSubmit={savePlan}>
      <div className="meal-plan-fields"><label className="form-field"><span>Nombre del plan</span><input required maxLength="120" value={planForm.title} onChange={(event) => setPlanForm((current) => ({ ...current, title: event.target.value }))} placeholder="Ej. Plan de seguimiento" /></label><label className="form-field"><span>Indicaciones generales</span><textarea rows="3" maxLength="1500" value={planForm.instructions} onChange={(event) => setPlanForm((current) => ({ ...current, instructions: event.target.value }))} placeholder="Recomendaciones acordadas durante la consulta" /></label></div>
      <div className="meal-plan-meals">{planForm.meals.map((meal, index) => <article className="meal-plan-editor" key={`meal-${index}`}><div className="meal-plan-editor-heading"><h3>Tiempo de comida {index + 1}</h3>{planForm.meals.length > 1 && <button type="button" onClick={() => setPlanForm((current) => ({ ...current, meals: current.meals.filter((_, mealIndex) => mealIndex !== index) }))}>Quitar</button>}</div><div className="meal-plan-fields"><label className="form-field"><span>Nombre</span><input required maxLength="80" value={meal.name} onChange={(event) => updateMeal(index, 'name', event.target.value)} placeholder="Ej. Desayuno" /></label><label className="form-field"><span>Hora sugerida (opcional)</span><input type="time" value={meal.time || ''} onChange={(event) => updateMeal(index, 'time', event.target.value)} /></label><label className="form-field"><span>Alimentos e indicaciones</span><textarea required rows="3" maxLength="1000" value={meal.foods} onChange={(event) => updateMeal(index, 'foods', event.target.value)} placeholder="Alimentos indicados para esta comida" /></label><label className="form-field"><span>Porción o preparación</span><input maxLength="180" value={meal.portion || ''} onChange={(event) => updateMeal(index, 'portion', event.target.value)} placeholder="Porciones y preparación indicadas" /></label></div></article>)}</div>
      {planForm.meals.length < 24 && <button className="meal-plan-add" type="button" onClick={() => setPlanForm((current) => ({ ...current, meals: [...current.meals, { name: '', time: '', foods: '', portion: '' }] }))}>Agregar tiempo de comida</button>}<div className="appointment-form-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Guardando…' : plan ? 'Guardar cambios' : 'Crear plan alimenticio'}</button></div>{plan?.updatedAt && <p className="clinical-history-meta">Última modificación: {plan.updatedBy} · {new Date(plan.updatedAt).toLocaleString('es-MX')}</p>}
    </form></section> : plan && <section className="meal-plan-view-card"><div className="appointment-section-heading"><div><p className="page-eyebrow">INDICACIONES DE TU NUTRIÓLOGO</p><h2>{plan.title}</h2><p>Paciente: {patientName}</p></div></div>{plan.instructions && <p className="meal-plan-instructions">{plan.instructions}</p>}<div className="meal-plan-view-grid">{plan.meals.map((meal, index) => <article key={`${meal.name}-${index}`}><div><h3>{meal.name}</h3>{meal.time && <time>{meal.time}</time>}</div><p>{meal.foods}</p>{meal.portion && <small>Porción o preparación: {meal.portion}</small>}</article>)}</div>{plan.updatedAt && <p className="clinical-history-meta">Actualizado por tu nutriólogo · {new Date(plan.updatedAt).toLocaleDateString('es-MX')}</p>}
      {user?.role === 'usuario' && <form className="meal-adherence-form" onSubmit={saveAdherence}><h3>Registrar apego al plan</h3><p>Registra una vez por día; si necesitas corregirlo puedes guardar otra vez esa fecha.</p><label className="form-field"><span>Fecha</span><input type="date" max={todayLocal()} value={entry.fecha} onChange={(event) => setEntry({ ...entry, fecha: event.target.value })} required /></label><label className="form-field"><span>¿Cómo seguiste el plan?</span><select value={entry.estado} onChange={(event) => setEntry({ ...entry, estado: event.target.value })}><option value="completo">Lo seguí completo</option><option value="parcial">Lo seguí parcialmente</option><option value="no_realizado">No pude seguirlo</option></select></label><label className="form-field"><span>Comentario (opcional)</span><textarea rows="2" maxLength="500" value={entry.nota} onChange={(event) => setEntry({ ...entry, nota: event.target.value })} placeholder="Cuéntale a tu nutriólogo cómo te fue" /></label><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar registro del día'}</button></form>}
    </section>}

    {canEdit && selectedPatient && plan && <section className="meal-adherence-summary"><h2>Seguimiento del apego · {selectedPatient.name}</h2><div className="meal-adherence-stats"><article><span>Registros recientes</span><strong>{adherence.length}</strong></article><article><span>Seguimiento completo</span><strong>{adherencePercent == null ? '—' : `${adherencePercent}%`}</strong></article></div>{adherence.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Fecha</th><th>Estado</th><th>Comentario del paciente</th></tr></thead><tbody>{adherence.map((item) => <tr key={item.id}><td>{formatDate(item.fecha)}</td><td>{item.estado === 'completo' ? 'Completo' : item.estado === 'parcial' ? 'Parcial' : 'No realizado'}</td><td>{item.nota || '—'}</td></tr>)}</tbody></table></div> : <p className="followup-picker-empty">El paciente aún no registra apego al plan.</p>}</section>}
  </section>;
}

export default PlanAlimenticio;
