const round = (value, digits = 2) => Number.isFinite(value) ? Number(value.toFixed(digits)) : null;
const mean = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const median = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const populationVariance = (values) => {
  const average = mean(values);
  return average == null ? null : values.reduce((sum, value) => sum + (value - average) ** 2, 0) / values.length;
};
const ageOn = (birthDate, at = new Date()) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate || '')) return null;
  const [year, month, day] = birthDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || date > at) return null;
  let age = at.getUTCFullYear() - year;
  if (at.getUTCMonth() + 1 < month || (at.getUTCMonth() + 1 === month && at.getUTCDate() < day)) age -= 1;
  return age;
};
const latestByPatient = (records) => {
  const latest = new Map();
  [...records].sort((a, b) => `${a.fecha}|${a.createdAt || ''}`.localeCompare(`${b.fecha}|${b.createdAt || ''}`)).forEach((record) => latest.set(record.patientId, record));
  return latest;
};
const portfolioRadar = (patients, followups) => {
  const latest = latestByPatient(followups);
  const definitions = [ ['Hidratación', 'hidratacionLitros', ' L'], ['Proteína', 'proteinaGr', ' g'], ['Fibra', 'fibraGr', ' g'], ['Actividad física', 'actividadMinutos', ' min'], ['Descanso', 'descansoHoras', ' h'], ['Adherencia', 'adherenciaPorcentaje', '%'] ];
  const indicators = definitions.map(([label, key, unit]) => {
    const observations = patients.map((patient) => {
      const record = latest.get(patient._id.toString());
      const rawValue = record?.[key];
      const value = rawValue == null || rawValue === '' ? NaN : Number(rawValue);
      const goal = Number(patient.objetivos?.[key]);
      return Number.isFinite(value) && Number.isFinite(goal) && goal > 0 ? { value, goal, compliance: value * 100 / goal } : null;
    }).filter(Boolean);
    const compliance = mean(observations.map((item) => item.compliance));
    return { label, key, unit, value: round(mean(observations.map((item) => item.value))), goal: round(mean(observations.map((item) => item.goal))), compliance: round(compliance), gap: compliance == null ? null : round(100 - compliance), sampleSize: observations.length };
  });
  const values = indicators.map((item) => item.compliance).filter(Number.isFinite);
  const ranked = indicators.filter((item) => item.compliance != null).sort((a, b) => a.compliance - b.compliance);
  const variance = populationVariance(values);
  return { indicators, averageCompliance: round(mean(values)), variance: round(variance), stdDev: variance == null ? null : round(Math.sqrt(variance)), highest: ranked.at(-1) ? { label: ranked.at(-1).label, compliance: ranked.at(-1).compliance } : null, lowest: ranked[0] ? { label: ranked[0].label, compliance: ranked[0].compliance } : null };
};
const describeWeights = (weights) => {
  const n = weights.length;
  if (!n) return { n: 0, min: null, max: null, range: null, binsCount: 0, width: null, mean: null, median: null, variance: null, stdDev: null, modeInterval: null, bins: [] };
  const min = Math.min(...weights); const max = Math.max(...weights); const range = max - min;
  const binsCount = n === 1 || range === 0 ? 1 : Math.ceil(1 + 3.322 * Math.log10(n));
  const width = range === 0 ? 0 : range / binsCount;
  const bins = Array.from({ length: binsCount }, (_, index) => {
    const start = min + index * width; const end = index === binsCount - 1 ? max : min + (index + 1) * width;
    const count = weights.filter((weight) => index === binsCount - 1 ? weight >= start && weight <= end : weight >= start && weight < end).length;
    return { label: width === 0 ? `${round(min)} kg` : `${round(start)}–${round(end)} kg`, from: round(start), to: round(end), absolute: count, relative: count / n, cumulative: 0, percent: count * 100 / n };
  });
  bins.reduce((total, bin) => { bin.cumulative = total + bin.absolute; return bin.cumulative; }, 0);
  const modal = [...bins].sort((a, b) => b.absolute - a.absolute)[0];
  return { n, min: round(min), max: round(max), range: round(range), binsCount, width: round(width), mean: round(mean(weights)), median: round(median(weights)), variance: round(populationVariance(weights)), stdDev: round(Math.sqrt(populationVariance(weights))), modeInterval: modal?.label || null, bins };
};
const trend = (records, goal) => {
  const ordered = [...records].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const weights = ordered.map((record) => Number(record.pesoKg)).filter(Number.isFinite);
  const first = weights[0] ?? null; const last = weights.at(-1) ?? null;
  const indicatorKeys = ['hidratacionLitros', 'proteinaGr', 'fibraGr', 'actividadMinutos', 'descansoHoras', 'adherenciaPorcentaje'];
  const absolute = first != null && last != null ? last - first : null;
  return {
    records: ordered.map((record, index) => { const value = Number(record.pesoKg); const previous = index ? Number(ordered[index - 1].pesoKg) : null; const delta = previous != null ? value - previous : null; return { date: record.fecha, weightKg: value, heightCm: Number(record.estaturaCm) || null, ...Object.fromEntries(indicatorKeys.map((key) => [key, record[key] == null || record[key] === '' ? null : Number(record[key])])), goalKg: Number.isFinite(Number(goal)) ? Number(goal) : null, changeKg: round(delta), changePercent: previous ? round(delta * 100 / previous) : null }; }),
    averageKg: round(mean(weights)), initialKg: first, currentKg: last, goalKg: Number.isFinite(Number(goal)) ? Number(goal) : null,
    absoluteChangeKg: round(absolute), percentChange: first ? round(absolute * 100 / first) : null,
    goalProgressPercent: first != null && last != null && Number.isFinite(Number(goal)) && Number(goal) !== first ? round((last - first) * 100 / (Number(goal) - first)) : null,
    goalDistanceKg: last != null && Number.isFinite(Number(goal)) ? round(Math.abs(Number(goal) - last)) : null,
    regression: null,
  };
};
const linearRegression = (values) => {
  if (values.length < 2) return null;
  const xs = values.map((_, index) => index); const mx = mean(xs); const my = mean(values);
  const numerator = xs.reduce((sum, x, i) => sum + (x - mx) * (values[i] - my), 0);
  const denominator = xs.reduce((sum, x) => sum + (x - mx) ** 2, 0);
  const slope = denominator ? numerator / denominator : 0;
  const rDenominator = Math.sqrt(xs.reduce((sum, x) => sum + (x - mx) ** 2, 0) * values.reduce((sum, y) => sum + (y - my) ** 2, 0));
  return { slopePerRecord: round(slope), intercept: round(my - slope * mx), correlation: rDenominator ? round(numerator / rDenominator, 4) : null, rSquared: rDenominator ? round((numerator / rDenominator) ** 2, 4) : null };
};
const monthsRange = (months = 12, now = new Date()) => Array.from({ length: months }, (_, index) => {
  const date = new Date(now.getFullYear(), now.getMonth() - months + index + 1, 1);
  return { key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`, label: date.toLocaleDateString('es-MX', { month: 'short', year: '2-digit' }) };
});
const buildAnalytics = ({ role, user, users = [], appointments = [], followups = [], patientId, now = new Date() }) => {
  const patientRecords = (id) => followups.filter((record) => record.patientId === id);
  if (role === 'superusuario') {
    const patients = users.filter((account) => account.role === 'usuario');
    const nutritionists = users.filter((account) => account.role === 'administrador');
    const activePatients = patients.filter((account) => account.active !== false).length;
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const months = monthsRange(12, now);
    const counts = months.map(({ key }) => appointments.filter((appointment) => appointment.status === 'realizada' && appointment.fecha?.startsWith(key)).length);
    const highest = counts.length ? Math.max(...counts) : 0; const lowest = counts.length ? Math.min(...counts) : 0;
    const highIndex = counts.indexOf(highest); const lowIndex = counts.indexOf(lowest);
    const previous = counts.at(-2); const current = counts.at(-1); const change = current - (previous ?? 0);
    return { role, cards: { patients: patients.length, nutritionists: nutritionists.length, activePatients, inactivePatients: patients.length - activePatients, completedThisMonth: appointments.filter((appointment) => appointment.status === 'realizada' && appointment.fecha?.startsWith(currentMonth)).length, averagePatientsPerNutritionist: nutritionists.length ? round(patients.length / nutritionists.length) : null }, appointmentStates: ['realizada', 'pendiente', 'rechazada'].map((status) => ({ status, count: appointments.filter((item) => item.status === status || (status === 'pendiente' && item.status === 'aceptada')).length })), radar: portfolioRadar(patients, followups), monthlyCompleted: months.map((month, index) => ({ ...month, count: counts[index] })), monthlySummary: { average: round(mean(counts)), absoluteChange: change, percentChange: previous ? round(change * 100 / previous) : null, highest: { month: months[highIndex]?.label, count: highest }, lowest: { month: months[lowIndex]?.label, count: lowest } } };
  }
  if (role === 'administrador') {
    const patients = users.filter((account) => account.role === 'usuario');
    const latest = latestByPatient(followups);
    const adults = patients.filter((patient) => { const age = ageOn(patient.fechaNacimiento, now); return age != null && age >= 18; });
    const bmiCounts = { underweight: 0, normal: 0, overweight: 0, obesity: 0 };
    let bmiObservations = 0;
    adults.forEach((patient) => { const record = latest.get(patient._id.toString()); if (!record) return; const heightM = Number(record.estaturaCm) / 100; const bmi = Number(record.pesoKg) / (heightM * heightM); if (!Number.isFinite(bmi)) return; bmiObservations += 1; bmiCounts[bmi < 18.5 ? 'underweight' : bmi < 25 ? 'normal' : bmi < 30 ? 'overweight' : 'obesity'] += 1; });
    const weights = patients.map((patient) => Number(latest.get(patient._id.toString())?.pesoKg)).filter(Number.isFinite);
    const eligibleAges = patients.map((patient) => ageOn(patient.fechaNacimiento, now)).filter((age) => age != null);
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const currentPatientId = patientId && patients.some((patient) => patient._id.toString() === patientId) ? patientId : null;
    const selectedRecords = currentPatientId ? patientRecords(currentPatientId) : [];
    const selected = patients.find((patient) => patient._id.toString() === currentPatientId);
    const monthly = monthsRange(12, now);
    return { role, cards: { patients: patients.length, activePatients: patients.filter((patient) => patient.active !== false).length, averageAge: round(mean(eligibleAges)), averageWeightKg: round(mean(weights)), completedThisMonth: appointments.filter((item) => item.status === 'realizada' && item.fecha?.startsWith(currentMonth)).length }, bmi: Object.entries(bmiCounts).map(([category, count]) => ({ category, count, percent: bmiObservations ? round(count * 100 / bmiObservations) : 0 })), bmiObservations, radar: portfolioRadar(patients, followups), histogram: describeWeights(weights), patients: patients.map(({ _id, name, objetivos, fechaNacimiento }) => ({ id: _id.toString(), name, objetivos: objetivos || {}, fechaNacimiento: fechaNacimiento || '' })), selectedPatientId: currentPatientId, weightTrend: selected ? { patientName: selected.name, ...trend(selectedRecords, selected.objetivos?.pesoKg), regression: linearRegression([...selectedRecords].sort((a, b) => a.fecha.localeCompare(b.fecha)).map((record) => Number(record.pesoKg)).filter(Number.isFinite)) } : null, monthlyCompleted: monthly.map(({ key, label }) => ({ key, label, count: appointments.filter((item) => item.status === 'realizada' && item.fecha?.startsWith(key)).length })) };
  }
  const records = patientRecords(user._id.toString());
  const ownAppointments = appointments;
  const profile = user.objetivos || {};
  const weight = trend(records, profile.pesoKg);
  const latestRecord = [...records].sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  const indicatorDefs = [ ['Hidratación', 'hidratacionLitros', ' L'], ['Proteína', 'proteinaGr', ' g'], ['Fibra', 'fibraGr', ' g'], ['Actividad física', 'actividadMinutos', ' min'], ['Descanso', 'descansoHoras', ' h'], ['Adherencia', 'adherenciaPorcentaje', '%'] ];
  const indicators = indicatorDefs.map(([label, key, unit]) => { const rawValue = latestRecord?.[key]; const value = rawValue == null || rawValue === '' ? NaN : Number(rawValue); const goal = Number(profile[key]); const valid = Number.isFinite(value) && Number.isFinite(goal) && goal > 0; return { label, key, value: Number.isFinite(value) ? value : null, goal: Number.isFinite(goal) ? goal : null, unit, compliance: valid ? round(value * 100 / goal) : null, gap: valid ? round(100 - value * 100 / goal) : null }; });
  const compliance = indicators.map((indicator) => indicator.compliance).filter(Number.isFinite);
  const rankedIndicators = indicators.filter((indicator) => indicator.compliance != null).sort((a, b) => a.compliance - b.compliance);
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const heightM = Number(latestRecord?.estaturaCm) / 100;
  const complianceVariance = populationVariance(compliance);
  return { role, cards: { initialWeightKg: weight.initialKg, currentWeightKg: weight.currentKg, goalWeightKg: weight.goalKg, bmi: Number.isFinite(heightM) && heightM > 0 && latestRecord ? round(Number(latestRecord.pesoKg) / heightM ** 2) : null, absoluteChangeKg: weight.absoluteChangeKg, percentChange: weight.percentChange, goalProgressPercent: weight.goalProgressPercent }, weightTrend: { ...weight, regression: linearRegression([...records].sort((a, b) => a.fecha.localeCompare(b.fecha)).map((record) => Number(record.pesoKg)).filter(Number.isFinite)) }, radar: { indicators, averageCompliance: round(mean(compliance)), variance: round(complianceVariance), stdDev: complianceVariance == null ? null : round(Math.sqrt(complianceVariance)), highest: rankedIndicators.at(-1) ? { label: rankedIndicators.at(-1).label, compliance: rankedIndicators.at(-1).compliance } : null, lowest: rankedIndicators[0] ? { label: rankedIndicators[0].label, compliance: rankedIndicators[0].compliance } : null }, appointmentStates: ['realizada', 'pendiente', 'rechazada'].map((status) => ({ status, count: ownAppointments.filter((item) => status === 'pendiente' ? ['pendiente', 'aceptada'].includes(item.status) : item.status === status).length })), completedThisMonth: ownAppointments.filter((item) => item.status === 'realizada' && item.fecha?.startsWith(currentMonth)).length };
};
module.exports = { buildAnalytics, ageOn, describeWeights, linearRegression };
