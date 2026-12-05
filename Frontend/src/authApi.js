const API_URL = process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:4000/api' : '/api');

async function request(path, { token, ...options } = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('No se pudo contactar al servidor. Verifica que el Backend esté activo y conectado a MongoDB.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'No se pudo conectar con el servidor.');
  return data;
}

export const authApi = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: (token) => request('/auth/me', { token }),
  followups: (token) => request('/followups', { token }),
  clinicalHistory: (token, patientId) => request(`/clinical-history/${encodeURIComponent(patientId)}`, { token }),
  saveClinicalHistory: (token, patientId, history) => request(`/clinical-history/${encodeURIComponent(patientId)}`, { token, method: 'PUT', body: JSON.stringify(history) }),
  mealPlan: (token, patientId) => request(`/meal-plans/${encodeURIComponent(patientId)}`, { token }),
  saveMealPlan: (token, patientId, plan) => request(`/meal-plans/${encodeURIComponent(patientId)}`, { token, method: 'PUT', body: JSON.stringify(plan) }),
  deleteMealPlan: (token, patientId) => request(`/meal-plans/${encodeURIComponent(patientId)}`, { token, method: 'DELETE' }),
  saveMealAdherence: (token, patientId, entry) => request(`/meal-plans/${encodeURIComponent(patientId)}/adherence`, { token, method: 'PUT', body: JSON.stringify(entry) }),
  privacyConsent: (token) => request('/privacy/consent', { token }),
  savePrivacyConsent: (token, accepted) => request('/privacy/consent', { token, method: 'PUT', body: JSON.stringify({ accepted }) }),
  backup: (token) => request('/admin/backup', { token }),
  restoreBackup: (token, backup) => request('/admin/backup/restore', { token, method: 'POST', body: JSON.stringify(backup) }),
  scheduledBackups: (token) => request('/admin/backups', { token }),
  restoreScheduledBackup: (token, filename) => request(`/admin/backups/${encodeURIComponent(filename)}/restore`, { token, method: 'POST', body: '{}' }),
  activityLog: (token) => request('/admin/activity', { token }),
  analytics: (token, patientId) => request(`/analytics${patientId ? `?patientId=${encodeURIComponent(patientId)}` : ''}`, { token }),
  updatePatientProfile: (token, id, profile) => request(`/patients/${id}/profile`, { token, method: 'PUT', body: JSON.stringify(profile) }),
  createFollowup: (token, followup) => request('/followups', { token, method: 'POST', body: JSON.stringify(followup) }),
  updateFollowup: (token, id, followup) => request(`/followups/${id}`, { token, method: 'PUT', body: JSON.stringify(followup) }),
  deleteFollowup: (token, id) => request(`/followups/${id}`, { token, method: 'DELETE' }),
  users: (token) => request('/users', { token }),
  createUser: (token, user) => request('/users', { token, method: 'POST', body: JSON.stringify(user) }),
  updateUser: (token, id, user) => request(`/users/${id}`, { token, method: 'PUT', body: JSON.stringify(user) }),
  deleteUser: (token, id) => request(`/users/${id}`, { token, method: 'DELETE' }),
  patients: (token) => request('/patients', { token }),
  createPatient: (token, patient) => request('/patients', { token, method: 'POST', body: JSON.stringify(patient) }),
  deletePatient: (token, id) => request(`/patients/${id}`, { token, method: 'DELETE' }),
  appointments: (token) => request('/appointments', { token }),
  createAppointment: (token, appointment) => request('/appointments', { token, method: 'POST', body: JSON.stringify(appointment) }),
  reviewAppointment: (token, id, data) => request(`/appointments/${id}/status`, { token, method: 'PATCH', body: JSON.stringify(data) }),
  updateAppointment: (token, id, data) => request(`/appointments/${id}`, { token, method: 'PUT', body: JSON.stringify(data) }),
  clients: (token) => request('/clients', { token }),
  createClient: (token, client) => request('/clients', { token, method: 'POST', body: JSON.stringify(client) }),
  updateClient: (token, id, client) => request(`/clients/${id}`, { token, method: 'PUT', body: JSON.stringify(client) }),
  deleteClient: (token, id) => request(`/clients/${id}`, { token, method: 'DELETE' }),
  settings: (token) => request('/settings', { token }),
  saveSettings: (token, settings) => request('/settings', { token, method: 'PUT', body: JSON.stringify(settings) }),
};
