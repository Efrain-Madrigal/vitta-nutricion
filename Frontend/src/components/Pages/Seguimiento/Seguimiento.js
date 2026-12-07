import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../App';
import { authApi } from '../../../authApi';
import { normalizarBusqueda } from '../../../demoData';
import Loader from '../../Loaders/Loaders';
import RecordEditor from '../RecordEditor';
import '../Pages.css';
import './Seguimiento.css';

function todayLocal() {
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  return today.toISOString().slice(0, 10);
}

function formatDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
}

const blankForm = () => ({ fecha: todayLocal(), pesoKg: '', estaturaCm: '', cinturaCm: '', observaciones: '', hidratacionLitros: '', proteinaGr: '', fibraGr: '', actividadMinutos: '', descansoHoras: '', adherenciaPorcentaje: '' });
const goalFields = [['pesoKg', 'Peso objetivo (kg)', '20', '350', '0.1'], ['hidratacionLitros', 'Hidratación (L/día)', '0', '20', '0.1'], ['proteinaGr', 'Proteína (g/día)', '0', '1000', '1'], ['fibraGr', 'Fibra (g/día)', '0', '300', '1'], ['actividadMinutos', 'Actividad (min/día)', '0', '1440', '1'], ['descansoHoras', 'Descanso (h/día)', '0', '24', '0.1'], ['adherenciaPorcentaje', 'Adherencia (%)', '0', '100', '1']];

const clinicalFields = [
  ['motivoConsulta', 'Motivo de consulta', '¿Qué busca atender el paciente? Describe su objetivo y el motivo de la valoración.', 'Ej. mejorar hábitos y revisar aumento de peso'],
  ['antecedentesPersonales', 'Antecedentes personales', 'Problemas de salud previos, cambios importantes de peso o tratamientos nutricionales anteriores.', 'Ej. tratamiento nutricional previo en 2023'],
  ['antecedentesFamiliares', 'Antecedentes familiares', 'Enfermedades relevantes en familiares cercanos, por ejemplo diabetes, hipertensión o cardiopatías.', 'Ej. diabetes tipo 2 en madre y abuelo'],
  ['enfermedadesCronicas', 'Enfermedades crónicas', 'Condiciones actuales diagnosticadas por un profesional y, si se conoce, desde cuándo.', 'Ej. hipertensión diagnosticada en 2021'],
  ['alergias', 'Alergias e intolerancias', 'Alimento o sustancia, reacción presentada y gravedad conocida. Escribe “ninguna conocida” si aplica.', 'Ej. intolerancia a lactosa; distensión abdominal'],
  ['medicamentos', 'Medicamentos y suplementos', 'Nombre, dosis y frecuencia de medicamentos, vitaminas o suplementos que utiliza.', 'Ej. suplemento, dosis y frecuencia indicadas'],
  ['cirugias', 'Cirugías u hospitalizaciones', 'Tipo de procedimiento o motivo, fecha aproximada y cualquier indicación relacionada con la alimentación.', 'Ej. cirugía abdominal, año y recomendaciones actuales'],
  ['habitosAlimentarios', 'Hábitos alimentarios', 'Horarios, número de comidas, alimentos habituales, preferencias y consumo de agua.', 'Ej. 3 comidas al día; suele omitir el desayuno'],
  ['actividadFisica', 'Actividad física y estilo de vida', 'Tipo y frecuencia de ejercicio, duración, trabajo sedentario y horas habituales de sueño.', 'Ej. caminata 30 min, 4 veces por semana'],
  ['restricciones', 'Restricciones alimentarias', 'Alimentos que evita por indicación médica, religión, preferencia o disponibilidad.', 'Ej. evita cacahuate por indicación médica'],
  ['diagnosticoNutricional', 'Diagnóstico nutricional', 'Valoración profesional sustentada en los datos disponibles; incluye fecha o criterio si es pertinente.', 'Describe la valoración y los datos que la sustentan'],
  ['planTratamiento', 'Plan de tratamiento', 'Objetivos, cambios acordados, recomendaciones y fecha prevista para revisar el progreso.', 'Ej. meta acordada, acciones y fecha de revisión'],
  ['observaciones', 'Observaciones clínicas', 'Información relevante de la consulta que no corresponda a los campos anteriores.', 'Notas adicionales de la consulta'],
];
const blankClinicalHistory = () => ({ ...Object.fromEntries(clinicalFields.map(([key]) => [key, ''])), camposPersonalizados: [] });

