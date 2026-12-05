import React, { useState } from 'react';
import { FaEye, FaEyeSlash, FaLock, FaUser } from 'react-icons/fa';
import { useAuth } from '../../../App';
import vittaMark from '../../../Assets/Image/vitta-mark.png';
import Dna3D from '../../Dna3D/Dna3D';
import './Login.css';

function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    login(email, password).catch((requestError) => setError(requestError.message)).finally(() => setSubmitting(false));
  }

  return (
    <main className="login-page">
      <Dna3D />
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-brand"><img src={vittaMark} alt="" /><div className="login-brand-copy"><span>Vitta</span><small>Nutrición inteligente</small></div></div>
        <p className="login-eyebrow">SISTEMA DE GESTIÓN</p>
        <h1 id="login-title">Qué gusto verte</h1>
        <p className="login-intro">Inicia sesión para continuar a tu espacio de trabajo.</p>
        <form onSubmit={handleSubmit}>
          <label htmlFor="login-email">Correo electrónico</label>
          <div className="login-input-wrap"><FaUser aria-hidden="true" /><input id="login-email" type="email" autoComplete="username" placeholder="tu@correo.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
          <label htmlFor="login-password">Contraseña</label>
          <div className="login-input-wrap"><FaLock aria-hidden="true" /><input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Ingresa tu contraseña" value={password} onChange={(event) => setPassword(event.target.value)} required /><button className="password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{showPassword ? <FaEyeSlash /> : <FaEye />}</button></div>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button className="login-submit" type="submit" disabled={submitting}>{submitting ? 'Verificando…' : 'Entrar'}</button>
        </form>
        <p className="login-notice">Tu acceso depende del rol asignado a tu cuenta. Si necesitas acceso, contacta al superusuario.</p>
      </section>
    </main>
  );
}

export default Login;
