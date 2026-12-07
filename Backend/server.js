require('dotenv').config();
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const zlib = require('zlib');
const { promisify } = require('util');
const { ObjectId } = require('mongodb');
const { connectToMongoDB, disconnectFromMongoDB } = require('./mongo');
const { clients: exampleClients } = require('./demoData');
const { buildAnalytics } = require('./statistics');

const scrypt = promisify(crypto.scrypt);
const app = express();
const roles = ['usuario', 'administrador', 'superusuario'];
const secret = process.env.AUTH_SECRET;
let bootstrapPromise;
let businessDataPromise;

const allowedOrigins = new Set((process.env.FRONTEND_ORIGINS || process.env.FRONTEND_ORIGIN || 'http://localhost:3000').split(',').map((origin) => origin.trim()).filter(Boolean));
app.use(cors({ origin(origin, callback) {
  const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
  callback(null, !origin || allowedOrigins.has(origin) || localOrigin);
} }));
app.use(express.json({ limit: '8mb' }));

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${signature}`;
}

async function authenticate(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token || !secret) return res.status(401).json({ error: 'Inicia sesión para continuar.' });
  const [body, signature] = token.split('.');
  if (!body || !signature) return res.status(401).json({ error: 'Sesión no válida.' });
  const expected = crypto.createHmac('sha256', secret).update(body).digest();
  let supplied;
  try { supplied = Buffer.from(signature, 'base64url'); } catch { return res.status(401).json({ error: 'Sesión no válida.' }); }
  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) return res.status(401).json({ error: 'Sesión no válida.' });
  let payload;
  try { payload = JSON.parse(Buffer.from(body, 'base64url').toString()); }
  catch { return res.status(401).json({ error: 'Sesión no válida.' }); }
  if (payload.exp < Date.now() || !ObjectId.isValid(payload.sub)) return res.status(401).json({ error: 'La sesión expiró o no es válida.' });
  try {
    const account = await req.db.collection('users').findOne({ _id: new ObjectId(payload.sub), active: { $ne: false } });
    if (!account) return res.status(401).json({ error: 'La cuenta ya no está activa.' });
    req.auth = { ...payload, name: account.name, email: account.email, role: account.role };
    next();
  } catch (error) { next(error); }
}

function requireSuperuser(req, res, next) {
  if (req.auth.role !== 'superusuario') return res.status(403).json({ error: 'Se requiere el rol de superusuario.' });
  next();
}

function requireAdministrator(req, res, next) {
  if (!['administrador', 'superusuario'].includes(req.auth.role)) return res.status(403).json({ error: 'Se requiere el rol de administrador.' });
  next();
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64);
  return `scrypt:${salt}:${hash.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [algorithm, salt, hash] = (stored || '').split(':');
  if (algorithm !== 'scrypt' || !salt || !hash) return false;
  const candidate = await scrypt(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

function publicUser(user) {
  return {
    id: user._id.toString(), name: user.name, email: user.email, role: user.role, active: user.active !== false,
    nutriologoId: user.nutriologoId || '', nutriologoName: user.nutriologoName || '', nutriologoEmail: user.nutriologoEmail || '',
    fechaNacimiento: user.fechaNacimiento || '', objetivos: user.objetivos || {},
  };
}

function parsePatientProfile(body) {
  const fechaNacimiento = String(body.fechaNacimiento || '').trim();
  if (fechaNacimiento) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaNacimiento)) return null;
    const [year, month, day] = fechaNacimiento.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || date > new Date()) return null;
  }
  const objetivoFields = { pesoKg: [20, 350], hidratacionLitros: [0, 20], proteinaGr: [0, 1000], fibraGr: [0, 300], actividadMinutos: [0, 1440], descansoHoras: [0, 24], adherenciaPorcentaje: [0, 100] };
  const objetivos = {};
  for (const [field, [min, max]] of Object.entries(objetivoFields)) {
    const value = body.objetivos?.[field];
    if (value === '' || value == null) continue;
    const number = Number(value);
    if (!Number.isFinite(number) || number < min || number > max) return null;
    objetivos[field] = number;
  }
  return { fechaNacimiento, objetivos };
}

async function ensureBootstrapAccounts(db) {
  if (bootstrapPromise) return bootstrapPromise;
  bootstrapPromise = (async () => {
    const accounts = [
      { name: process.env.SUPERUSER_NAME || 'Superusuario', email: process.env.SUPERUSER_EMAIL, password: process.env.SUPERUSER_PASSWORD, role: 'superusuario' },
      { name: process.env.ADMIN_NAME || 'Administrador', email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD, role: 'administrador' },
      { name: process.env.USER_NAME || 'Usuario', email: process.env.USER_EMAIL, password: process.env.USER_PASSWORD, role: 'usuario' },
    ];
    for (const account of accounts) {
      const email = account.email?.trim().toLowerCase();
      if (!email || !account.password || account.password.length < 10) continue;
      await db.collection('users').updateOne(
        { email },
        {
          $setOnInsert: { name: account.name, email, role: account.role, passwordHash: await hashPassword(account.password), active: true, createdAt: new Date() },
        },
        { upsert: true },
      );
    }
  })();
  try { await bootstrapPromise; }
  catch (error) { bootstrapPromise = undefined; throw error; }
}

async function ensureBusinessData(db) {
  if (businessDataPromise) return businessDataPromise;
  businessDataPromise = (async () => {
    const clientCollection = db.collection('clients');
    const appointmentCollection = db.collection('appointments');
    const settingsCollection = db.collection('settings');
    await Promise.all([
      clientCollection.createIndex({ correo: 1 }, { unique: true }),
      appointmentCollection.createIndex({ userId: 1, createdAt: -1 }),
      appointmentCollection.createIndex({ status: 1, fecha: 1, hora: 1 }),
      db.collection('clinicalHistories').createIndex({ patientId: 1 }, { unique: true }),
      db.collection('mealPlans').createIndex({ patientId: 1 }, { unique: true }),
      db.collection('mealAdherence').createIndex({ patientId: 1, fecha: 1 }, { unique: true }),
      db.collection('activityLogs').createIndex({ createdAt: -1 }),
    ]);
    if (await clientCollection.countDocuments() === 0) await clientCollection.insertMany(exampleClients.map((client) => ({ ...client, createdAt: new Date() })));
    const settings = await settingsCollection.findOne({ _id: 'store' });
    if (!settings) await settingsCollection.insertOne({ _id: 'store', nombreNegocio: 'Vitta', correo: 'contacto@lanutria.mx', moneda: 'MXN', updatedAt: new Date() });
    else if (settings.nombreNegocio === 'La Nutria') await settingsCollection.updateOne({ _id: 'store' }, { $set: { nombreNegocio: 'Vitta', updatedAt: new Date() } });
  })();
  try { await businessDataPromise; }
  catch (error) { businessDataPromise = undefined; throw error; }
}