const editFields = [
  { name: 'fecha', label: 'Fecha de valoración', type: 'date' },
  { name: 'pesoKg', label: 'Peso (kg)', type: 'number', step: '0.1', min: '20' },
  { name: 'estaturaCm', label: 'Estatura (cm)', type: 'number', step: '0.1', min: '80' },
  { name: 'cinturaCm', label: 'Cintura (cm)', type: 'number', step: '0.1', min: '30', required: false },
  { name: 'observaciones', label: 'Observaciones', type: 'textarea', maxLength: 1200, required: false },
  { name: 'hidratacionLitros', label: 'Hidratación (L/día)', type: 'number', min: '0', max: '20', step: '0.1', required: false },
  { name: 'proteinaGr', label: 'Proteína (g/día)', type: 'number', min: '0', max: '1000', step: '1', required: false },
  { name: 'fibraGr', label: 'Fibra (g/día)', type: 'number', min: '0', max: '300', step: '1', required: false },
  { name: 'actividadMinutos', label: 'Actividad física (min/día)', type: 'number', min: '0', max: '1440', step: '1', required: false },
  { name: 'descansoHoras', label: 'Descanso (h/día)', type: 'number', min: '0', max: '24', step: '0.1', required: false },
  { name: 'adherenciaPorcentaje', label: 'Adherencia al plan (%)', type: 'number', min: '0', max: '100', step: '1', required: false },
];

