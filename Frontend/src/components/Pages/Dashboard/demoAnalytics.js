const demo = {
  superusuario: {
    role: 'superusuario', isDemo: true,
    cards: { patients: 18, nutritionists: 4, activePatients: 16, inactivePatients: 2, completedThisMonth: 9, averagePatientsPerNutritionist: 4.5 },
    appointmentStates: [{ status: 'realizada', count: 20 }, { status: 'pendiente', count: 7 }, { status: 'rechazada', count: 3 }],
    monthlyCompleted: [4, 5, 6, 5, 7, 8, 7, 9, 8, 10, 8, 9].map((count, index) => ({ key: `2026-${String(index + 1).padStart(2, '0')}`, label: new Date(2026, index, 1).toLocaleDateString('es-MX', { month: 'short', year: '2-digit' }), count })),
    monthlySummary: { average: 7.17, absoluteChange: 1, percentChange: 12.5, highest: { month: 'nov 26', count: 10 }, lowest: { month: 'ene 26', count: 4 } },
    radar: { indicators: [{ label: 'Hidratación', value: 1.7, goal: 2, unit: ' L', compliance: 85, gap: 15 }, { label: 'Proteína', value: 82, goal: 100, unit: ' g', compliance: 82, gap: 18 }, { label: 'Fibra', value: 24, goal: 30, unit: ' g', compliance: 80, gap: 20 }, { label: 'Actividad física', value: 32, goal: 45, unit: ' min', compliance: 71.11, gap: 28.89 }, { label: 'Descanso', value: 7, goal: 8, unit: ' h', compliance: 87.5, gap: 12.5 }, { label: 'Adherencia', value: 79, goal: 90, unit: '%', compliance: 87.78, gap: 12.22 }], averageCompliance: 82.73, variance: 32.66, stdDev: 5.72, highest: { label: 'Descanso', compliance: 87.5 }, lowest: { label: 'Actividad física', compliance: 71.11 } },
  },
  administrador: {
    role: 'administrador', isDemo: true,
    cards: { patients: 6, activePatients: 5, averageAge: 34.6, averageWeightKg: 72.4, completedThisMonth: 8 },
    bmi: [{ category: 'underweight', count: 1, percent: 16.7 }, { category: 'normal', count: 2, percent: 33.3 }, { category: 'overweight', count: 2, percent: 33.3 }, { category: 'obesity', count: 1, percent: 16.7 }], bmiObservations: 6,
    histogram: { n: 6, min: 55, max: 91, range: 36, binsCount: 4, width: 9, mean: 72.4, median: 71.5, variance: 122.9, stdDev: 11.09, modeInterval: '64–73 kg', bins: [
      { label: '55–64 kg', absolute: 1, relative: 0.167, cumulative: 1, percent: 16.7 }, { label: '64–73 kg', absolute: 2, relative: 0.333, cumulative: 3, percent: 33.3 }, { label: '73–82 kg', absolute: 2, relative: 0.333, cumulative: 5, percent: 33.3 }, { label: '82–91 kg', absolute: 1, relative: 0.167, cumulative: 6, percent: 16.7 },
    ] },
    patients: [{ id: 'demo-patient-01', name: 'Paciente de ejemplo', fechaNacimiento: '1992-04-18', objetivos: { pesoKg: 68 } }], selectedPatientId: 'demo-patient-01',
    radar: { indicators: [{ label: 'Hidratación', value: 1.7, goal: 2, unit: ' L', compliance: 85, gap: 15 }, { label: 'Proteína', value: 82, goal: 100, unit: ' g', compliance: 82, gap: 18 }, { label: 'Fibra', value: 24, goal: 30, unit: ' g', compliance: 80, gap: 20 }, { label: 'Actividad física', value: 32, goal: 45, unit: ' min', compliance: 71.11, gap: 28.89 }, { label: 'Descanso', value: 7, goal: 8, unit: ' h', compliance: 87.5, gap: 12.5 }, { label: 'Adherencia', value: 79, goal: 90, unit: '%', compliance: 87.78, gap: 12.22 }], averageCompliance: 82.73, variance: 32.66, stdDev: 5.72, highest: { label: 'Descanso', compliance: 87.5 }, lowest: { label: 'Actividad física', compliance: 71.11 } },
    weightTrend: { patientName: 'Paciente de ejemplo', records: [
      { date: '2026-01-12', weightKg: 82, goalKg: 68, changeKg: null, changePercent: null }, { date: '2026-03-09', weightKg: 78.5, goalKg: 68, changeKg: -3.5, changePercent: -4.27 }, { date: '2026-06-02', weightKg: 75.2, goalKg: 68, changeKg: -3.3, changePercent: -4.2 }, { date: '2026-10-14', weightKg: 72.1, goalKg: 68, changeKg: -3.1, changePercent: -4.12 },
    ], averageKg: 76.95, initialKg: 82, currentKg: 72.1, goalKg: 68, absoluteChangeKg: -9.9, percentChange: -12.07, goalProgressPercent: 70.71, goalDistanceKg: 4.1, regression: { slopePerRecord: -3.3, intercept: 82, correlation: -0.999, rSquared: 0.998 } },
    monthlyCompleted: [],
  },
  usuario: {
    role: 'usuario', isDemo: true,
    cards: { initialWeightKg: 82, currentWeightKg: 72.1, goalWeightKg: 68, bmi: 25.4, absoluteChangeKg: -9.9, percentChange: -12.07, goalProgressPercent: 70.71 },
    appointmentStates: [{ status: 'realizada', count: 4 }, { status: 'pendiente', count: 2 }, { status: 'rechazada', count: 1 }],
    weightTrend: { records: [
      { date: '2026-01-12', weightKg: 82, goalKg: 68, changeKg: null, changePercent: null }, { date: '2026-03-09', weightKg: 78.5, goalKg: 68, changeKg: -3.5, changePercent: -4.27 }, { date: '2026-06-02', weightKg: 75.2, goalKg: 68, changeKg: -3.3, changePercent: -4.2 }, { date: '2026-10-14', weightKg: 72.1, goalKg: 68, changeKg: -3.1, changePercent: -4.12 },
    ], averageKg: 76.95, initialKg: 82, currentKg: 72.1, goalKg: 68, absoluteChangeKg: -9.9, percentChange: -12.07, goalProgressPercent: 70.71, goalDistanceKg: 4.1, regression: { slopePerRecord: -3.3, intercept: 82, correlation: -0.999, rSquared: 0.998 } },
    radar: { indicators: [
      { label: 'Hidratación', key: 'hidratacionLitros', value: 1.8, goal: 2, unit: ' L', compliance: 90, gap: 10 }, { label: 'Proteína', key: 'proteinaGr', value: 86, goal: 100, unit: ' g', compliance: 86, gap: 14 }, { label: 'Fibra', key: 'fibraGr', value: 25, goal: 30, unit: ' g', compliance: 83.33, gap: 16.67 }, { label: 'Actividad física', key: 'actividadMinutos', value: 35, goal: 45, unit: ' min', compliance: 77.78, gap: 22.22 }, { label: 'Descanso', key: 'descansoHoras', value: 7.5, goal: 8, unit: ' h', compliance: 93.75, gap: 6.25 }, { label: 'Adherencia', key: 'adherenciaPorcentaje', value: 85, goal: 90, unit: '%', compliance: 94.44, gap: 5.56 },
    ], averageCompliance: 87.55, variance: 39.42, stdDev: 6.28, highest: { label: 'Adherencia', compliance: 94.44 }, lowest: { label: 'Actividad física', compliance: 77.78 } }, completedThisMonth: 2,
  },
};

export function demoAnalyticsFor(role) {
  return JSON.parse(JSON.stringify(demo[role]));
}