function publicRecord(record) {
  const { _id, ...fields } = record;
  return { ...fields, id: _id.toString() };
}

function parseClient(body) {
  const nombre = String(body.nombre || '').trim();
  const correo = String(body.correo || '').trim().toLowerCase();
  const visitas = Number(body.visitas);
  const ultimaCompra = String(body.ultimaCompra || '').trim();
  if (!nombre || nombre.length > 120 || !/^\S+@\S+\.\S+$/.test(correo) || !Number.isInteger(visitas) || visitas < 0 || ultimaCompra.length > 60) return null;
  return { nombre, correo, visitas, ultimaCompra };
}

function parseAppointment(body, { requireFuture = true } = {}) {
  const fecha = String(body.fecha || '').trim();
  const hora = String(body.hora || '').trim();
  const motivo = String(body.motivo || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora) || !motivo || motivo.length > 500) return null;
  const [year, month, day] = fecha.split('-').map(Number);
  const [hour, minute] = hora.split(':').map(Number);
  const requestedAt = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (requestedAt.getUTCFullYear() !== year || requestedAt.getUTCMonth() !== month - 1 || requestedAt.getUTCDate() !== day) return null;
  const timezoneOffset = Number.isInteger(body.timeZoneOffset) && Math.abs(body.timeZoneOffset) <= 840 ? body.timeZoneOffset : 0;
  requestedAt.setUTCMinutes(requestedAt.getUTCMinutes() + timezoneOffset);
  if (requireFuture && requestedAt.getTime() <= Date.now()) return null;
  return { fecha, hora, motivo };
}