function Seguimiento() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isPatient = user?.role === 'usuario';
  const canEdit = user?.role === 'administrador' || user?.role === 'superusuario';
  const isSuperuser = user?.role === 'superusuario';
  const [records, setRecords] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(() => searchParams.get('patient') || '');
  const [patientSearch, setPatientSearch] = useState('');
  const [recordSearch, setRecordSearch] = useState('');
  const [recordFrom, setRecordFrom] = useState('');
  const [recordTo, setRecordTo] = useState('');
  const [form, setForm] = useState(blankForm);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [profile, setProfile] = useState({ fechaNacimiento: '', objetivos: {} });
  const [clinicalHistory, setClinicalHistory] = useState(null);
  const [clinicalAccessLogs, setClinicalAccessLogs] = useState([]);
  const [clinicalForm, setClinicalForm] = useState(blankClinicalHistory);
  const [clinicalLoading, setClinicalLoading] = useState(false);
  const [clinicalSaving, setClinicalSaving] = useState(false);
  const [customFieldLabel, setCustomFieldLabel] = useState('');

  const loadData = useCallback(async () => {
    setError('');
    const token = window.localStorage.getItem('la-nutria-token');
    try {
      const [{ followups }, patientResult, { appointments: appointmentList }] = await Promise.all([
        authApi.followups(token),
        canEdit ? authApi.patients(token) : Promise.resolve({ patients: [] }),
        authApi.appointments(token),
      ]);
      setRecords(followups);
      setPatients(patientResult.patients);
      setAppointments(appointmentList);
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [canEdit]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => {
    const patientId = searchParams.get('patient');
    if (!patientId || !patients.some((patient) => patient.id === patientId)) return;
    setSelectedPatientId(patientId);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('patient');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams, patients]);

  const sortedRecords = useMemo(() => [...records].sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.createdAt || '').localeCompare(a.createdAt || '')), [records]);
  const selectedPatient = patients.find((patient) => patient.id === selectedPatientId);
  const activeProfile = isPatient ? user : selectedPatient;
  const clinicalPatientId = isPatient ? user?.id : selectedPatientId;
  const clinicalPatientName = isPatient ? user?.name : selectedPatient?.name;
  const patientAppointments = appointments.filter((appointment) => appointment.userId === clinicalPatientId).sort((a, b) => `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`));
  useEffect(() => { if (selectedPatient) setProfile({ fechaNacimiento: selectedPatient.fechaNacimiento || '', objetivos: selectedPatient.objetivos || {} }); }, [selectedPatient]);
  useEffect(() => {
    if (!clinicalPatientId) { setClinicalHistory(null); setClinicalForm(blankClinicalHistory()); return undefined; }
    let current = true;
    setClinicalLoading(true);
    authApi.clinicalHistory(window.localStorage.getItem('la-nutria-token'), clinicalPatientId)
      .then(({ history, accessLogs = [] }) => { if (current) { setClinicalHistory(history); setClinicalAccessLogs(accessLogs); setClinicalForm({ ...blankClinicalHistory(), ...(history || {}), camposPersonalizados: history?.camposPersonalizados || [] }); } })
      .catch((requestError) => { if (current) setError(requestError.message); })
      .finally(() => { if (current) setClinicalLoading(false); });
    return () => { current = false; };
  }, [clinicalPatientId]);
  const selectedRecords = isPatient ? sortedRecords : sortedRecords.filter((record) => record.patientId === selectedPatientId);
  const visibleRecords = selectedRecords.filter((record) => (!recordFrom || record.fecha >= recordFrom) && (!recordTo || record.fecha <= recordTo) && normalizarBusqueda(`${record.fecha} ${record.observaciones || ''} ${record.pesoKg} ${record.estaturaCm}`).includes(normalizarBusqueda(recordSearch)));
  const periodChronological = [...visibleRecords].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const periodFirst = periodChronological[0];
  const periodLast = periodChronological.at(-1);
  const periodMetrics = periodFirst && periodLast ? [
    ['Peso (kg)', periodFirst.pesoKg, periodLast.pesoKg],
    ['IMC', Number(periodFirst.pesoKg) / (Number(periodFirst.estaturaCm) / 100) ** 2, Number(periodLast.pesoKg) / (Number(periodLast.estaturaCm) / 100) ** 2],
    ...[['Hidratación (L)', 'hidratacionLitros'], ['Proteína (g)', 'proteinaGr'], ['Fibra (g)', 'fibraGr'], ['Actividad (min)', 'actividadMinutos'], ['Descanso (h)', 'descansoHoras'], ['Adherencia (%)', 'adherenciaPorcentaje']].map(([label, key]) => [label, periodFirst[key], periodLast[key]]),
  ] : [];
  const chronological = [...selectedRecords].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const latestTwo = chronological.slice(-2);
  const weightChangePercent = latestTwo.length === 2 && Number(latestTwo[0].pesoKg) ? (Number(latestTwo[1].pesoKg) - Number(latestTwo[0].pesoKg)) * 100 / Number(latestTwo[0].pesoKg) : null;
  const latestForAlerts = chronological.at(-1);
  const latestBmi = latestForAlerts ? Number(latestForAlerts.pesoKg) / (Number(latestForAlerts.estaturaCm) / 100) ** 2 : null;
  const bmiCategory = Number.isFinite(latestBmi)
    ? latestBmi < 18.5 ? 'Bajo peso' : latestBmi < 25 ? 'Peso normal' : latestBmi < 30 ? 'Sobrepeso' : 'Obesidad'
    : null;
  const alertGoals = selectedPatient?.objetivos || user?.objetivos || {};
  const nutritionalAlerts = [
    Number.isFinite(weightChangePercent) && Math.abs(weightChangePercent) >= 5 ? `El peso cambió ${weightChangePercent.toFixed(1)}% desde la valoración anterior; conviene revisarlo.` : null,
    Number.isFinite(latestBmi) && (latestBmi < 18.5 || latestBmi >= 30) ? `IMC calculado ${latestBmi.toFixed(1)}; requiere valoración profesional, no es un diagnóstico.` : null,
    latestForAlerts && !alertGoals.pesoKg ? 'No hay una meta de peso configurada.' : null,
    latestForAlerts && (Date.now() - new Date(`${latestForAlerts.fecha}T00:00:00`).getTime()) > 30 * 86400000 ? 'Han pasado más de 30 días desde la última valoración.' : null,
  ].filter(Boolean);
  const filteredPatients = useMemo(() => {
    const term = normalizarBusqueda(patientSearch);
    return patients.filter((patient) => normalizarBusqueda(`${patient.name} ${patient.email} ${patient.nutriologoName || ''}`).includes(term));
  }, [patients, patientSearch]);

  function selectPatient(patientId) {
    const nextPatientId = selectedPatientId === patientId ? '' : patientId;
    setSelectedPatientId(nextPatientId);
    setForm(blankForm());
    setClinicalHistory(null);
    setClinicalAccessLogs([]);
    setClinicalForm(blankClinicalHistory());
    setSuccess('');
    setError('');
  }

  async function createRecord(event) {
    event.preventDefault();
    if (!selectedPatient) return;
    setSaving(true); setError(''); setSuccess('');
    try {
      await authApi.createFollowup(window.localStorage.getItem('la-nutria-token'), { ...form, patientId: selectedPatient.id });
      setForm(blankForm()); setSuccess(`Valoración guardada para ${selectedPatient.name}. El paciente ya puede verla en su cuenta.`); window.dispatchEvent(new Event('vitta:analytics-updated')); await loadData();
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  async function saveProfile(event) {
    event.preventDefault(); if (!selectedPatient) return;
    setSaving(true); setError(''); setSuccess('');
    try {
      const { patient } = await authApi.updatePatientProfile(window.localStorage.getItem('la-nutria-token'), selectedPatient.id, profile);
      setPatients((current) => current.map((item) => item.id === patient.id ? patient : item));
      setSuccess(`Perfil clínico y metas guardados para ${patient.name}.`);
      window.dispatchEvent(new Event('vitta:analytics-updated'));
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  async function saveClinicalHistory(event) {
    event.preventDefault();
    if (!selectedPatient || !canEdit) return;
    setClinicalSaving(true); setError(''); setSuccess('');
    try {
      const { history } = await authApi.saveClinicalHistory(window.localStorage.getItem('la-nutria-token'), selectedPatient.id, clinicalForm);
      setClinicalHistory(history);
      setClinicalAccessLogs((current) => [{ patientId: selectedPatient.id, accessedBy: user?.email, accessorRole: user?.role, action: 'modificacion', accessedAt: history.updatedAt }, ...current].slice(0, 50));
      setSuccess(`Historial clínico guardado para ${selectedPatient.name}. El paciente ya puede consultar su contenido.`);
    } catch (requestError) { setError(requestError.message); }
    finally { setClinicalSaving(false); }
  }

  function addClinicalField() {
    const label = customFieldLabel.trim();
    if (!label || clinicalForm.camposPersonalizados.length >= 8) return;
    setClinicalForm((current) => ({ ...current, camposPersonalizados: [...current.camposPersonalizados, { label, value: '' }] }));
    setCustomFieldLabel('');
  }

  function exportFollowupsCsv() {
    const rows = [['Fecha', 'Peso kg', 'Estatura cm', 'Cintura cm', 'Hidratación L', 'Proteína g', 'Fibra g', 'Actividad min', 'Descanso h', 'Adherencia %', 'Observaciones'], ...visibleRecords.map((record) => [record.fecha, record.pesoKg, record.estaturaCm, record.cinturaCm ?? '', record.hidratacionLitros ?? '', record.proteinaGr ?? '', record.fibraGr ?? '', record.actividadMinutos ?? '', record.descansoHoras ?? '', record.adherenciaPorcentaje ?? '', record.observaciones || ''])];
    const csv = `\uFEFF${rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n')}`;
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); link.download = `seguimiento-${clinicalPatientId || 'paciente'}.csv`; link.click(); URL.revokeObjectURL(link.href);
  }

  async function saveRecord(values) {
    await authApi.updateFollowup(window.localStorage.getItem('la-nutria-token'), editing.id, values);
    setEditing(null); setSuccess('Seguimiento actualizado.'); window.dispatchEvent(new Event('vitta:analytics-updated')); await loadData();
  }

  async function deleteRecord(record) {
    if (!window.confirm(`¿Eliminar el seguimiento de ${record.patientName} del ${formatDate(record.fecha)}?`)) return;
    setError(''); setSuccess('');
    try { await authApi.deleteFollowup(window.localStorage.getItem('la-nutria-token'), record.id); setSuccess('Seguimiento eliminado.'); window.dispatchEvent(new Event('vitta:analytics-updated')); await loadData(); }
    catch (requestError) { setError(requestError.message); }
  }

  const recordCount = isPatient ? records.length : selectedPatient ? selectedRecords.length : 0;

  return <section className="page-container followups-page">
    <header className="page-heading">
      <div><p className="page-eyebrow">HISTORIAL NUTRICIONAL</p><h1>{isPatient ? 'Mi seguimiento' : 'Seguimiento por paciente'}</h1>
        <p>{isPatient ? 'Consulta tus propias mediciones y observaciones registradas por tu nutriólogo.' : 'Selecciona un paciente para consultar o actualizar su historial individual.'}</p></div>
      {!loading && <span className="page-count">{canEdit ? `${patients.length} pacientes` : `${recordCount} ${recordCount === 1 ? 'registro' : 'registros'}`}</span>}
    </header>
    {error && <p className="data-error" role="alert">{error}</p>}
    {success && <p className="appointment-success" role="status">{success}</p>}

    {(isPatient || (canEdit && selectedPatient)) && <section className="clinical-alerts" aria-label="Alertas nutricionales"><h2>Alertas nutricionales{clinicalPatientName ? ` · ${clinicalPatientName}` : ''}</h2>{nutritionalAlerts.length ? <ul>{nutritionalAlerts.map((alert) => <li key={alert}>{alert}</li>)}</ul> : <p>Sin alertas automáticas con los datos actuales.</p>}<small>Son avisos de seguimiento y no sustituyen una valoración clínica.</small></section>}

    {(isPatient || selectedPatient) && <section className="patient-summary-card"><div className="appointment-section-heading"><div><p className="page-eyebrow">VISTA INTEGRAL</p><h2>Ficha del paciente · {clinicalPatientName}</h2><p>Resumen de sus datos, metas y actividad clínica reciente.</p></div></div><div className="patient-summary-grid"><article><h3>Datos de la cuenta</h3><p><strong>Correo:</strong> {activeProfile?.email || '—'}</p><p><strong>Fecha de nacimiento:</strong> {activeProfile?.fechaNacimiento ? formatDate(activeProfile.fechaNacimiento) : 'Sin registrar'}</p><p><strong>Nutriólogo:</strong> {activeProfile?.nutriologoName || (user?.role === 'administrador' ? user.name : 'Sin asignar')}</p></article><article><h3>Metas actuales</h3>{Object.entries(activeProfile?.objetivos || {}).filter(([, value]) => value != null && value !== '').length ? Object.entries(activeProfile.objetivos).filter(([, value]) => value != null && value !== '').map(([key, value]) => <p key={key}><strong>{goalFields.find(([field]) => field === key)?.[1] || key}:</strong> {value}</p>) : <p>Aún no se han configurado metas.</p>}</article><article><h3>Actividad reciente</h3><p><strong>Valoraciones:</strong> {selectedRecords.length}</p><p><strong>Última valoración:</strong> {selectedRecords[0] ? formatDate(selectedRecords[0].fecha) : 'Sin registros'}</p><p><strong>Citas asociadas:</strong> {patientAppointments.length}</p><p><strong>Próxima cita:</strong> {patientAppointments.find((appointment) => !['realizada', 'rechazada'].includes(appointment.status) && appointment.fecha >= todayLocal()) ? `${formatDate(patientAppointments.find((appointment) => !['realizada', 'rechazada'].includes(appointment.status) && appointment.fecha >= todayLocal()).fecha)} · ${patientAppointments.find((appointment) => !['realizada', 'rechazada'].includes(appointment.status) && appointment.fecha >= todayLocal()).hora}` : 'Sin cita pendiente'}</p></article></div></section>}

    {(isPatient || selectedPatient) && <section className="bmi-panel" aria-labelledby="bmi-title"><div className="appointment-section-heading"><div><p className="page-eyebrow">INDICADOR ANTROPOMÉTRICO</p><h2 id="bmi-title">Índice de Masa Corporal (IMC){clinicalPatientName ? ` · ${clinicalPatientName}` : ''}</h2><p>Se calcula con el peso y la estatura de cada valoración: peso (kg) ÷ estatura² (m).</p></div></div>{latestForAlerts && Number.isFinite(latestBmi) ? <><div className="bmi-current"><div><span>IMC más reciente</span><strong>{latestBmi.toFixed(1)}</strong><small>Valoración del {formatDate(latestForAlerts.fecha)}</small></div><div><span>Clasificación de referencia para adultos</span><strong>{bmiCategory}</strong><small>La interpretación clínica depende de edad y contexto individual.</small></div></div><div className="table-scroll"><table className="data-table"><thead><tr><th>Fecha</th><th>Peso</th><th>Estatura</th><th>IMC</th><th>Referencia adulta</th></tr></thead><tbody>{[...chronological].reverse().slice(0, 12).map((record) => { const bmi = Number(record.pesoKg) / (Number(record.estaturaCm) / 100) ** 2; const category = bmi < 18.5 ? 'Bajo peso' : bmi < 25 ? 'Peso normal' : bmi < 30 ? 'Sobrepeso' : 'Obesidad'; return <tr key={record.id}><td>{formatDate(record.fecha)}</td><td>{Number(record.pesoKg).toFixed(1)} kg</td><td>{Number(record.estaturaCm).toFixed(1)} cm</td><td>{Number.isFinite(bmi) ? bmi.toFixed(1) : '—'}</td><td>{Number.isFinite(bmi) ? category : '—'}</td></tr>; })}</tbody></table></div></> : <div className="followup-picker-empty">{canEdit ? 'Este paciente todavía no tiene una valoración con peso y estatura.' : 'Tu IMC aparecerá cuando tu nutriólogo registre peso y estatura.'}</div>}<p className="bmi-disclaimer">Las categorías son referencias generales para adultos; el IMC no es un diagnóstico y requiere interpretación profesional. En menores de edad se necesitan referencias por edad y sexo.</p></section>}

    {canEdit && <section className="followup-patient-picker" aria-labelledby="followup-patient-title">
      <div className="appointment-section-heading"><div><h2 id="followup-patient-title">Pacientes</h2><p>{isSuperuser ? 'Elige una cuenta para abrir su historial. Puedes ver los pacientes de todos los nutriólogos.' : 'Elige uno de tus pacientes asignados para ver su historial.'}</p></div></div>
      <label className="search-field followup-patient-search"><span className="sr-only">Buscar paciente</span><input value={patientSearch} onChange={(event) => setPatientSearch(event.target.value)} placeholder="Buscar paciente por nombre o correo" /></label>
      {loading ? <Loader message="Cargando pacientes…" compact /> : patients.length === 0
        ? <div className="followup-picker-empty">No tienes pacientes activos disponibles. Agrégalos desde la sección Usuarios.</div>
        : filteredPatients.length === 0
          ? <div className="followup-picker-empty">No hay pacientes que coincidan con la búsqueda.</div>
          : <div className="followup-patient-list">{filteredPatients.map((patient) => {
            const patientRecords = sortedRecords.filter((record) => record.patientId === patient.id);
            const active = selectedPatientId === patient.id;
            return <button className={`followup-patient-option${active ? ' followup-patient-selected' : ''}`} type="button" key={patient.id} aria-pressed={active} onClick={() => selectPatient(patient.id)}>
              <span className="followup-patient-avatar">{patient.name.slice(0, 1).toUpperCase()}</span>
              <span className="followup-patient-info"><strong>{patient.name}</strong><small>{patient.email}</small>{isSuperuser && <small>Nutriólogo: {patient.nutriologoName || 'Sin asignar'}</small>}</span>
              <span className="followup-patient-meta"><strong>{patientRecords.length}</strong><small>{patientRecords.length === 1 ? 'valoración' : 'valoraciones'}</small><small>{patientRecords[0] ? `Última: ${formatDate(patientRecords[0].fecha)}` : 'Sin seguimiento'}</small></span>
            </button>;
          })}</div>}
    </section>}

    <section className="clinical-history-panel" aria-labelledby="clinical-history-title">
      <div className="appointment-section-heading"><div><p className="page-eyebrow">EXPEDIENTE INDIVIDUAL</p><h2 id="clinical-history-title">Historial Clínico{clinicalPatientName ? ` · ${clinicalPatientName}` : ''}</h2><p>{canEdit ? 'Completa el expediente específico de este paciente. Él podrá consultarlo, pero no editarlo.' : 'Información clínica compartida por tu nutriólogo. Puedes consultarla, pero no modificarla.'}</p></div></div>
      {!clinicalPatientId && canEdit ? <div className="followup-picker-empty">Selecciona un paciente para consultar o completar su historial clínico.</div>
        : clinicalLoading ? <Loader message="Cargando historial clínico…" compact />
          : canEdit ? <form onSubmit={saveClinicalHistory}>
            <div className="clinical-history-fields">{clinicalFields.map(([key, label, help, example]) => <label className="form-field clinical-history-field" key={key}><span>{label}</span><small>{help}</small><textarea rows="3" maxLength="800" placeholder={example} value={clinicalForm[key] || ''} onChange={(event) => setClinicalForm((current) => ({ ...current, [key]: event.target.value }))} /></label>)}</div>
            <div className="clinical-custom-fields"><div className="clinical-custom-heading"><h3>Campos específicos del paciente</h3><small>{clinicalForm.camposPersonalizados.length}/8</small></div>
              {clinicalForm.camposPersonalizados.map((field, index) => <div className="clinical-custom-field" key={`${field.label}-${index}`}><label className="form-field"><span>Campo</span><input required maxLength="60" value={field.label} onChange={(event) => setClinicalForm((current) => ({ ...current, camposPersonalizados: current.camposPersonalizados.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item) }))} /></label><label className="form-field"><span>Información</span><textarea rows="2" maxLength="300" value={field.value} onChange={(event) => setClinicalForm((current) => ({ ...current, camposPersonalizados: current.camposPersonalizados.map((item, itemIndex) => itemIndex === index ? { ...item, value: event.target.value } : item) }))} /></label><button type="button" className="clinical-remove-field" onClick={() => setClinicalForm((current) => ({ ...current, camposPersonalizados: current.camposPersonalizados.filter((_, itemIndex) => itemIndex !== index) }))}>Quitar</button></div>)}
              {clinicalForm.camposPersonalizados.length < 8 && <div className="clinical-add-field"><input aria-label="Nombre del campo personalizado" maxLength="60" value={customFieldLabel} onChange={(event) => setCustomFieldLabel(event.target.value)} placeholder="Ej. Preferencias culturales" /><button type="button" onClick={addClinicalField} disabled={!customFieldLabel.trim()}>Agregar campo</button></div>}
            </div>
            <div className="appointment-form-actions"><button className="primary-button" type="submit" disabled={clinicalSaving}>{clinicalSaving ? 'Guardando…' : clinicalHistory ? 'Guardar cambios' : 'Guardar historial clínico'}</button></div>
            {clinicalHistory?.updatedAt && <p className="clinical-history-meta">Actualizada por {clinicalHistory.updatedBy || 'equipo clínico'} · {new Date(clinicalHistory.updatedAt).toLocaleString('es-MX')}</p>}
          </form>
          : clinicalHistory ? <>
            <div className="clinical-history-readonly">{clinicalFields.map(([key, label]) => clinicalHistory[key] ? <article key={key}><h3>{label}</h3><p>{clinicalHistory[key]}</p></article> : null)}{clinicalHistory.camposPersonalizados?.map((field, index) => <article key={`${field.label}-${index}`}><h3>{field.label}</h3><p>{field.value || 'Sin información registrada.'}</p></article>)}{!clinicalFields.some(([key]) => clinicalHistory[key]) && !clinicalHistory.camposPersonalizados?.length && <p>No hay información clínica registrada todavía.</p>}</div>
            {clinicalHistory.updatedAt && <p className="clinical-history-meta">Última actualización: {new Date(clinicalHistory.updatedAt).toLocaleString('es-MX')}</p>}
            {clinicalHistory.auditTrail?.length > 0 && <div className="clinical-audit"><h3>Actividad del expediente</h3><ul>{[...clinicalHistory.auditTrail].reverse().slice(0, 20).map((item, index) => <li key={`${item.changedAt}-${index}`}><span>{item.action === 'creacion' ? 'Creado' : 'Modificado'} por {item.changedBy}</span><time>{new Date(item.changedAt).toLocaleString('es-MX')}</time></li>)}</ul></div>}
            {canEdit && clinicalAccessLogs.length > 0 && <div className="clinical-audit"><h3>Accesos recientes al expediente</h3><ul>{clinicalAccessLogs.slice(0, 20).map((item, index) => <li key={`${item.id || item.accessedAt}-${index}`}><span>{item.accessedBy} · {item.accessorRole === 'superusuario' ? 'Superusuario' : item.accessorRole === 'administrador' ? 'Nutriólogo' : 'Paciente'} · {item.action === 'consulta' ? 'Consulta' : item.action}</span><time>{new Date(item.accessedAt).toLocaleString('es-MX')}</time></li>)}</ul></div>}
          </> : <div className="followup-picker-empty">Tu nutriólogo aún no ha completado tu historial clínico.</div>}
    </section>

    {canEdit && selectedPatient && <form className="data-card followup-form" onSubmit={createRecord}>
      <div className="appointment-section-heading"><div><p className="page-eyebrow">NUEVO REGISTRO</p><h2>Agregar valoración · {selectedPatient.name}</h2><p>Esta valoración se guardará únicamente en el historial de este paciente.</p></div></div>
      <div className="followup-form-grid">
        <label className="form-field"><span>Fecha de valoración</span><input type="date" max={todayLocal()} value={form.fecha} onChange={(event) => setForm({ ...form, fecha: event.target.value })} required /></label>
        <label className="form-field"><span>Peso (kg)</span><input type="number" min="20" max="350" step="0.1" value={form.pesoKg} onChange={(event) => setForm({ ...form, pesoKg: event.target.value })} required /></label>
        <label className="form-field"><span>Estatura (cm)</span><input type="number" min="80" max="250" step="0.1" value={form.estaturaCm} onChange={(event) => setForm({ ...form, estaturaCm: event.target.value })} required /></label>
        <label className="form-field"><span>Cintura (cm) · opcional</span><input type="number" min="30" max="220" step="0.1" value={form.cinturaCm} onChange={(event) => setForm({ ...form, cinturaCm: event.target.value })} /></label>
        <label className="form-field followup-observations"><span>Observaciones</span><textarea rows="3" maxLength="1200" value={form.observaciones} onChange={(event) => setForm({ ...form, observaciones: event.target.value })} placeholder="Notas de la valoración o acuerdos de seguimiento" /></label>
        {goalFields.slice(1).map(([key, label, min, max, step]) => <label className="form-field" key={key}><span>{label}</span><input type="number" min={min} max={max} step={step} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} /></label>)}
      </div>
      <div className="appointment-form-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar valoración'}</button></div>
    </form>}

    {canEdit && selectedPatient && <form className="data-card followup-form analytics-profile-form" onSubmit={saveProfile}>
      <div className="appointment-section-heading"><div><p className="page-eyebrow">DATOS PARA EL ANÁLISIS</p><h2>Edad y objetivos · {selectedPatient.name}</h2><p>Estos datos habilitan los indicadores de edad, peso objetivo y cumplimiento. Las metas son definidas por el profesional.</p></div></div>
      <div className="followup-form-grid">
        <label className="form-field"><span>Fecha de nacimiento</span><input type="date" max={todayLocal()} value={profile.fechaNacimiento} onChange={(event) => setProfile({ ...profile, fechaNacimiento: event.target.value })} /></label>
        {goalFields.map(([key, label, min, max, step]) => <label className="form-field" key={key}><span>{label}</span><input type="number" min={min} max={max} step={step} value={profile.objetivos[key] ?? ''} onChange={(event) => setProfile({ ...profile, objetivos: { ...profile.objetivos, [key]: event.target.value } })} /></label>)}
      </div>
      <div className="appointment-form-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar perfil y metas'}</button></div>
    </form>}

    <section className="followup-history">
      <div className="appointment-section-heading"><div><h2>{isPatient ? 'Mis valoraciones' : selectedPatient ? `Historial de ${selectedPatient.name}` : 'Historial del paciente seleccionado'}</h2>
        <p>{isPatient ? 'Solo tu equipo de atención puede modificar estas valoraciones.' : selectedPatient ? 'Aquí aparecen únicamente los registros asociados a esta cuenta.' : 'Selecciona un paciente de la lista para mostrar sus mediciones y observaciones.'}</p></div></div>
      {canEdit && selectedPatient && <div className="followup-record-tools"><label>Buscar registros<input value={recordSearch} onChange={(event) => setRecordSearch(event.target.value)} placeholder="Fecha, peso u observación" /></label><label>Desde<input type="date" value={recordFrom} onChange={(event) => setRecordFrom(event.target.value)} /></label><label>Hasta<input type="date" value={recordTo} onChange={(event) => setRecordTo(event.target.value)} /></label><button type="button" onClick={exportFollowupsCsv}>Exportar Excel (CSV)</button><button type="button" onClick={() => window.print()}>Imprimir / PDF</button></div>}
      {canEdit && selectedPatient && (recordFrom || recordTo) && <><p className="clinical-period-summary">Periodo: {visibleRecords.length} valoraciones entre {recordFrom || 'inicio'} y {recordTo || 'hoy'}.</p>{periodMetrics.length > 0 && <div className="table-scroll"><table className="data-table"><thead><tr><th>Indicador</th><th>Inicio</th><th>Final</th><th>Variación</th></tr></thead><tbody>{periodMetrics.map(([label, first, last]) => <tr key={label}><td>{label}</td><td>{Number.isFinite(Number(first)) ? Number(first).toFixed(1) : '—'}</td><td>{Number.isFinite(Number(last)) ? Number(last).toFixed(1) : '—'}</td><td>{Number.isFinite(Number(first)) && Number.isFinite(Number(last)) ? (Number(last) - Number(first)).toFixed(1) : '—'}</td></tr>)}</tbody></table></div>}</>}
      {loading ? <Loader message="Cargando seguimiento…" compact /> : !isPatient && !selectedPatient
        ? <div className="data-card appointment-empty">Selecciona un paciente para consultar su historial.</div>
        : visibleRecords.length === 0
          ? <div className="data-card appointment-empty">{selectedRecords.length ? 'No hay valoraciones que coincidan con esos filtros.' : isPatient ? 'Aún no tienes valoraciones registradas.' : 'Este paciente todavía no tiene valoraciones.'}</div>
          : <div className="followup-records">{visibleRecords.map((record) => <article className="data-card followup-record" key={record.id}>
            <div className="followup-record-heading"><div><p className="page-eyebrow">{formatDate(record.fecha)}</p><h3>{isPatient ? 'Tu valoración' : selectedPatient.name}</h3>{!isPatient && <small>{selectedPatient.email}</small>}</div>
              {canEdit && <div className="followup-record-actions"><button type="button" onClick={() => setEditing({ ...record, cinturaCm: record.cinturaCm ?? '', observaciones: record.observaciones || '' })}>Editar</button>{isSuperuser && <button className="followup-delete" type="button" onClick={() => deleteRecord(record)}>Eliminar</button>}</div>}
            </div>
            <dl className="followup-measures"><div><dt>Peso</dt><dd>{record.pesoKg} kg</dd></div><div><dt>Estatura</dt><dd>{record.estaturaCm} cm</dd></div><div><dt>Cintura</dt><dd>{record.cinturaCm == null ? 'Sin registro' : `${record.cinturaCm} cm`}</dd></div></dl>
            {record.observaciones && <p className="followup-notes"><strong>Observaciones:</strong> {record.observaciones}</p>}
            {!isPatient && <p className="followup-authorship">Registrado por {record.creadoPor || 'equipo Vitta'}</p>}
          </article>)}</div>}
    </section>
    {editing && <RecordEditor title="Editar valoración" fields={editFields} initialValues={editing} onCancel={() => setEditing(null)} onSave={saveRecord} />}
  </section>;
}

export default Seguimiento;
