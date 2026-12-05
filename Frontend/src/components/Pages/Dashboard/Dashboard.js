import React, { useCallback, useEffect, useState } from 'react';
import { ArcElement, BarElement, CategoryScale, Chart as ChartJS, Filler, Legend, LinearScale, LineElement, PointElement, RadialLinearScale, Tooltip } from 'chart.js';
import { Bar, Doughnut, Line, Radar } from 'react-chartjs-2';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../App';
import { authApi } from '../../../authApi';
import Loader from '../../Loaders/Loaders';
import './Dashboard.css';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, LineElement, PointElement, RadialLinearScale, Filler, Tooltip, Legend);

const chartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' }, tooltip: { enabled: true } } };
const statusLabels = { realizada: 'Realizadas', pendiente: 'Pendientes', rechazada: 'Canceladas' };
const statusColors = ['#4F8060', '#D9A441', '#B65A4A'];

function AppointmentStatusChart({ states, title = 'Estado de las consultas', description = 'Distribución de las citas según su estado.' }) {
  const total = states.reduce((sum, item) => sum + item.count, 0);
  const options = { ...chartOptions, plugins: { ...chartOptions.plugins, tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw} (${total ? (ctx.raw * 100 / total).toFixed(1) : 0}%)` } } } };
  return <article className="nutrition-chart-card"><h2>{title}</h2><p>{description}</p><div className="analytics-chart"><Doughnut data={{ labels: states.map((item) => statusLabels[item.status]), datasets: [{ data: states.map((item) => item.count), backgroundColor: statusColors }] }} options={options} /></div>{!total && <p className="analytics-empty-chart">Todas las categorías están en 0. El gráfico se actualizará al registrar citas.</p>}</article>;
}

function PortfolioRadarChart({ radar, title = 'Cumplimiento nutricional de pacientes', description = 'Promedio de cumplimiento de las metas entre pacientes con medición y objetivo registrados.' }) {
  const indicators = radar?.indicators || [];
  const hasData = indicators.some((item) => Number.isFinite(item.compliance));
  const max = Math.ceil(Math.max(100, ...indicators.map((item) => item.compliance).filter(Number.isFinite)) / 50) * 50;
  return <article className="nutrition-chart-card"><h2>{title}</h2><p>{description}</p><div className="analytics-chart"><Radar data={{ labels: indicators.map((item) => item.label), datasets: [{ label: 'Cumplimiento promedio (%)', data: indicators.map((item) => Number.isFinite(item.compliance) ? item.compliance : 0), backgroundColor: 'rgba(79,128,96,.2)', borderColor: '#4F8060', pointRadius: 3 }, { label: 'Meta (100%)', data: indicators.map(() => hasData ? 100 : 0), backgroundColor: 'rgba(217,164,65,.08)', borderColor: '#D9A441', pointRadius: 2 }] }} options={{ ...chartOptions, scales: { r: { min: 0, max, ticks: { callback: (value) => `${value}%` } } } }} /></div>{hasData ? <p className="analytics-note">Promedio: {radar.averageCompliance}% · Varianza: {radar.variance ?? '—'} · Desviación estándar: {radar.stdDev ?? '—'} · Mayor: {radar.highest ? `${radar.highest.label} (${radar.highest.compliance}%)` : '—'} · Menor: {radar.lowest ? `${radar.lowest.label} (${radar.lowest.compliance}%)` : '—'}</p> : <p className="analytics-empty-chart">Cumplimientos en 0 hasta registrar mediciones y metas.</p>}</article>;
}

function SectionGuide({ role }) {
  const sections = role === 'superusuario' ? [
    ['Usuarios', 'Crea nutriólogos y pacientes, asigna cada paciente a su responsable y administra cuentas y roles.'],
    ['Citas', 'El nutriólogo registra fecha, hora y motivo para pacientes asignados. El paciente consulta las citas desde su propia cuenta.'],
    ['Seguimiento', 'Consulta y administra mediciones nutricionales de todos los pacientes; cada registro queda asociado a su responsable.'],
    ['Planes alimenticios', 'Consulta, edita o elimina los planes de cualquier paciente y revisa sus registros de apego.'],
    ['Reportes', 'Resume citas programadas, próximas y pacientes que todavía no tienen una. Los datos provienen de la agenda.'],
    ['Configuración', 'El administrador consulta los datos del negocio; el superusuario puede modificarlos y guardar cambios.'],
    ['Perfil', 'Cada persona consulta su cuenta y cierra sesión desde el menú de perfil. El rol define sus permisos.'],
    ['Dashboard', 'Concentra las cifras generales. Usa Usuarios para administrar cuentas y Citas para revisar la agenda.'],
  ] : role === 'administrador' ? [
    ['Usuarios', 'Agrega o elimina pacientes bajo tu atención. Los pacientes que registres quedan vinculados automáticamente a tu cuenta.'],
    ['Citas', 'Programa una cita para uno de tus pacientes indicando fecha, hora y motivo. El paciente la verá al iniciar sesión.'],
    ['Seguimiento', 'Registra y actualiza mediciones de tus pacientes asignados. Cada paciente solo puede consultar sus propios registros.'],
    ['Planes alimenticios', 'Crea y actualiza planes para tus pacientes asignados; revisa cómo reportan su apego.'],
    ['Reportes', 'Consulta el resumen de citas y pacientes que aún no tienen una cita programada.'],
    ['Configuración', 'Consulta los datos del negocio; solo el superusuario puede cambiarlos.'],
    ['Perfil', 'Revisa tu cuenta y cierra sesión desde el menú de perfil.'],
    ['Dashboard', 'Consulta estadísticas calculadas con tus pacientes asignados y sus seguimientos registrados.'],
  ] : [
    ['Mis citas', 'Consulta las citas que tu nutriólogo programó. Si todavía no hay ninguna, aquí aparecerá “Sin citas”.'],
    ['Seguimiento', 'Consulta tus mediciones y observaciones registradas por tu nutriólogo. Solo tu equipo de atención puede modificarlas.'],
    ['Mi plan alimenticio', 'Consulta las comidas e indicaciones de tu nutriólogo y registra tu apego diario. Solo tú ves tus registros.'],
    ['Perfil', 'Consulta tu cuenta y cierra sesión desde el menú de perfil.'],
    ['Dashboard', 'Consulta exclusivamente tus mediciones y metas nutricionales registradas por tu nutriólogo.'],
  ];
  return <section className="dashboard-guide">
    <div className="dashboard-guide-heading"><div><p className="page-eyebrow">GUÍA RÁPIDA</p><h2>Cómo funciona cada sección</h2><p>Qué puedes hacer en cada área y cómo se relaciona con tu rol.</p></div></div>
    <div className="dashboard-guide-grid">{sections.map(([title, description], index) => <article key={title}><span className="guide-number">{String(index + 1).padStart(2, '0')}</span><h3>{title}</h3><p>{description}</p></article>)}</div>
  </section>;
}

function useAnalytics(patientId) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback((quiet = false) => {
    if (!quiet) { setError(''); setLoading(true); }
    const token = window.localStorage.getItem('la-nutria-token');
    return authApi.analytics(token, patientId)
      .then(({ analytics: result }) => setAnalytics(result))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, [patientId]);
  useEffect(() => {
    load();
    const refreshQuietly = () => load(true);
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') refreshQuietly(); }, 5000);
    window.addEventListener('vitta:analytics-updated', refreshQuietly);
    window.addEventListener('focus', refreshQuietly);
    return () => { window.clearInterval(timer); window.removeEventListener('vitta:analytics-updated', refreshQuietly); window.removeEventListener('focus', refreshQuietly); };
  }, [load]);
  return { analytics, loading, error };
}

function StatCards({ items }) {
  return <div className="superuser-stats-grid">{items.map(([label, value, note]) => <article className="superuser-stat-card" key={label}><span>{label}</span><strong>{value == null ? 'Sin datos' : value}</strong><small>{note}</small></article>)}</div>;
}

function SuperuserDashboard() {
  const { analytics: data, loading, error } = useAnalytics();
  const view = data;
  const states = view?.appointmentStates || [];
  const months = view?.monthlyCompleted || [];
  const summaries = view?.monthlySummary;
  const cards = view?.cards;

  return <div className="dashboard-container superuser-dashboard">
    <header className="dashboard-heading"><div><p className="page-eyebrow">VISTA GENERAL</p><h1 className="dashboard-title">Panel del superusuario</h1><p className="dashboard-intro">Análisis del sistema con datos actuales de MongoDB.</p></div></header>
    {error && <p className="data-error" role="alert">{error}</p>}
    {loading ? <Loader message="Cargando estadísticas…" compact /> : view && <>
      <StatCards items={[
        ['Pacientes registrados', cards.patients, 'Todas las cuentas de paciente'], ['Nutriólogos registrados', cards.nutritionists, 'Cuentas con rol nutriólogo'],
        ['Pacientes activos', cards.activePatients, `${cards.inactivePatients} inactivos`], ['Consultas realizadas este mes', cards.completedThisMonth, 'Citas marcadas como realizadas'],
        ['Promedio de pacientes por nutriólogo', cards.averagePatientsPerNutritionist, 'Pacientes registrados ÷ nutriólogos'],
      ]} />
      <div className="analytics-grid">
        <AppointmentStatusChart states={states} description="Distribución sobre las citas registradas. Las citas aceptadas se muestran como pendientes de realización." />
        <article className="nutrition-chart-card"><h2>Consultas realizadas por mes</h2><p>Últimos 12 meses; una tendencia requiere citas marcadas como realizadas.</p><div className="analytics-chart"><Line data={{ labels: months.map((item) => item.label), datasets: [{ label: 'Consultas', data: months.map((item) => item.count), borderColor: '#4F8060', backgroundColor: '#4F8060', pointRadius: 4, tension: 0.2 }] }} options={chartOptions} /></div><p className="analytics-note">Promedio mensual: {summaries?.average ?? 'Sin datos'} · Variación reciente: {summaries?.absoluteChange ?? '—'} ({summaries?.percentChange == null ? '—' : `${summaries.percentChange}%`}) · Mayor: {summaries?.highest?.month || '—'} · Menor: {summaries?.lowest?.month || '—'}</p></article>
        <PortfolioRadarChart radar={view?.radar} title="Indicadores de bienestar de pacientes" description="Cumplimiento promedio de hidratación, proteína, fibra, actividad, descanso y adherencia respecto a las metas registradas." />
      </div>
    </>}
    <SectionGuide role="superusuario" />
  </div>;
}

function NutritionDashboard({ role }) {
  const isPatient = role === 'usuario';
  const [patientId, setPatientId] = React.useState('');
  const [periodStart, setPeriodStart] = React.useState('');
  const [periodEnd, setPeriodEnd] = React.useState('');
  const { analytics: actualData, loading, error } = useAnalytics(patientId || undefined);
  const data = actualData;
  useEffect(() => { if (!isPatient && !patientId && data?.patients?.length) setPatientId(data.patients[0].id); }, [data, isPatient, patientId]);
  const trend = data?.weightTrend;
  const periodRecords = (trend?.records || []).filter((record) => (!periodStart || record.date >= periodStart) && (!periodEnd || record.date <= periodEnd));
  const orderedPeriodRecords = [...periodRecords].sort((a, b) => a.date.localeCompare(b.date));
  const periodFirst = orderedPeriodRecords[0];
  const periodLast = orderedPeriodRecords.at(-1);
  const patientPeriodMetrics = periodFirst && periodLast ? [
    ['Peso', 'weightKg', 'kg'], ['IMC', 'bmi', ''], ['Hidratación', 'hidratacionLitros', ' L'], ['Proteína', 'proteinaGr', ' g'], ['Fibra', 'fibraGr', ' g'], ['Actividad física', 'actividadMinutos', ' min'], ['Descanso', 'descansoHoras', ' h'], ['Adherencia', 'adherenciaPorcentaje', '%'],
  ].map(([label, key, unit]) => {
    const getValue = (record) => key === 'bmi' ? record.heightCm ? record.weightKg / (record.heightCm / 100) ** 2 : null : record[key];
    return { label, unit, initial: getValue(periodFirst), latest: getValue(periodLast) };
  }) : [];
  const histogram = data?.histogram;
  const bmi = data?.bmi || [];
  const radar = data?.radar;
  const hasRadarData = Boolean(radar?.indicators.some((item) => Number.isFinite(item.compliance)));
  const radarMax = Math.ceil(Math.max(100, ...(radar?.indicators.map((item) => item.compliance).filter(Number.isFinite) || [100])) / 50) * 50;
  const weightChartOptions = { ...chartOptions, plugins: { ...chartOptions.plugins, tooltip: { enabled: Boolean(trend?.records.length), callbacks: { label: (context) => { const point = trend?.records[context.dataIndex]; return context.datasetIndex === 0 ? `Peso: ${context.raw} kg · variación: ${point?.changeKg ?? '—'} kg (${point?.changePercent ?? '—'}%)` : `Objetivo: ${context.raw} kg`; } } } } };

  return <div className="dashboard-container">
    <header className="dashboard-heading"><div><p className="page-eyebrow">{isPatient ? 'MI ESPACIO' : 'RESUMEN DE ATENCIÓN'}</p><h1 className="dashboard-title">{isPatient ? 'Mi nutrición' : 'Panel del nutriólogo'}</h1><p className="dashboard-intro">{isPatient ? 'Consulta tus citas y valoraciones registradas.' : 'Actividad de tus pacientes, agenda y seguimiento.'}</p></div></header>
    {error && <p className="data-error" role="alert">{error}</p>}
    {loading ? <Loader message="Cargando análisis…" compact /> : data && isPatient ? <>
      <StatCards items={[
        ['Peso inicial', data.cards.initialWeightKg == null ? null : `${data.cards.initialWeightKg} kg`, 'Primera valoración registrada'], ['Peso actual', data.cards.currentWeightKg == null ? null : `${data.cards.currentWeightKg} kg`, 'Valoración más reciente'], ['Peso objetivo', data.cards.goalWeightKg == null ? null : `${data.cards.goalWeightKg} kg`, 'Meta establecida por tu nutriólogo'], ['IMC actual', data.cards.bmi, 'Calculado con peso y estatura recientes'], ['Variación absoluta', data.cards.absoluteChangeKg == null ? null : `${data.cards.absoluteChangeKg} kg`, 'Peso actual menos peso inicial'], ['Variación porcentual', data.cards.percentChange == null ? null : `${data.cards.percentChange}%`, 'Respecto al peso inicial'], ['Avance hacia objetivo', data.cards.goalProgressPercent == null ? null : `${data.cards.goalProgressPercent}%`, 'Puede superar 100% si la meta fue rebasada'],
      ]} />
      {isPatient && <section className="patient-period-card"><div><h2>Comparar mi progreso</h2><p>Compara tus primeras y últimas mediciones dentro del periodo seleccionado.</p></div><div className="patient-period-controls"><label>Desde<input type="date" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} /></label><label>Hasta<input type="date" value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} /></label></div>{patientPeriodMetrics.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Indicador</th><th>Inicio del periodo</th><th>Último registro</th><th>Variación</th></tr></thead><tbody>{patientPeriodMetrics.map((metric) => <tr key={metric.label}><td>{metric.label}</td><td>{Number.isFinite(metric.initial) ? `${metric.initial.toFixed(1)}${metric.unit}` : '—'}</td><td>{Number.isFinite(metric.latest) ? `${metric.latest.toFixed(1)}${metric.unit}` : '—'}</td><td>{Number.isFinite(metric.initial) && Number.isFinite(metric.latest) ? `${(metric.latest - metric.initial).toFixed(1)}${metric.unit}` : '—'}</td></tr>)}</tbody></table></div> : <p className="analytics-empty-chart">Selecciona un periodo con al menos una valoración para comparar tus indicadores.</p>}</section>}
      <div className="analytics-grid"><article className="nutrition-chart-card analytics-wide"><h2>Evolución de peso</h2><p>Peso registrado y meta definida por tu nutriólogo; cada punto incluye la variación frente a la consulta anterior.</p><div className="analytics-chart"><Line data={{ labels: trend?.records.length ? trend.records.map((item) => item.date) : ['Sin registros'], datasets: [{ label: 'Peso (kg)', data: trend?.records.length ? trend.records.map((item) => item.weightKg) : [0], borderColor: '#4F8060', backgroundColor: '#4F8060', pointRadius: 4, tension: 0.2 }, ...(trend?.goalKg == null ? [] : [{ label: 'Peso objetivo (kg)', data: trend.records.length ? trend.records.map(() => trend.goalKg) : [0], borderColor: '#D9A441', borderDash: [6, 5], pointRadius: 0 }])] }} options={weightChartOptions} /></div>{!trend?.records.length && <p className="analytics-empty-chart">Peso en 0 hasta registrar la primera valoración.</p>}<p className="analytics-note">Distancia a la meta: {trend?.goalDistanceKg == null ? 'sin meta' : `${trend.goalDistanceKg} kg`} · Correlación peso/orden de consulta: {trend?.regression?.correlation ?? 'datos insuficientes'} · Regresión: {trend?.regression?.slopePerRecord ?? '—'} kg por consulta</p></article>
      <AppointmentStatusChart states={data?.appointmentStates || []} title="Estado de mis citas" description="Distribución de tus citas entre realizadas, pendientes y canceladas." />
      <article className="nutrition-chart-card"><h2>Indicadores de bienestar</h2><p>Comparación normalizada con tus metas; sin registros o sin objetivo se muestra como dato pendiente.</p><div className="analytics-chart"><Radar data={{ labels: radar?.indicators.map((item) => item.label) || [], datasets: [{ label: 'Tu cumplimiento (%)', data: radar?.indicators.map((item) => Number.isFinite(item.compliance) ? item.compliance : 0) || [], backgroundColor: 'rgba(79,128,96,.2)', borderColor: '#4F8060', pointRadius: 3 }, { label: 'Meta (100%)', data: radar?.indicators.map(() => hasRadarData ? 100 : 0) || [], backgroundColor: 'rgba(217,164,65,.08)', borderColor: '#D9A441', pointRadius: 2 }] }} options={{ ...chartOptions, scales: { r: { min: 0, max: radarMax, ticks: { callback: (value) => `${value}%` } } } }} /></div>{!hasRadarData && <p className="analytics-empty-chart">Indicadores en 0 hasta registrar mediciones y metas.</p>}<p className="analytics-note">Cumplimiento promedio: {radar?.averageCompliance == null ? 'Sin datos' : `${radar.averageCompliance}%`} · Varianza: {radar?.variance ?? '—'} · Desviación estándar: {radar?.stdDev ?? '—'} · Mayor: {radar?.highest ? `${radar.highest.label} (${radar.highest.compliance}%)` : '—'} · Menor: {radar?.lowest ? `${radar.lowest.label} (${radar.lowest.compliance}%)` : '—'}</p><div className="table-scroll"><table className="data-table"><thead><tr><th>Indicador</th><th>Real</th><th>Meta</th><th>Cumplimiento</th><th>Brecha</th></tr></thead><tbody>{radar?.indicators.map((item) => <tr key={item.key}><td>{item.label}</td><td>{item.value == null ? '—' : `${item.value}${item.unit}`}</td><td>{item.goal == null ? '—' : `${item.goal}${item.unit}`}</td><td>{item.compliance == null ? '—' : `${item.compliance}%`}</td><td>{item.gap == null ? '—' : `${item.gap}%`}</td></tr>)}</tbody></table></div></article></div>
    </> : data && <>
      <StatCards items={[
        ['Pacientes asignados', data.cards.patients, 'Cuentas activas bajo tu atención'], ['Pacientes activos', data.cards.activePatients, 'De tus pacientes asignados'], ['Edad promedio', data.cards.averageAge == null ? null : `${data.cards.averageAge} años`, 'Solo pacientes con fecha de nacimiento'], ['Peso promedio', data.cards.averageWeightKg == null ? null : `${data.cards.averageWeightKg} kg`, 'Último peso disponible por paciente'], ['Consultas realizadas este mes', data.cards.completedThisMonth, 'Citas marcadas como realizadas'],
      ]} />
      <div className="analytics-toolbar"><label>Paciente para evolución<select value={patientId} onChange={(event) => setPatientId(event.target.value)}><option value="">Selecciona un paciente</option>{data.patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select></label></div>
      <div className="analytics-grid"><article className="nutrition-chart-card"><h2>Distribución de IMC en adultos</h2><p>Se utiliza la valoración más reciente de pacientes de 18 años o más.</p><div className="analytics-chart"><Doughnut data={{ labels: ['Bajo peso', 'Peso normal', 'Sobrepeso', 'Obesidad'], datasets: [{ data: bmi.map((item) => item.count), backgroundColor: ['#5B8DB8', '#4F8060', '#D9A441', '#B65A4A'] }] }} options={{ ...chartOptions, plugins: { ...chartOptions.plugins, tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw} (${bmi[ctx.dataIndex]?.percent || 0}%)` } } } }} /></div><p className="analytics-note">Pacientes adultos con peso y estatura: {data.bmiObservations}. Clasificación basada en IMC calculado.</p></article>
      <PortfolioRadarChart radar={data.radar} title="Cumplimiento nutricional de mis pacientes" description="Promedio de sus registros más recientes comparados con los objetivos que les asignaste." />
      <article className="nutrition-chart-card"><h2>Distribución de peso</h2><p>Un último registro de peso por paciente; intervalos calculados con la regla de Sturges.</p><div className="analytics-chart"><Bar data={{ labels: histogram?.bins.length ? histogram.bins.map((bin) => bin.label) : ['Sin registros'], datasets: [{ label: 'Frecuencia absoluta', data: histogram?.bins.length ? histogram.bins.map((bin) => bin.absolute) : [0], backgroundColor: '#77A681', categoryPercentage: 1, barPercentage: 1, borderRadius: 0 }] }} options={{ ...chartOptions, scales: { x: { ...chartOptions.scales?.x, stacked: false }, y: { beginAtZero: true, ticks: { precision: 0 } } }, plugins: { ...chartOptions.plugins, tooltip: { enabled: Boolean(histogram?.n), callbacks: { label: (ctx) => { const bin = histogram?.bins[ctx.dataIndex]; return `Frecuencia: ${bin?.absolute}; relativa: ${(100 * (bin?.relative || 0)).toFixed(1)}%; acumulada: ${bin?.cumulative}; ${bin?.percent?.toFixed(1)}%`; } } } } }} /></div>{!histogram?.n && <p className="analytics-empty-chart">Frecuencia en 0 hasta registrar pesos.</p>}<div className="table-scroll"><table className="data-table"><thead><tr><th>Intervalo (kg)</th><th>f</th><th>fr</th><th>F acumulada</th><th>%</th></tr></thead><tbody>{histogram?.bins.map((bin) => <tr key={bin.label}><td>{bin.label}</td><td>{bin.absolute}</td><td>{bin.relative.toFixed(3)}</td><td>{bin.cumulative}</td><td>{bin.percent.toFixed(1)}%</td></tr>)}</tbody></table></div><p className="analytics-note">N={histogram?.n}; mín={histogram?.min ?? '—'} kg; máx={histogram?.max ?? '—'} kg; rango={histogram?.range ?? '—'}; k={histogram?.binsCount}; amplitud={histogram?.width ?? '—'} kg; media={histogram?.mean ?? '—'}; mediana={histogram?.median ?? '—'}; varianza={histogram?.variance ?? '—'}; desviación={histogram?.stdDev ?? '—'}; intervalo modal={histogram?.modeInterval || '—'}.</p></article>
      <article className="nutrition-chart-card analytics-wide"><h2>Evolución del peso {trend?.patientName ? `· ${trend.patientName}` : ''}</h2><p>Registro antropométrico y peso objetivo por valoración seleccionada.</p><div className="analytics-chart"><Line data={{ labels: trend?.records.length ? trend.records.map((item) => item.date) : ['Sin registros'], datasets: [{ label: 'Peso (kg)', data: trend?.records.length ? trend.records.map((item) => item.weightKg) : [0], borderColor: '#4F8060', backgroundColor: '#4F8060', pointRadius: 4, tension: 0.2 }, ...(trend?.goalKg == null ? [] : [{ label: 'Objetivo (kg)', data: trend.records.length ? trend.records.map(() => trend.goalKg) : [0], borderColor: '#D9A441', borderDash: [6, 5], pointRadius: 0 }])] }} options={weightChartOptions} /></div>{!trend?.records.length && <p className="analytics-empty-chart">Peso en 0 hasta registrar la primera valoración.</p>}<p className="analytics-note">Promedio {trend?.averageKg ?? '—'} kg · cambio {trend?.absoluteChangeKg ?? '—'} kg ({trend?.percentChange == null ? '—' : `${trend.percentChange}%`}) · avance {trend?.goalProgressPercent == null ? 'sin meta' : `${trend.goalProgressPercent}%`} · distancia {trend?.goalDistanceKg == null ? '—' : `${trend.goalDistanceKg} kg`} · correlación {trend?.regression?.correlation ?? '—'} · pendiente de regresión {trend?.regression?.slopePerRecord ?? '—'} kg/consulta.</p>{trend?.records?.length > 0 && <div className="table-scroll"><table className="data-table"><thead><tr><th>Fecha</th><th>Peso</th><th>Variación</th><th>Variación %</th></tr></thead><tbody>{trend.records.map((item) => <tr key={item.date}><td>{item.date}</td><td>{item.weightKg} kg</td><td>{item.changeKg == null ? '—' : `${item.changeKg} kg`}</td><td>{item.changePercent == null ? '—' : `${item.changePercent}%`}</td></tr>)}</tbody></table></div>}</article></div>
    </>}
    <div className="dashboard-shortcuts"><Link to={isPatient ? '/Citas' : '/Usuarios'}>{isPatient ? 'Ver mis citas' : 'Administrar pacientes'}</Link><Link to="/Seguimiento">{isPatient ? 'Consultar seguimiento' : 'Registrar seguimiento'}</Link>{!isPatient && <Link to="/Citas">Abrir agenda</Link>}</div>
    <SectionGuide role={role} />
  </div>;
}

function Dashboard() {
  const { user } = useAuth();
  return user?.role === 'superusuario' ? <SuperuserDashboard /> : <NutritionDashboard role={user?.role} />;
}

export default Dashboard;
