import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../App';
import { authApi } from '../../../authApi';
import Loader from '../../Loaders/Loaders';
import '../Pages.css';

const initialSettings = { nombreNegocio: 'Vitta', correo: 'contacto@lanutria.mx', moneda: 'MXN' };

function Configuracion() {
  const { user } = useAuth();
  const [settings, setSettings] = useState(initialSettings);
  const [loading, setLoading] = useState(true);
  const [guardado, setGuardado] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const canEdit = user?.role === 'superusuario';

  useEffect(() => {
    authApi.settings(window.localStorage.getItem('la-nutria-token'))
      .then(({ settings: stored }) => setSettings({ nombreNegocio: stored.nombreNegocio, correo: stored.correo, moneda: stored.moneda }))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  async function guardarConfiguracion(event) {
    event.preventDefault();
    if (!canEdit) return;
    setSaving(true); setError(''); setGuardado(false);
    try {
      const { settings: saved } = await authApi.saveSettings(window.localStorage.getItem('la-nutria-token'), settings);
      setSettings({ nombreNegocio: saved.nombreNegocio, correo: saved.correo, moneda: saved.moneda });
      setGuardado(true);
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  return (
    <section className="page-container">
      <header className="page-heading"><div><p className="page-eyebrow">PREFERENCIAS</p><h1>Configuración</h1><p>Consulta los datos del negocio y sus preferencias.</p></div></header>
      {!canEdit && <div className="report-notice">Vista de solo lectura. El superusuario puede modificar esta configuración.</div>}
      {error && <p className="data-error" role="alert">{error}</p>}
      {loading ? <Loader message="Cargando configuración…" compact /> : <form className="data-card settings-form" onSubmit={guardarConfiguracion}>
        <div className="section-heading"><div><h2>Datos del negocio</h2><p>Los cambios del superusuario se guardan en MongoDB.</p></div></div>
        <div className="settings-fields">
          <label className="form-field"><span>Nombre del negocio</span><input value={settings.nombreNegocio} disabled={!canEdit} onChange={(event) => { setSettings({ ...settings, nombreNegocio: event.target.value }); setGuardado(false); }} /></label>
          <label className="form-field"><span>Correo de contacto</span><input type="email" value={settings.correo} disabled={!canEdit} onChange={(event) => { setSettings({ ...settings, correo: event.target.value }); setGuardado(false); }} /></label>
          <label className="form-field"><span>Moneda</span><select value={settings.moneda} disabled={!canEdit} onChange={(event) => { setSettings({ ...settings, moneda: event.target.value }); setGuardado(false); }}><option value="MXN">Peso mexicano (MXN)</option><option value="USD">Dólar estadounidense (USD)</option></select></label>
        </div>
        {canEdit && <div className="settings-actions">{guardado && <span className="save-message" role="status">Configuración guardada.</span>}<button className="primary-button" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar cambios'}</button></div>}
      </form>}
    </section>
  );
}

export default Configuracion;
