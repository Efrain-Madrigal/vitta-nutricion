import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../App';
import { authApi } from '../../../authApi';
import Loader from '../../Loaders/Loaders';
import '../Pages.css';
import './Reportes.css';

function formatDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('es-MX', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

function Reportes() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [followups, setFollowups] = useState([]);
  const [totalPatients, setTotalPatients] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMessage, setBackupMessage] = useState('');
  const [scheduledBackups, setScheduledBackups] = useState([]);
  const [backupIntervalHours, setBackupIntervalHours] = useState(null);
  const [activityEntries, setActivityEntries] = useState([]);

  useEffect(() => {
    const token = window.localStorage.getItem('la-nutria-token');
    Promise.all([authApi.appointments(token), authApi.patients(token), authApi.followups(token)])
      .then(([{ appointments: list }, { patients: patientList }, { followups: records }]) => { setAppointments(list); setTotalPatients(patientList.length); setFollowups(records); })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (user?.role !== 'superusuario') return;
    const token = window.localStorage.getItem('la-nutria-token');
    Promise.all([authApi.scheduledBackups(token), authApi.activityLog(token)])
      .then(([backupResult, activityResult]) => { setScheduledBackups(backupResult.backups); setBackupIntervalHours(backupResult.intervalHours); setActivityEntries(activityResult.entries); })
      .catch((requestError) => setError(requestError.message));
  }, [user?.role]);

  const patients = new Set(appointments.map((appointment) => appointment.userId)).size;
  const withoutAppointments = Math.max(totalPatients - patients, 0);
  const now = new Date();
  const localNow = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const upcoming = appointments.filter((appointment) => !['rechazada', 'realizada'].includes(appointment.status) && `${appointment.fecha}T${appointment.hora}` >= localNow).length;
  const patientsWithFollowup = new Set(followups.map((record) => record.patientId)).size;
  const withoutFollowup = Math.max(totalPatients - patientsWithFollowup, 0);
  const recentFollowups = [...followups].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 10);

  function exportReportCsv() {
    const rows = [['Tipo', 'Paciente', 'Fecha', 'Hora', 'Estado', 'Peso kg', 'Estatura cm', 'Detalle'], ...appointments.map((item) => ['Cita', item.userName, item.fecha, item.hora, item.status, '', '', item.motivo]), ...followups.map((item) => ['Seguimiento', item.patientName, item.fecha, '', '', item.pesoKg, item.estaturaCm, item.observaciones || ''])];
    const csv = `\uFEFF${rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n')}`;
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); link.download = 'reporte-vitta.csv'; link.click(); URL.revokeObjectURL(link.href);
  }

  async function downloadBackup() {
    setBackupBusy(true); setBackupMessage(''); setError('');
    try {
      const backup = await authApi.backup(window.localStorage.getItem('la-nutria-token'));
      const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })); link.download = `vitta-respaldo-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(link.href); setBackupMessage('Respaldo descargado. Guárdalo en un lugar seguro: contiene datos clínicos y hashes de contraseña.');
    } catch (requestError) { setError(requestError.message); }
    finally { setBackupBusy(false); }
  }

  async function restoreBackup(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || !window.confirm('Se combinará este respaldo con la base actual. Los registros existentes no se sobrescribirán ni eliminarán. ¿Continuar?')) return;
    setBackupBusy(true); setError(''); setBackupMessage('');
    try { const backup = JSON.parse(await file.text()); const result = await authApi.restoreBackup(window.localStorage.getItem('la-nutria-token'), backup); setBackupMessage(`${result.message} Registros recuperados: ${result.inserted}.`); }
    catch (requestError) { setError(requestError instanceof SyntaxError ? 'El archivo seleccionado no contiene JSON válido.' : requestError.message); }
    finally { setBackupBusy(false); }
  }

  async function restoreScheduledBackup(filename) {
    if (!window.confirm(`Se combinará el respaldo ${filename} con la base actual. No se reemplazarán ni borrarán registros existentes. ¿Continuar?`)) return;
    setBackupBusy(true); setError(''); setBackupMessage('');
    try { const result = await authApi.restoreScheduledBackup(window.localStorage.getItem('la-nutria-token'), filename); setBackupMessage(`${result.message} Registros recuperados: ${result.inserted}.`); }
    catch (requestError) { setError(requestError.message); }
    finally { setBackupBusy(false); }
  }

  return <section className="page-container">
    <header className="page-heading">
      <div><p className="page-eyebrow">ATENCIÓN NUTRICIONAL</p><h1>Reportes de citas</h1><p>Resumen de citas programadas por paciente.</p></div>
      <div className="report-toolbar"><button type="button" onClick={exportReportCsv}>Exportar Excel (CSV)</button><button type="button" onClick={() => window.print()}>Imprimir / PDF</button>{user?.role === 'superusuario' && <><button type="button" disabled={backupBusy} onClick={downloadBackup}>{backupBusy ? 'Procesando…' : 'Descargar respaldo'}</button><label className="report-restore-button">Recuperar respaldo<input type="file" accept="application/json,.json" onChange={restoreBackup} disabled={backupBusy} /></label></>}<span className="page-count">{appointments.length} citas</span></div>
    </header>
    {error && <p className="data-error" role="alert">{error}</p>}
    {backupMessage && <p className="appointment-success" role="status">{backupMessage}</p>}
    {loading ? <Loader message="Cargando reportes…" compact /> : <>
      <div className="summary-grid appointment-report-grid">
        <article className="summary-card"><p>Citas programadas</p><strong>{appointments.length}</strong><span>Registradas en el sistema</span></article>
        <article className="summary-card"><p>Próximas</p><strong>{upcoming}</strong><span>Con horario vigente</span></article>
        <article className="summary-card"><p>Pacientes con cita</p><strong>{patients}</strong><span>Con al menos una cita</span></article>
        <article className="summary-card"><p>Sin citas asignadas</p><strong>{withoutAppointments}</strong><span>Pacientes que esperan programación</span></article>
        <article className="summary-card"><p>Valoraciones registradas</p><strong>{followups.length}</strong><span>En el historial nutricional</span></article>
        <article className="summary-card"><p>Sin seguimiento</p><strong>{withoutFollowup}</strong><span>Pacientes sin valoración registrada</span></article>
      </div>
      <article className="data-card report-card">
        <div className="section-heading"><div><h2>Citas recientes</h2><p>Consulta paciente, fecha y horario.</p></div></div>
        <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Usuario</th><th>Fecha</th><th>Hora</th><th>Motivo</th><th>Estado</th></tr></thead>
          <tbody>
            {appointments.slice(0, 10).map((appointment) => <tr key={appointment.id}>
              <td className="cell-primary">{appointment.userName}</td>
              <td>{formatDate(appointment.fecha)}</td>
              <td>{appointment.hora}</td>
              <td>{appointment.motivo}</td>
              <td><span className={`appointment-status status-${appointment.status}`}>{appointment.status === 'realizada' ? 'Realizada' : appointment.status === 'aceptada' ? 'Programada' : appointment.status === 'rechazada' ? 'Cancelada' : 'Pendiente'}</span></td>
            </tr>)}
            {appointments.length === 0 && <tr><td className="empty-state" colSpan="5">Sin citas</td></tr>}
          </tbody>
        </table></div>
      </article>
      <article className="data-card report-card followup-report-card">
        <div className="section-heading"><div><h2>Seguimientos recientes</h2><p>Mediciones guardadas por ti y tu equipo autorizado.</p></div></div>
        <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Paciente</th><th>Fecha</th><th>Peso</th><th>Estatura</th><th>Observaciones</th></tr></thead>
          <tbody>
            {recentFollowups.map((record) => <tr key={record.id}><td className="cell-primary">{record.patientName}</td><td>{formatDate(record.fecha)}</td><td>{record.pesoKg} kg</td><td>{record.estaturaCm} cm</td><td>{record.observaciones || '—'}</td></tr>)}
            {recentFollowups.length === 0 && <tr><td className="empty-state" colSpan="5">Aún no hay valoraciones.</td></tr>}
          </tbody>
        </table></div>
      </article>
      {user?.role === 'superusuario' && <>
        <article className="data-card report-card"><div className="section-heading"><div><h2>Respaldos automáticos cifrados</h2><p>Se crea un respaldo cada {backupIntervalHours || 24} horas y se conservan los 7 más recientes en el servidor. El cifrado depende de AUTH_SECRET; consérvalo para poder restaurarlos.</p></div></div><div className="table-scroll"><table className="data-table"><thead><tr><th>Fecha</th><th>Archivo</th><th>Tamaño</th><th>Recuperación</th></tr></thead><tbody>{scheduledBackups.map((backup) => <tr key={backup.filename}><td>{new Date(backup.createdAt).toLocaleString('es-MX')}</td><td>{backup.filename}</td><td>{(backup.sizeBytes / 1024).toFixed(1)} KB</td><td><button type="button" disabled={backupBusy} onClick={() => restoreScheduledBackup(backup.filename)}>Combinar respaldo</button></td></tr>)}{scheduledBackups.length === 0 && <tr><td className="empty-state" colSpan="4">Aún no hay respaldos automáticos. El servidor intentará crear el primero al iniciar.</td></tr>}</tbody></table></div></article>
        <article className="data-card report-card"><div className="section-heading"><div><h2>Bitácora de actividad</h2><p>Últimas acciones que modificaron registros dentro del sistema.</p></div></div><div className="table-scroll"><table className="data-table"><thead><tr><th>Fecha</th><th>Cuenta</th><th>Rol</th><th>Acción</th><th>Registro</th></tr></thead><tbody>{activityEntries.map((entry) => <tr key={entry.id}><td>{new Date(entry.createdAt).toLocaleString('es-MX')}</td><td>{entry.actorEmail}</td><td>{entry.actorRole}</td><td>{entry.method} · {entry.resource}</td><td>{entry.subjectId || '—'}</td></tr>)}{activityEntries.length === 0 && <tr><td className="empty-state" colSpan="5">Aún no hay acciones registradas.</td></tr>}</tbody></table></div></article>
      </>}
    </>}
  </section>;
}

export default Reportes;
