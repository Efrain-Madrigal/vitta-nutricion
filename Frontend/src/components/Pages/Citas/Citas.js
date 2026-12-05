import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../App';
import { authApi } from '../../../authApi';
import Loader from '../../Loaders/Loaders';
import RecordEditor from '../RecordEditor';
import '../Pages.css';
import './Citas.css';

const appointmentFields = [
  { name: 'fecha', label: 'Fecha', type: 'date' },
  { name: 'hora', label: 'Hora', type: 'time' },
  { name: 'motivo', label: 'Motivo de la cita' },
  { name: 'status', label: 'Estado', options: [{ value: 'pendiente', label: 'Pendiente' }, { value: 'aceptada', label: 'Programada' }, { value: 'realizada', label: 'Realizada' }, { value: 'rechazada', label: 'Cancelada' }] },
  { name: 'respuesta', label: 'Notas', required: false },
];

const todayLocal = () => {
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  return today.toISOString().slice(0, 10);
};

function formatDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
}

function Citas() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isPatient = user?.role === 'usuario';
  const isSuperuser = user?.role === 'superusuario';
  const [appointments, setAppointments] = useState([]);
  const [followups, setFollowups] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editing, setEditing] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(() => { const date = new Date(); return new Date(date.getFullYear(), date.getMonth(), 1); });
  const [selectedCalendarDay, setSelectedCalendarDay] = useState('');
  const [form, setForm] = useState({ patientId: '', fecha: '', hora: '', motivo: '' });

  const loadData = useCallback(async () => {
    setError('');
    try {
      const token = window.localStorage.getItem('la-nutria-token');
      const [{ appointments: list }, patientResult, { followups: followupList }] = await Promise.all([
        authApi.appointments(token),
        isPatient ? Promise.resolve({ patients: [] }) : authApi.patients(token),
        authApi.followups(token),
      ]);
      setAppointments(list);
      setPatients(patientResult.patients);
      setFollowups(followupList);
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [isPatient]);

  useEffect(() => {
    const patientId = searchParams.get('patient');
    if (!patientId || !patients.some((patient) => patient.id === patientId)) return;
    setForm((current) => ({ ...current, patientId }));
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('patient');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams, patients]);

  useEffect(() => {
    loadData();
    if (isPatient) return undefined;
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') loadData(); }, 15000);
    return () => window.clearInterval(timer);
  }, [isPatient, loadData]);

  async function createAppointment(event) {
    event.preventDefault(); setSubmitting(true); setError(''); setSuccess('');
    try {
      await authApi.createAppointment(window.localStorage.getItem('la-nutria-token'), { ...form, timeZoneOffset: new Date().getTimezoneOffset() });
      setForm({ patientId: '', fecha: '', hora: '', motivo: '' });
      setSuccess('La cita quedó asignada al paciente.');
      window.dispatchEvent(new Event('vitta:analytics-updated'));
      await loadData();
    } catch (requestError) { setError(requestError.message); }
    finally { setSubmitting(false); }
  }

  async function saveAppointment(values) {
    await authApi.updateAppointment(window.localStorage.getItem('la-nutria-token'), editing.id, values);
    setEditing(null); window.dispatchEvent(new Event('vitta:analytics-updated')); await loadData();
  }

  async function markCompleted(appointment) {
    setError(''); setSuccess('');
    try {
      await authApi.reviewAppointment(window.localStorage.getItem('la-nutria-token'), appointment.id, { status: 'realizada' });
      setSuccess('Consulta marcada como realizada.'); window.dispatchEvent(new Event('vitta:analytics-updated')); await loadData();
    } catch (requestError) { setError(requestError.message); }
  }

  const heading = isPatient ? 'Mis citas' : 'Agenda de citas';
  const now = new Date();
  const reminders = appointments.filter((appointment) => !['rechazada', 'realizada'].includes(appointment.status) && new Date(`${appointment.fecha}T${appointment.hora}:00`) >= now && new Date(`${appointment.fecha}T${appointment.hora}:00`) - now <= 48 * 60 * 60 * 1000);
  const followupAgeByPatient = new Map();
  followups.forEach((record) => {
    const age = Math.floor((now - new Date(`${record.fecha}T00:00:00`)) / 86400000);
    if (!followupAgeByPatient.has(record.patientId) || age < followupAgeByPatient.get(record.patientId)) followupAgeByPatient.set(record.patientId, age);
  });
  const patientsNeedingFollowup = isPatient ? [] : patients.filter((patient) => !followupAgeByPatient.has(patient.id) || followupAgeByPatient.get(patient.id) >= 30).slice(0, 10);
  const patientDaysSinceFollowup = isPatient ? followups.length ? Math.min(...followups.map((record) => Math.floor((now - new Date(`${record.fecha}T00:00:00`)) / 86400000))) : null : null;
  const monthLabel = calendarMonth.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
  const calendarOffset = calendarMonth.getDay();
  const calendarCells = Array.from({ length: 42 }, (_, index) => new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), index - calendarOffset + 1));
  const calendarDateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const calendarAppointments = selectedCalendarDay ? appointments.filter((appointment) => appointment.fecha === selectedCalendarDay) : appointments.filter((appointment) => appointment.fecha.startsWith(`${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, '0')}`));
  return <section className="page-container appointments-page">
    <header className="page-heading">
      <div><p className="page-eyebrow">{isPatient ? 'ATENCIÓN NUTRICIONAL' : 'AGENDA DEL NUTRIÓLOGO'}</p><h1>{heading}</h1>
        <p>{isPatient ? 'Aquí puedes consultar las citas que el nutriólogo programó para ti.' : 'Programa citas para tus pacientes y consulta la agenda.'}</p></div>
      {!isPatient && <span className="page-count">{appointments.length} citas</span>}
    </header>
    {error && <p className="data-error" role="alert">{error}</p>}
    {success && <p className="appointment-success" role="status">{success}</p>}
    {(reminders.length > 0 || patientsNeedingFollowup.length > 0 || (isPatient && (patientDaysSinceFollowup == null || patientDaysSinceFollowup >= 30))) && <section className="appointment-reminders" aria-label="Recordatorios"><h2>Recordatorios</h2>{reminders.map((appointment) => <p key={appointment.id}>Cita {isPatient ? 'programada para ti' : `de ${appointment.userName}`} el {formatDate(appointment.fecha)} a las {appointment.hora}.</p>)}{isPatient && (patientDaysSinceFollowup == null || patientDaysSinceFollowup >= 30) && <p>{patientDaysSinceFollowup == null ? 'Aún no tienes una valoración registrada.' : `Han pasado ${patientDaysSinceFollowup} días desde tu última valoración.`} Consulta con tu nutriólogo para programar el seguimiento.</p>}{!isPatient && patientsNeedingFollowup.map((patient) => <p key={patient.id}>{patient.name}: {followupAgeByPatient.has(patient.id) ? `última valoración hace ${followupAgeByPatient.get(patient.id)} días` : 'sin valoraciones registradas'}.</p>)}</section>}

    {!isPatient && <form className="data-card appointment-request-form" onSubmit={createAppointment}>
      <div className="appointment-section-heading"><div><h2>Programar cita</h2><p>El paciente la verá en su cuenta al iniciar sesión.</p></div></div>
      <div className="appointment-form-grid">
        <label className="form-field appointment-reason"><span>Paciente</span><select value={form.patientId} onChange={(event) => setForm({ ...form, patientId: event.target.value })} required>
          <option value="">Selecciona un paciente</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name} · {patient.email}</option>)}
        </select></label>
        <label className="form-field"><span>Fecha</span><input type="date" min={todayLocal()} value={form.fecha} onChange={(event) => setForm({ ...form, fecha: event.target.value })} required /></label>
        <label className="form-field"><span>Hora</span><input type="time" value={form.hora} onChange={(event) => setForm({ ...form, hora: event.target.value })} required /></label>
        <label className="form-field appointment-reason"><span>Motivo</span><input value={form.motivo} maxLength="500" placeholder="Por ejemplo: seguimiento nutricional" onChange={(event) => setForm({ ...form, motivo: event.target.value })} required /></label>
      </div>
      <div className="appointment-form-actions"><button className="primary-button" type="submit" disabled={submitting || patients.length === 0}>{submitting ? 'Guardando…' : 'Crear cita'}</button></div>
      {!patients.length && <p className="appointment-hint">Primero agrega un paciente en la sección Usuarios.</p>}
    </form>}

    <section className="appointment-calendar data-card" aria-label="Calendario de citas">
      <div className="appointment-calendar-heading"><div><p className="page-eyebrow">AGENDA</p><h2>Calendario de citas</h2><p>Selecciona un día para ver las citas programadas.</p></div><div className="calendar-controls"><button type="button" aria-label="Mes anterior" onClick={() => { setCalendarMonth((date) => new Date(date.getFullYear(), date.getMonth() - 1, 1)); setSelectedCalendarDay(''); }}>‹</button><strong>{monthLabel}</strong><button type="button" aria-label="Mes siguiente" onClick={() => { setCalendarMonth((date) => new Date(date.getFullYear(), date.getMonth() + 1, 1)); setSelectedCalendarDay(''); }}>›</button><button type="button" onClick={() => { setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1)); setSelectedCalendarDay(''); }}>Hoy</button></div></div>
      <div className="appointment-calendar-grid">{['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((day) => <span className="calendar-weekday" key={day}>{day}</span>)}{calendarCells.map((date) => { const key = calendarDateKey(date); const count = appointments.filter((appointment) => appointment.fecha === key).length; return <button type="button" key={key} className={`calendar-day${count > 0 ? ' calendar-day-has-appointments' : ''}${date.getMonth() === calendarMonth.getMonth() ? '' : ' calendar-day-muted'}${key === selectedCalendarDay ? ' calendar-day-selected' : ''}${key === todayLocal() ? ' calendar-day-today' : ''}`} onClick={() => setSelectedCalendarDay((current) => current === key ? '' : key)} aria-pressed={key === selectedCalendarDay} aria-label={`${formatDate(key)}${count ? `, ${count} ${count === 1 ? 'cita' : 'citas'}` : ', sin citas'}`}><span>{date.getDate()}</span>{count > 0 && <small>{count} {count === 1 ? 'cita' : 'citas'}</small>}</button>; })}</div>
      <div className="calendar-day-summary"><h3>{selectedCalendarDay ? `Citas del ${formatDate(selectedCalendarDay)}` : `Citas de ${monthLabel}`}</h3>{calendarAppointments.length ? <ul>{calendarAppointments.map((appointment) => <li key={appointment.id}><time>{appointment.hora}</time><span>{isPatient ? 'Tu cita' : appointment.userName}</span><small>{appointment.motivo}</small><span className={`appointment-status status-${appointment.status}`}>{appointment.status === 'realizada' ? 'Realizada' : appointment.status === 'rechazada' ? 'Cancelada' : appointment.status === 'pendiente' ? 'Pendiente' : 'Programada'}</span></li>)}</ul> : <p>{selectedCalendarDay ? 'No hay citas para este día.' : 'No hay citas este mes.'}</p>}</div>
    </section>

    <section className="appointment-list-section">
      <div className="appointment-section-heading"><div><h2>{isPatient ? 'Próximas citas' : 'Citas programadas'}</h2><p>{isPatient ? 'Se mostrarán cuando el nutriólogo las programe.' : 'Las citas asignadas a cada paciente aparecen aquí.'}</p></div></div>
      {loading ? <Loader message="Cargando citas…" compact /> : appointments.length === 0
        ? <div className="data-card appointment-empty">Sin citas</div>
        : <div className="appointment-cards">{appointments.map((appointment) => <article className="data-card appointment-card" key={appointment.id}>
          <div className="appointment-card-top"><div>{!isPatient && <p className="appointment-patient">{appointment.userName}<span>{appointment.userEmail}</span></p>}<h3>{formatDate(appointment.fecha)} · {appointment.hora}</h3></div><span className={`appointment-status status-${appointment.status}`}>{appointment.status === 'realizada' ? 'Realizada' : appointment.status === 'rechazada' ? 'Cancelada' : appointment.status === 'pendiente' ? 'Pendiente' : 'Programada'}</span></div>
          <p className="appointment-reason-text"><strong>Motivo:</strong> {appointment.motivo}</p>
          {!isPatient && <div className="appointment-actions">{appointment.status === 'aceptada' && appointment.fecha <= todayLocal() && <button className="primary-button" type="button" onClick={() => markCompleted(appointment)}>Marcar realizada</button>}{isSuperuser && <button className="appointment-edit" type="button" onClick={() => setEditing({ ...appointment, status: appointment.status || 'aceptada', respuesta: appointment.respuesta || '' })}>Editar cita</button>}</div>}
        </article>)}</div>}
    </section>
    {editing && <RecordEditor title="Editar cita" fields={appointmentFields} initialValues={editing} onCancel={() => setEditing(null)} onSave={saveAppointment} />}
  </section>;
}

export default Citas;