function parseFollowup(body) {
  const fecha = String(body.fecha || '').trim();
  const observaciones = String(body.observaciones || '').trim();
  const pesoKg = Number(body.pesoKg);
  const estaturaCm = Number(body.estaturaCm);
  const cinturaCm = body.cinturaCm === '' || body.cinturaCm == null ? null : Number(body.cinturaCm);
  const metricFields = { hidratacionLitros: [0, 20], proteinaGr: [0, 1000], fibraGr: [0, 300], actividadMinutos: [0, 1440], descansoHoras: [0, 24], adherenciaPorcentaje: [0, 100] };
  const metrics = {};
  for (const [field, [min, max]] of Object.entries(metricFields)) {
    const value = body[field];
    if (value === '' || value == null) { metrics[field] = null; continue; }
    const number = Number(value);
    if (!Number.isFinite(number) || number < min || number > max) return null;
    metrics[field] = number;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const [year, month, day] = fecha.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  if (!Number.isFinite(pesoKg) || pesoKg < 20 || pesoKg > 350) return null;
  if (!Number.isFinite(estaturaCm) || estaturaCm < 80 || estaturaCm > 250) return null;
  if (cinturaCm !== null && (!Number.isFinite(cinturaCm) || cinturaCm < 30 || cinturaCm > 220)) return null;
  if (observaciones.length > 1200) return null;
  return { fecha, pesoKg, estaturaCm, cinturaCm, observaciones, ...metrics };
}

async function getManageablePatient(req, patientId) {
  if (!ObjectId.isValid(patientId)) return null;
  const patient = await req.db.collection('users').findOne({ _id: new ObjectId(patientId), role: 'usuario', active: { $ne: false } });
  if (!patient) return null;
  if (req.auth.role === 'administrador' && patient.nutriologoId !== req.auth.sub) return null;
  return patient;
}

function parseMealPlan(body) {
  const title = String(body.title || '').trim();
  const instructions = String(body.instructions || '').trim();
  if (!title || title.length > 120 || instructions.length > 1500 || !Array.isArray(body.meals) || body.meals.length > 24) return null;
  const meals = [];
  for (const meal of body.meals) {
    const name = String(meal?.name || '').trim();
    const time = String(meal?.time || '').trim();
    const foods = String(meal?.foods || '').trim();
    const portion = String(meal?.portion || '').trim();
    if (!name || name.length > 80 || !foods || foods.length > 1000 || portion.length > 180 || (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return null;
    meals.push({ name, time, foods, portion });
  }
  if (!meals.length) return null;
  return { title, instructions, meals };
}

const backupCollections = ['users', 'appointments', 'followups', 'clinicalHistories', 'clinicalConsents', 'clinicalAccessLogs', 'activityLogs', 'mealPlans', 'mealAdherence', 'settings', 'clients'];
const backupDirectory = process.env.VITTA_BACKUP_DIR || path.join(__dirname, 'backups');
function backupKey() { return crypto.createHash('sha256').update(secret).digest(); }
async function createScheduledBackup(db) {
  const collections = Object.fromEntries(await Promise.all(backupCollections.map(async (name) => [name, await db.collection(name).find({}).toArray()])));
  const payload = Buffer.from(JSON.stringify({ format: 'vitta-backup-v1', createdAt: new Date().toISOString(), collections }));
  const compressed = zlib.gzipSync(payload);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', backupKey(), iv);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const filename = `vitta-${new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-')}.backup`;
  await fs.mkdir(backupDirectory, { recursive: true });
  await fs.writeFile(path.join(backupDirectory, filename), Buffer.concat([Buffer.from('VITTA1'), iv, cipher.getAuthTag(), encrypted]), { mode: 0o600 });
  const files = (await fs.readdir(backupDirectory)).filter((name) => /^vitta-[\dTZ-]+\.backup$/.test(name)).sort().reverse();
  await Promise.all(files.slice(7).map((name) => fs.unlink(path.join(backupDirectory, name))));
  return filename;
}
async function readScheduledBackup(filename) {
  const bytes = await fs.readFile(path.join(backupDirectory, filename));
  if (bytes.subarray(0, 6).toString() !== 'VITTA1') throw new Error('El archivo de respaldo no tiene un formato compatible.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', backupKey(), bytes.subarray(6, 18));
  decipher.setAuthTag(bytes.subarray(18, 34));
  const compressed = Buffer.concat([decipher.update(bytes.subarray(34)), decipher.final()]);
  return JSON.parse(zlib.gunzipSync(compressed).toString('utf8'));
}
const backupDateFields = new Set(['createdAt', 'updatedAt', 'fechaCreacion', 'revisadaEn', 'acceptedAt', 'accessedAt', 'changedAt']);
function restoreDates(value) {
  if (Array.isArray(value)) return value.map(restoreDates);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => {
    if (backupDateFields.has(key) && typeof item === 'string' && !Number.isNaN(Date.parse(item))) return [key, new Date(item)];
    return [key, restoreDates(item)];
  }));
}
async function mergeBackup(db, backup) {
  const allowed = new Set(backupCollections);
  if (backup?.format !== 'vitta-backup-v1' || !backup.collections || typeof backup.collections !== 'object') throw new Error('El archivo no es un respaldo Vitta compatible.');
  let inserted = 0;
  for (const [name, documents] of Object.entries(backup.collections)) {
    if (!allowed.has(name) || !Array.isArray(documents) || documents.length > 20000 || documents.some((document) => !document || typeof document !== 'object' || Array.isArray(document) || document._id == null)) throw new Error('El respaldo contiene una colección o registro no válido.');
    if (!documents.length) continue;
    const operations = documents.map((document) => {
      const restored = restoreDates(document);
      if (typeof restored._id === 'string' && ObjectId.isValid(restored._id)) restored._id = new ObjectId(restored._id);
      return { updateOne: { filter: { _id: restored._id }, update: { $setOnInsert: restored }, upsert: true } };
    });
    const result = await db.collection(name).bulkWrite(operations, { ordered: false });
    inserted += result.upsertedCount;
  }
  return inserted;
}

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use(async (req, res, next) => {
  try { req.db = await connectToMongoDB(); await ensureBootstrapAccounts(req.db); await ensureBusinessData(req.db); next(); }
  catch (error) {
    console.error(`MongoDB no disponible: ${error.message}`);
    const invalidDatabaseCredentials = error.code === 18 || error.code === 8000 || /bad auth|authentication failed/i.test(error.message);
    res.status(503).json({ error: invalidDatabaseCredentials
      ? 'Atlas rechazó el usuario o la contraseña de MongoDB. Revisa Database Access y MONGODB_URI en Backend/.env.'
      : 'No se pudo conectar a MongoDB Atlas. Revisa la URI y la configuración Network Access de Atlas.' });
  }
});

app.use('/api', (req, res, next) => {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  if (isMutation && !req.path.startsWith('/auth/')) {
    res.on('finish', () => {
      if (!req.auth || res.statusCode >= 400) return;
      const subjectId = String(req.params?.patientId || req.params?.id || req.body?.patientId || '');
      req.db.collection('activityLogs').insertOne({ actorId: req.auth.sub, actorEmail: req.auth.email, actorRole: req.auth.role, method: req.method, resource: req.path, subjectId, statusCode: res.statusCode, createdAt: new Date() }).catch((error) => console.error(`No se pudo guardar la bitácora: ${error.message}`));
    });
  }
  next();
});

app.get('/api/admin/activity', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    const entries = await req.db.collection('activityLogs').find({}).sort({ createdAt: -1 }).limit(200).toArray();
    res.json({ entries: entries.map(publicRecord) });
  } catch (error) { next(error); }
});

app.get('/api/admin/backup', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    const names = backupCollections;
    const collections = await Promise.all(names.map(async (name) => [name, await req.db.collection(name).find({}).toArray()]));
    res.set('Cache-Control', 'no-store');
    res.json({ format: 'vitta-backup-v1', createdAt: new Date().toISOString(), collections: Object.fromEntries(collections) });
  } catch (error) { next(error); }
});

app.post('/api/admin/backup/restore', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    const inserted = await mergeBackup(req.db, req.body);
    await req.db.collection('clinicalAccessLogs').insertOne({ accessedBy: req.auth.email, accessorId: req.auth.sub, accessorRole: req.auth.role, action: 'restauracion_merge', inserted, accessedAt: new Date() });
    res.json({ inserted, message: 'Respaldo combinado. Los registros existentes no fueron sobrescritos ni eliminados.' });
  } catch (error) { next(error); }
});

app.get('/api/admin/backups', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    const files = (await fs.readdir(backupDirectory).catch(() => [])).filter((filename) => /^vitta-[\dTZ-]+\.backup$/.test(filename));
    const backups = await Promise.all(files.map(async (filename) => ({ filename, sizeBytes: (await fs.stat(path.join(backupDirectory, filename))).size, createdAt: new Date((await fs.stat(path.join(backupDirectory, filename))).mtimeMs).toISOString() })));
    res.json({ backups: backups.sort((a, b) => b.createdAt.localeCompare(a.createdAt)), intervalHours: Number(process.env.VITTA_BACKUP_INTERVAL_HOURS || 24), retained: 7 });
  } catch (error) { next(error); }
});

app.post('/api/admin/backups/:filename/restore', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    if (!/^vitta-[\dTZ-]+\.backup$/.test(req.params.filename)) return res.status(400).json({ error: 'Nombre de respaldo no válido.' });
    const backup = await readScheduledBackup(req.params.filename);
    const inserted = await mergeBackup(req.db, backup);
    await req.db.collection('clinicalAccessLogs').insertOne({ accessedBy: req.auth.email, accessorId: req.auth.sub, accessorRole: req.auth.role, action: 'restauracion_programada_merge', inserted, accessedAt: new Date() });
    res.json({ inserted, message: 'Respaldo combinado. Los registros existentes no fueron sobrescritos ni eliminados.' });
  } catch (error) { next(error); }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) return res.status(400).json({ error: 'Escribe tu correo y contraseña.' });
    const user = await req.db.collection('users').findOne({ email, active: { $ne: false } });
    if (!user || !(await verifyPassword(password, user.passwordHash))) return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    const account = publicUser(user);
    const token = sign({ sub: account.id, email: account.email, role: account.role, exp: Date.now() + 8 * 60 * 60 * 1000 });
    res.json({ token, user: account });
  } catch (error) { next(error); }
});

app.get('/api/auth/me', authenticate, async (req, res, next) => {
  try {
    const user = await req.db.collection('users').findOne({ _id: new ObjectId(req.auth.sub), active: { $ne: false } });
    if (!user) return res.status(401).json({ error: 'La cuenta ya no está disponible.' });
    res.json({ user: publicUser(user) });
  } catch (error) { next(error); }
});

app.get('/api/followups', authenticate, async (req, res, next) => {
  try {
    let filter = {};
    if (req.auth.role === 'usuario') filter.patientId = req.auth.sub;
    if (req.auth.role === 'administrador') {
      const patientIds = await req.db.collection('users')
        .find({ role: 'usuario', active: { $ne: false }, nutriologoId: req.auth.sub }, { projection: { _id: 1 } })
        .toArray();
      filter.patientId = { $in: patientIds.map((patient) => patient._id.toString()) };
    }
    const records = await req.db.collection('followups').find(filter).sort({ fecha: -1, createdAt: -1 }).toArray();
    res.json({ followups: records.map(publicRecord) });
  } catch (error) { next(error); }
});

const clinicalHistoryFields = ['motivoConsulta', 'antecedentesPersonales', 'antecedentesFamiliares', 'enfermedadesCronicas', 'alergias', 'medicamentos', 'cirugias', 'habitosAlimentarios', 'actividadFisica', 'restricciones', 'diagnosticoNutricional', 'planTratamiento', 'observaciones'];
function parseClinicalHistory(body) {
  const fields = {};
  for (const key of clinicalHistoryFields) {
    const value = String(body[key] || '').trim();
    if (value.length > 800) return null;
    fields[key] = value;
  }
  if (!Array.isArray(body.camposPersonalizados) || body.camposPersonalizados.length > 8) return null;
  const camposPersonalizados = [];
  for (const item of body.camposPersonalizados) {
    const label = String(item?.label || '').trim();
    const value = String(item?.value || '').trim();
    if (!label || label.length > 60 || value.length > 300) return null;
    camposPersonalizados.push({ label, value });
  }
  return { ...fields, camposPersonalizados };
}

app.get('/api/clinical-history/:patientId', authenticate, async (req, res, next) => {
  try {
    let patient;
    if (req.auth.role === 'usuario') {
      if (req.params.patientId !== req.auth.sub) return res.status(403).json({ error: 'Solo puedes consultar tu propio historial clínico.' });
      patient = await req.db.collection('users').findOne({ _id: new ObjectId(req.auth.sub), role: 'usuario', active: { $ne: false } }, { projection: { passwordHash: 0 } });
    } else {
      patient = await getManageablePatient(req, req.params.patientId);
    }
    if (!patient) return res.status(404).json({ error: 'No se encontró un paciente disponible para esta cuenta.' });
    const history = await req.db.collection('clinicalHistories').findOne({ patientId: patient._id.toString() });
    if (history) await req.db.collection('clinicalAccessLogs').insertOne({ patientId: patient._id.toString(), patientName: patient.name, accessedBy: req.auth.email, accessorId: req.auth.sub, accessorRole: req.auth.role, action: 'consulta', accessedAt: new Date() });
    const accessLogs = history && req.auth.role !== 'usuario' ? await req.db.collection('clinicalAccessLogs').find({ patientId: patient._id.toString() }).sort({ accessedAt: -1 }).limit(50).toArray() : [];
    res.json({ history: history ? publicRecord(history) : null, patient: publicUser(patient), accessLogs: accessLogs.map(publicRecord) });
  } catch (error) { next(error); }
});

app.put('/api/clinical-history/:patientId', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    const patient = await getManageablePatient(req, req.params.patientId);
    const fields = parseClinicalHistory(req.body);
    if (!patient) return res.status(404).json({ error: 'No se encontró un paciente activo bajo tu atención.' });
    if (!fields) return res.status(400).json({ error: 'Revisa el contenido y los campos personalizados del historial clínico.' });
    const collection = req.db.collection('clinicalHistories');
    const previous = await collection.findOne({ patientId: patient._id.toString() }, { projection: { createdAt: 1 } });
    const changedAt = new Date();
    const result = await collection.findOneAndUpdate(
      { patientId: patient._id.toString() },
      { $set: { ...fields, patientName: patient.name, patientEmail: patient.email, nutritionistId: patient.nutriologoId || req.auth.sub, updatedBy: req.auth.email, updatedAt: changedAt }, $setOnInsert: { patientId: patient._id.toString(), createdAt: changedAt }, $push: { auditTrail: { changedBy: req.auth.email, changedAt, action: previous ? 'actualizacion' : 'creacion' } } },
      { upsert: true, returnDocument: 'after' },
    );
    res.json({ history: publicRecord(result), patient: publicUser(patient), wasCreated: !previous });
  } catch (error) { next(error); }
});

app.get('/api/meal-plans/:patientId', authenticate, async (req, res, next) => {
  try {
    const patient = req.auth.role === 'usuario'
      ? req.params.patientId === req.auth.sub ? await req.db.collection('users').findOne({ _id: new ObjectId(req.auth.sub), role: 'usuario', active: { $ne: false } }, { projection: { passwordHash: 0 } }) : null
      : await getManageablePatient(req, req.params.patientId);
    if (!patient) return res.status(404).json({ error: 'No se encontró un paciente disponible para esta cuenta.' });
    const patientId = patient._id.toString();
    const [plan, adherence] = await Promise.all([
      req.db.collection('mealPlans').findOne({ patientId }),
      req.db.collection('mealAdherence').find({ patientId }).sort({ fecha: -1 }).limit(90).toArray(),
    ]);
    res.json({ plan: plan ? publicRecord(plan) : null, adherence: adherence.map(publicRecord) });
  } catch (error) { next(error); }
});

app.put('/api/meal-plans/:patientId', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    const patient = await getManageablePatient(req, req.params.patientId);
    const plan = parseMealPlan(req.body);
    if (!patient) return res.status(404).json({ error: 'No se encontró un paciente activo bajo tu atención.' });
    if (!plan) return res.status(400).json({ error: 'Indica un título y al menos una comida con alimentos o indicaciones.' });
    const now = new Date();
    const result = await req.db.collection('mealPlans').findOneAndUpdate(
      { patientId: patient._id.toString() },
      { $set: { ...plan, patientName: patient.name, patientEmail: patient.email, updatedBy: req.auth.email, updatedAt: now }, $setOnInsert: { patientId: patient._id.toString(), createdAt: now } },
      { upsert: true, returnDocument: 'after' },
    );
    res.json({ plan: publicRecord(result) });
  } catch (error) { next(error); }
});

app.delete('/api/meal-plans/:patientId', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.patientId)) return res.status(400).json({ error: 'Identificador de paciente no válido.' });
    const result = await req.db.collection('mealPlans').deleteOne({ patientId: req.params.patientId });
    if (!result.deletedCount) return res.status(404).json({ error: 'Este paciente todavía no tiene un plan alimenticio.' });
    res.status(204).end();
  } catch (error) { next(error); }
});

app.put('/api/meal-plans/:patientId/adherence', authenticate, async (req, res, next) => {
  try {
    if (req.auth.role !== 'usuario' || req.params.patientId !== req.auth.sub) return res.status(403).json({ error: 'Solo puedes registrar tu propio apego al plan.' });
    const fecha = String(req.body.fecha || '');
    const estado = String(req.body.estado || '');
    const nota = String(req.body.nota || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha > new Date().toISOString().slice(0, 10) || !['completo', 'parcial', 'no_realizado'].includes(estado) || nota.length > 500) return res.status(400).json({ error: 'Revisa la fecha, el estado y las notas del registro.' });
    const [year, month, day] = fecha.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return res.status(400).json({ error: 'La fecha del registro no es válida.' });
    const patient = await req.db.collection('users').findOne({ _id: new ObjectId(req.auth.sub), role: 'usuario', active: { $ne: false } });
    if (!patient) return res.status(404).json({ error: 'No se encontró la cuenta del paciente.' });
    const plan = await req.db.collection('mealPlans').findOne({ patientId: req.auth.sub });
    if (!plan) return res.status(409).json({ error: 'No puedes registrar apego hasta que tu nutriólogo comparta un plan.' });
    const result = await req.db.collection('mealAdherence').findOneAndUpdate(
      { patientId: req.auth.sub, fecha },
      { $set: { patientId: req.auth.sub, patientName: patient.name, fecha, estado, nota, registeredAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
      { upsert: true, returnDocument: 'after' },
    );
    res.json({ entry: publicRecord(result) });
  } catch (error) { next(error); }
});

app.get('/api/privacy/consent', authenticate, async (req, res, next) => {
  try {
    if (req.auth.role !== 'usuario') return res.status(403).json({ error: 'El consentimiento se consulta desde la cuenta del paciente.' });
    const consent = await req.db.collection('clinicalConsents').findOne({ patientId: req.auth.sub });
    res.json({ consent: consent ? publicRecord(consent) : null });
  } catch (error) { next(error); }
});

app.put('/api/privacy/consent', authenticate, async (req, res, next) => {
  try {
    if (req.auth.role !== 'usuario') return res.status(403).json({ error: 'Solo el paciente puede registrar su consentimiento.' });
    if (req.body.accepted !== true) return res.status(400).json({ error: 'Para registrar el consentimiento debe aceptar el aviso mostrado.' });
    const acceptedAt = new Date();
    const result = await req.db.collection('clinicalConsents').findOneAndUpdate(
      { patientId: req.auth.sub },
      { $set: { accepted: true, acceptedAt, acceptedBy: req.auth.email, noticeVersion: '1.0', updatedAt: acceptedAt }, $setOnInsert: { createdAt: acceptedAt }, $push: { events: { accepted: true, acceptedAt, acceptedBy: req.auth.email, noticeVersion: '1.0' } } },
      { upsert: true, returnDocument: 'after' },
    );
    res.json({ consent: publicRecord(result) });
  } catch (error) { next(error); }
});

app.post('/api/followups', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    const data = parseFollowup(req.body);
    const patient = await getManageablePatient(req, String(req.body.patientId || ''));
    if (!data || !patient) return res.status(400).json({ error: 'Revisa los datos del seguimiento y selecciona un paciente asignado.' });
    const record = {
      ...data,
      patientId: patient._id.toString(), patientName: patient.name, patientEmail: patient.email,
      nutriologoId: patient.nutriologoId || req.auth.sub, creadoPor: req.auth.email,
      createdAt: new Date(), updatedAt: new Date(),
    };
    const result = await req.db.collection('followups').insertOne(record);
    res.status(201).json({ followup: publicRecord({ ...record, _id: result.insertedId }) });
  } catch (error) { next(error); }
});

app.put('/api/followups/:id', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Identificador de seguimiento no válido.' });
    const existing = await req.db.collection('followups').findOne({ _id: new ObjectId(req.params.id) });
    if (!existing) return res.status(404).json({ error: 'No se encontró el seguimiento.' });
    const patient = await getManageablePatient(req, existing.patientId);
    if (!patient) return res.status(403).json({ error: 'Este seguimiento no pertenece a uno de tus pacientes activos.' });
    const data = parseFollowup(req.body);
    if (!data) return res.status(400).json({ error: 'Revisa fecha, peso, estatura, cintura y observaciones.' });
    const result = await req.db.collection('followups').findOneAndUpdate(
      { _id: new ObjectId(req.params.id) },
      { $set: { ...data, patientName: patient.name, patientEmail: patient.email, updatedAt: new Date(), actualizadoPor: req.auth.email } },
      { returnDocument: 'after' },
    );
    res.json({ followup: publicRecord(result) });
  } catch (error) { next(error); }
});

app.delete('/api/followups/:id', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Identificador de seguimiento no válido.' });
    const result = await req.db.collection('followups').deleteOne({ _id: new ObjectId(req.params.id) });
    if (!result.deletedCount) return res.status(404).json({ error: 'No se encontró el seguimiento.' });
    res.status(204).end();
  } catch (error) { next(error); }
});

app.get('/api/patients', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    const filter = { role: 'usuario', active: { $ne: false } };
    if (req.auth.role === 'administrador') filter.nutriologoId = req.auth.sub;
    const patients = await req.db.collection('users')
      .find(filter, { projection: { passwordHash: 0 } })
      .sort({ name: 1 }).toArray();
    res.json({ patients: patients.map(publicUser) });
  } catch (error) { next(error); }
});

app.put('/api/patients/:id/profile', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    const patient = await getManageablePatient(req, req.params.id);
    const profile = parsePatientProfile(req.body);
    if (!patient) return res.status(404).json({ error: 'No se encontró un paciente activo bajo tu atención.' });
    if (!profile) return res.status(400).json({ error: 'Revisa la fecha de nacimiento y los valores de objetivos.' });
    const updated = await req.db.collection('users').findOneAndUpdate(
      { _id: patient._id }, { $set: { fechaNacimiento: profile.fechaNacimiento, objetivos: profile.objetivos, updatedAt: new Date() } }, { returnDocument: 'after' },
    );
    res.json({ patient: publicUser(updated) });
  } catch (error) { next(error); }
});

app.post('/api/patients', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!name || name.length > 100 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 10) {
      return res.status(400).json({ error: 'Indica nombre, correo válido y contraseña temporal de al menos 10 caracteres.' });
    }
    const nutritionistId = req.auth.role === 'administrador' ? req.auth.sub : String(req.body.nutriologoId || '');
    if (!ObjectId.isValid(nutritionistId)) return res.status(400).json({ error: 'Selecciona el nutriólogo responsable del paciente.' });
    const nutritionist = await req.db.collection('users').findOne({ _id: new ObjectId(nutritionistId), role: 'administrador', active: { $ne: false } });
    if (!nutritionist) return res.status(400).json({ error: 'El nutriólogo seleccionado no existe o está inactivo.' });
    const patient = {
      name, email, role: 'usuario', nutriologoId: nutritionist._id.toString(), nutriologoName: nutritionist.name,
      nutriologoEmail: nutritionist.email, passwordHash: await hashPassword(password), active: true, createdAt: new Date(),
    };
    const result = await req.db.collection('users').insertOne(patient);
    res.status(201).json({ patient: publicUser({ ...patient, _id: result.insertedId }) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
    next(error);
  }
});

app.delete('/api/patients/:id', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Identificador de paciente no válido.' });
    const filter = { _id: new ObjectId(req.params.id), role: 'usuario' };
    if (req.auth.role === 'administrador') filter.nutriologoId = req.auth.sub;
    const result = await req.db.collection('users').deleteOne(filter);
    if (!result.deletedCount) return res.status(404).json({ error: 'No se encontró el paciente.' });
    res.status(204).end();
  } catch (error) { next(error); }
});

app.get('/api/appointments', authenticate, async (req, res, next) => {
  try {
    let filter = {};
    if (req.auth.role === 'usuario') filter.userId = req.auth.sub;
    if (req.auth.role === 'administrador') {
      const patientIds = await req.db.collection('users')
        .find({ role: 'usuario', active: { $ne: false }, nutriologoId: req.auth.sub }, { projection: { _id: 1 } })
        .toArray();
      filter.userId = { $in: patientIds.map((patient) => patient._id.toString()) };
    }
    const appointments = await req.db.collection('appointments').find(filter).sort({ createdAt: -1 }).toArray();
    res.json({ appointments: appointments.map(publicRecord) });
  } catch (error) { next(error); }
});

app.get('/api/analytics', authenticate, async (req, res, next) => {
  try {
    const role = req.auth.role;
    const user = await req.db.collection('users').findOne({ _id: new ObjectId(req.auth.sub) });
    if (role === 'superusuario') {
      const [users, appointments, followups] = await Promise.all([
        req.db.collection('users').find({}, { projection: { passwordHash: 0 } }).toArray(),
        req.db.collection('appointments').find({}).toArray(),
        req.db.collection('followups').find({}).toArray(),
      ]);
      return res.json({ analytics: buildAnalytics({ role, user, users, appointments, followups }) });
    }
    if (role === 'administrador') {
      const patients = await req.db.collection('users').find({ role: 'usuario', active: { $ne: false }, nutriologoId: req.auth.sub }, { projection: { passwordHash: 0 } }).toArray();
      const requested = String(req.query.patientId || '');
      if (requested && !patients.some((patient) => patient._id.toString() === requested)) return res.status(403).json({ error: 'No puedes consultar estadísticas de un paciente no asignado.' });
      const patientIds = patients.map((patient) => patient._id.toString());
      const [appointments, followups] = await Promise.all([
        req.db.collection('appointments').find({ userId: { $in: patientIds } }).toArray(),
        req.db.collection('followups').find({ patientId: { $in: patientIds } }).toArray(),
      ]);
      return res.json({ analytics: buildAnalytics({ role, user, users: patients, appointments, followups, patientId: requested }) });
    }
    const [appointments, followups] = await Promise.all([
      req.db.collection('appointments').find({ userId: req.auth.sub }).toArray(),
      req.db.collection('followups').find({ patientId: req.auth.sub }).toArray(),
    ]);
    return res.json({ analytics: buildAnalytics({ role, user, appointments, followups }) });
  } catch (error) { next(error); }
});

app.post('/api/appointments', authenticate, async (req, res, next) => {
  try {
    if (!['administrador', 'superusuario'].includes(req.auth.role)) return res.status(403).json({ error: 'Solo el nutriólogo puede crear citas.' });
    const appointment = parseAppointment(req.body);
    const patientId = String(req.body.patientId || '');
    if (!appointment || !ObjectId.isValid(patientId)) return res.status(400).json({ error: 'Selecciona un paciente, una fecha futura, hora válida y motivo de hasta 500 caracteres.' });
    const patient = await req.db.collection('users').findOne({ _id: new ObjectId(patientId), role: 'usuario', active: { $ne: false } });
    if (!patient) return res.status(404).json({ error: 'El paciente no existe o está inactivo.' });
    if (req.auth.role === 'administrador' && patient.nutriologoId !== req.auth.sub) return res.status(403).json({ error: 'Solo puedes programar citas para tus pacientes asignados.' });
    const document = {
      ...appointment,
      userId: patient._id.toString(),
      userName: patient.name,
      userEmail: patient.email,
      status: 'aceptada',
      respuesta: '',
      creadoPor: req.auth.email,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const result = await req.db.collection('appointments').insertOne(document);
    res.status(201).json({ appointment: publicRecord({ ...document, _id: result.insertedId }) });
  } catch (error) { next(error); }
});

app.patch('/api/appointments/:id/status', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Identificador de cita no válido.' });
    const status = String(req.body.status || '');
    const respuesta = String(req.body.respuesta || '').trim();
    if (!['aceptada', 'rechazada', 'realizada'].includes(status) || respuesta.length > 500) return res.status(400).json({ error: 'Selecciona un estado válido y una respuesta de hasta 500 caracteres.' });
    const filter = { _id: new ObjectId(req.params.id) };
    if (status === 'realizada') {
      filter.status = 'aceptada';
      const current = await req.db.collection('appointments').findOne(filter);
      if (!current) return res.status(409).json({ error: 'Solo se puede marcar como realizada una cita programada.' });
      if (current.fecha > new Date().toISOString().slice(0, 10)) return res.status(400).json({ error: 'Solo puedes marcar como realizada una cita que ya ocurrió.' });
    }
    if (req.auth.role === 'administrador') {
      if (status !== 'realizada') filter.status = 'pendiente';
      const current = await req.db.collection('appointments').findOne(filter);
      const patient = current && ObjectId.isValid(current.userId) && await req.db.collection('users').findOne({ _id: new ObjectId(current.userId), role: 'usuario', nutriologoId: req.auth.sub, active: { $ne: false } });
      if (!patient) return res.status(404).json({ error: 'No se encontró una cita válida de uno de tus pacientes.' });
    }
    const result = await req.db.collection('appointments').findOneAndUpdate(
      filter,
      { $set: { status, respuesta, revisadaPor: req.auth.email, revisadaEn: new Date(), updatedAt: new Date() } },
      { returnDocument: 'after' },
    );
    if (!result) return res.status(409).json({ error: 'La cita ya fue revisada o no existe.' });
    res.json({ appointment: publicRecord(result) });
  } catch (error) { next(error); }
});

app.put('/api/appointments/:id', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Identificador de cita no válido.' });
    const appointment = parseAppointment(req.body, { requireFuture: false });
    const status = String(req.body.status || '');
    const respuesta = String(req.body.respuesta || '').trim();
    if (!appointment || !['pendiente', 'aceptada', 'rechazada', 'realizada'].includes(status) || respuesta.length > 500) {
      return res.status(400).json({ error: 'Revisa fecha, hora, motivo, estado y respuesta.' });
    }
    if (status === 'realizada' && appointment.fecha > new Date().toISOString().slice(0, 10)) return res.status(400).json({ error: 'Una cita futura no puede marcarse como realizada.' });
    const result = await req.db.collection('appointments').findOneAndUpdate(
      { _id: new ObjectId(req.params.id) },
      { $set: { ...appointment, status, respuesta, updatedAt: new Date(), revisadaPor: req.auth.email, revisadaEn: new Date() } },
      { returnDocument: 'after' },
    );
    if (!result) return res.status(404).json({ error: 'No se encontró la cita.' });
    res.json({ appointment: publicRecord(result) });
  } catch (error) { next(error); }
});

app.get('/api/clients', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    const clients = await req.db.collection('clients').find({}).sort({ nombre: 1 }).toArray();
    res.json({ clients: clients.map(publicRecord) });
  } catch (error) { next(error); }
});

app.post('/api/clients', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    const client = parseClient(req.body);
    if (!client) return res.status(400).json({ error: 'Revisa nombre, correo, visitas y última compra.' });
    const document = { ...client, updatedAt: new Date() };
    const result = await req.db.collection('clients').insertOne(document);
    res.status(201).json({ client: publicRecord({ ...document, _id: result.insertedId }) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Ya existe un cliente con ese correo.' });
    next(error);
  }
});

app.put('/api/clients/:id', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Identificador de cliente no válido.' });
    const client = parseClient(req.body);
    if (!client) return res.status(400).json({ error: 'Revisa nombre, correo, visitas y última compra.' });
    const result = await req.db.collection('clients').findOneAndUpdate(
      { _id: new ObjectId(req.params.id) }, { $set: { ...client, updatedAt: new Date() } }, { returnDocument: 'after' },
    );
    if (!result) return res.status(404).json({ error: 'No se encontró el cliente.' });
    res.json({ client: publicRecord(result) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Ya existe un cliente con ese correo.' });
    next(error);
  }
});

app.delete('/api/clients/:id', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Identificador de cliente no válido.' });
    const result = await req.db.collection('clients').deleteOne({ _id: new ObjectId(req.params.id) });
    if (!result.deletedCount) return res.status(404).json({ error: 'No se encontró el cliente.' });
    res.status(204).end();
  } catch (error) { next(error); }
});

app.get('/api/settings', authenticate, requireAdministrator, async (req, res, next) => {
  try {
    const settings = await req.db.collection('settings').findOne({ _id: 'store' });
    res.json({ settings: publicRecord(settings) });
  } catch (error) { next(error); }
});

app.put('/api/settings', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    const nombreNegocio = String(req.body.nombreNegocio || '').trim();
    const correo = String(req.body.correo || '').trim().toLowerCase();
    const moneda = String(req.body.moneda || '');
    if (!nombreNegocio || nombreNegocio.length > 120 || !/^\S+@\S+\.\S+$/.test(correo) || !['MXN', 'USD'].includes(moneda)) {
      return res.status(400).json({ error: 'Revisa el nombre, correo y moneda.' });
    }
    const settings = { _id: 'store', nombreNegocio, correo, moneda, updatedAt: new Date() };
    await req.db.collection('settings').replaceOne({ _id: 'store' }, settings, { upsert: true });
    res.json({ settings: publicRecord(settings) });
  } catch (error) { next(error); }
});

app.get('/api/users', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    const users = await req.db.collection('users').find({}, { projection: { passwordHash: 0 } }).sort({ name: 1 }).toArray();
    const nutritionists = new Map(users.filter((account) => account.role === 'administrador').map((account) => [account._id.toString(), account]));
    const normalizedUsers = users.map((account) => {
      const nutritionist = nutritionists.get(account.nutriologoId);
      return publicUser({ ...account, nutriologoName: nutritionist?.name || account.nutriologoName, nutriologoEmail: nutritionist?.email || account.nutriologoEmail });
    });
    res.json({ users: normalizedUsers });
  } catch (error) { next(error); }
});

app.post('/api/users', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const role = String(req.body.role || '');
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 10 || !roles.includes(role)) {
      return res.status(400).json({ error: 'Indica nombre, correo válido, contraseña de al menos 10 caracteres y un rol válido.' });
    }
    let nutritionistFields = {};
    if (role === 'usuario') {
      const nutritionistId = String(req.body.nutriologoId || '');
      if (!ObjectId.isValid(nutritionistId)) return res.status(400).json({ error: 'Selecciona el nutriólogo responsable del paciente.' });
      const nutritionist = await req.db.collection('users').findOne({ _id: new ObjectId(nutritionistId), role: 'administrador', active: { $ne: false } });
      if (!nutritionist) return res.status(400).json({ error: 'El nutriólogo seleccionado no existe o está inactivo.' });
      nutritionistFields = { nutriologoId: nutritionist._id.toString(), nutriologoName: nutritionist.name, nutriologoEmail: nutritionist.email };
    }
    const user = { name, email, role, ...nutritionistFields, passwordHash: await hashPassword(password), active: true, createdAt: new Date() };
    const result = await req.db.collection('users').insertOne(user);
    res.status(201).json({ user: publicUser({ ...user, _id: result.insertedId }) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
    next(error);
  }
});

app.put('/api/users/:id', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Identificador de usuario no válido.' });
    const id = new ObjectId(req.params.id);
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const role = String(req.body.role || '');
    const password = String(req.body.password || '');
    const active = req.body.active === true;
    if (!name || name.length > 100 || !/^\S+@\S+\.\S+$/.test(email) || !roles.includes(role)) return res.status(400).json({ error: 'Indica nombre, correo válido y rol.' });
    if (password && password.length < 10) return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 10 caracteres.' });
    const target = await req.db.collection('users').findOne({ _id: id });
    if (!target) return res.status(404).json({ error: 'No se encontró la cuenta.' });
    let nutritionistFields = {};
    if (role === 'usuario') {
      const nutritionistId = String(req.body.nutriologoId || target.nutriologoId || '');
      if (!ObjectId.isValid(nutritionistId)) return res.status(400).json({ error: 'Selecciona el nutriólogo responsable del paciente.' });
      const nutritionist = await req.db.collection('users').findOne({ _id: new ObjectId(nutritionistId), role: 'administrador', active: { $ne: false } });
      if (!nutritionist) return res.status(400).json({ error: 'El nutriólogo seleccionado no existe o está inactivo.' });
      nutritionistFields = { nutriologoId: nutritionist._id.toString(), nutriologoName: nutritionist.name, nutriologoEmail: nutritionist.email };
    }
    const isSelf = req.auth.sub === id.toString();
    if (isSelf && (!active || role !== 'superusuario')) return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta ni quitarte el rol de superusuario.' });
    if (target.role === 'superusuario' && (!active || role !== 'superusuario')) {
      const activeSuperusers = await req.db.collection('users').countDocuments({ role: 'superusuario', active: { $ne: false } });
      if (activeSuperusers <= 1) return res.status(409).json({ error: 'Debe permanecer al menos un superusuario activo.' });
    }
    const update = { $set: { name, email, role, active, ...nutritionistFields }, ...(role !== 'usuario' ? { $unset: { nutriologoId: '', nutriologoName: '', nutriologoEmail: '' } } : {}) };
    if (password) update.$set.passwordHash = await hashPassword(password);
    const result = await req.db.collection('users').findOneAndUpdate({ _id: id }, update, { returnDocument: 'after' });
    res.json({ user: publicUser(result) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
    next(error);
  }
});

app.delete('/api/users/:id', authenticate, requireSuperuser, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Identificador de usuario no válido.' });
    const id = new ObjectId(req.params.id);
    if (req.auth.sub === id.toString()) return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta.' });
    const target = await req.db.collection('users').findOne({ _id: id });
    if (!target) return res.status(404).json({ error: 'No se encontró la cuenta.' });
    if (target.role === 'superusuario' && target.active !== false) {
      const activeSuperusers = await req.db.collection('users').countDocuments({ role: 'superusuario', active: { $ne: false } });
      if (activeSuperusers <= 1) return res.status(409).json({ error: 'Debe permanecer al menos un superusuario activo.' });
    }
    await req.db.collection('users').deleteOne({ _id: id });
    res.status(204).end();
  } catch (error) { next(error); }
});

app.use((error, req, res, next) => {
  console.error(error.message);
  res.status(500).json({ error: 'Ocurrió un error en el servidor.' });
});

async function start() {
  if (!secret || secret.length < 32) throw new Error('AUTH_SECRET debe tener al menos 32 caracteres en Backend/.env');
  const port = Number(process.env.PORT || 4000);
  const server = app.listen(port, () => console.log(`API disponible en http://localhost:${port}`));
  const runScheduledBackup = async () => {
    try {
      const db = await connectToMongoDB();
      await ensureBootstrapAccounts(db);
      await ensureBusinessData(db);
      const filename = await createScheduledBackup(db);
      console.log(`Respaldo cifrado creado: ${filename}`);
    } catch (error) { console.error(`No fue posible crear el respaldo programado: ${error.message}`); }
  };
  const hours = Number(process.env.VITTA_BACKUP_INTERVAL_HOURS || 24);
  const intervalMs = Math.min(720, Math.max(1, Number.isFinite(hours) ? hours : 24)) * 60 * 60 * 1000;
  const backupTimer = setInterval(runScheduledBackup, intervalMs);
  backupTimer.unref();
  runScheduledBackup();
  const shutdown = async () => { clearInterval(backupTimer); server.close(); await disconnectFromMongoDB(); process.exit(0); };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => { console.error(error.message); process.exit(1); });
