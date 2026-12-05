import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../App';
import { authApi } from '../../../authApi';
import '../Pages.css';

const roleInfo = {
  superusuario: { label: 'Superusuario', description: 'Tienes acceso a todas las secciones y puedes administrar cuentas, registros y configuración.' },
  administrador: { label: 'Nutriólogo · Administrador', description: 'Puedes atender a tus pacientes, programar citas y registrar o editar su seguimiento.' },
  usuario: { label: 'Paciente · Usuario', description: 'Puedes consultar tus citas y el seguimiento nutricional asociado a tu cuenta.' },
};

function Perfil() {
  const { user } = useAuth();
  const [consent, setConsent] = useState(null);
  const [consentSaving, setConsentSaving] = useState(false);
  const [privacyMessage, setPrivacyMessage] = useState('');
  const [privacyError, setPrivacyError] = useState('');
  useEffect(() => {
    if (user?.role !== 'usuario') return;
    authApi.privacyConsent(window.localStorage.getItem('la-nutria-token')).then(({ consent: value }) => setConsent(value)).catch((error) => setPrivacyError(error.message));
  }, [user?.role]);
  async function acceptPrivacyNotice() {
    setConsentSaving(true); setPrivacyMessage(''); setPrivacyError('');
    try { const { consent: value } = await authApi.savePrivacyConsent(window.localStorage.getItem('la-nutria-token'), true); setConsent(value); setPrivacyMessage('Consentimiento registrado con fecha y versión del aviso.'); }
    catch (error) { setPrivacyError(error.message); }
    finally { setConsentSaving(false); }
  }
  const accountRole = roleInfo[user?.role] || roleInfo.usuario;
  return <section className="page-container profile-page">
    <header className="page-heading"><div><p className="page-eyebrow">TU ESPACIO EN VITTA</p><h1>Mi perfil</h1><p>Consulta la información de tu cuenta y el acceso asignado.</p></div></header>
    <article className="data-card profile-card">
      <div className="profile-avatar" aria-hidden="true">{user?.name?.slice(0, 1).toUpperCase() || 'V'}</div>
      <div className="profile-identity"><h2>{user?.name || 'Cuenta Vitta'}</h2><p>{user?.email || 'Sin correo asociado'}</p><span className="status-pill status-ok">Cuenta activa</span></div>
      <div className="profile-details">
        <div><span>Tipo de cuenta</span><strong>{accountRole.label}</strong></div>
        {user?.role === 'usuario' && <div><span>Nutriólogo responsable</span><strong>{user.nutriologoName || 'Pendiente de asignación'}</strong><small>{user.nutriologoEmail || ''}</small></div>}
        <div className="profile-role-description"><span>Acceso de la cuenta</span><p>{accountRole.description}</p></div>
      </div>
      <div className="profile-shortcuts"><Link to={user?.role === 'usuario' ? '/Citas' : '/Usuarios'}>{user?.role === 'usuario' ? 'Consultar mis citas' : 'Ir a usuarios'}</Link><Link to="/Seguimiento">Abrir seguimiento</Link></div>
    </article>
    {user?.role === 'usuario' && <article className="data-card privacy-consent-card"><div><h2>Privacidad de datos clínicos</h2><p>El nutriólogo asignado puede registrar y actualizar tu expediente nutricional. Tú y el superusuario pueden consultarlo; tu cuenta no puede editarlo. Tus datos se usan para la atención dentro de Vitta.</p><small>Versión del aviso: 1.0. Este registro deja constancia de tu aceptación y su fecha.</small></div>{consent?.accepted ? <span className="status-pill status-ok">Aceptado · {new Date(consent.acceptedAt).toLocaleDateString('es-MX')}</span> : <button type="button" disabled={consentSaving} onClick={acceptPrivacyNotice}>{consentSaving ? 'Guardando…' : 'Acepto el aviso de privacidad'}</button>}{privacyMessage && <p role="status">{privacyMessage}</p>}{privacyError && <p className="data-error" role="alert">{privacyError}</p>}</article>}
    <p className="profile-security-note">Para mantener tu cuenta segura, cierra sesión desde el menú de usuario cuando termines de usar Vitta.</p>
  </section>;
}

export default Perfil;
