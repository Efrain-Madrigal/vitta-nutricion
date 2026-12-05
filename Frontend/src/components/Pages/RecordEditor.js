import React, { useEffect, useState } from 'react';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import './RecordEditor.css';

function RecordEditor({ title, fields, initialValues, onCancel, onSave }) {
  const [values, setValues] = useState(initialValues);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    function onKeyDown(event) { if (event.key === 'Escape') onCancel(); }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  async function submit(event) {
    event.preventDefault(); setSaving(true); setError('');
    try { await onSave(values); }
    catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  return <div className="record-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
    <section className="record-modal" role="dialog" aria-modal="true" aria-labelledby="record-modal-title">
      <div className="record-modal-heading"><h2 id="record-modal-title">{title}</h2><button type="button" aria-label="Cerrar" onClick={onCancel}>×</button></div>
      <form onSubmit={submit}>
        {fields.map((field) => <label className={`record-modal-field${field.type === 'checkbox' ? ' record-modal-checkbox' : ''}`} key={field.name}><span>{field.label}</span>
          {field.options ? <select autoFocus={field === fields[0]} value={values[field.name] ?? ''} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}>{field.options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</select>
            : field.type === 'checkbox' ? <input type="checkbox" checked={Boolean(values[field.name])} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.checked }))} />
              : field.type === 'textarea' ? <textarea autoFocus={field === fields[0]} rows={4} maxLength={field.maxLength} value={values[field.name] ?? ''} required={field.required !== false} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))} />
                : field.type === 'password' ? <div className="record-modal-password"><input type={showPassword ? 'text' : 'password'} minLength={field.minLength} autoComplete="new-password" value={values[field.name] ?? ''} required={field.required !== false} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))} /><button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Ocultar nueva contraseña' : 'Mostrar nueva contraseña'} aria-pressed={showPassword}>{showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}</button></div>
                  : <input autoFocus={field === fields[0]} type={field.type || 'text'} step={field.step} min={field.min} max={field.max} minLength={field.minLength} maxLength={field.maxLength} value={values[field.name] ?? ''} required={field.required !== false} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))} />}
          {field.helpText && <small className="record-modal-help">{field.helpText}</small>}
        </label>)}
        {error && <p className="record-modal-error" role="alert">{error}</p>}
        <div className="record-modal-actions"><button className="record-secondary-button" type="button" onClick={onCancel}>Cancelar</button><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button></div>
      </form>
    </section>
  </div>;
}

export default RecordEditor;
