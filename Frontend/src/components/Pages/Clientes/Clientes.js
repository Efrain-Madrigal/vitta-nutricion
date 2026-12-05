import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../App';
import { authApi } from '../../../authApi';
import { normalizarBusqueda } from '../../../demoData';
import RecordEditor from '../RecordEditor';
import Loader from '../../Loaders/Loaders';
import '../Pages.css';

const clientFields = [
  { name: 'nombre', label: 'Nombre del cliente' },
  { name: 'correo', label: 'Correo electrónico', type: 'email' },
  { name: 'visitas', label: 'Visitas', type: 'number', min: '0', step: '1' },
  { name: 'ultimaCompra', label: 'Última compra' },
];

function Clientes() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [busqueda, setBusqueda] = useState(() => searchParams.get('q') || '');
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const token = window.localStorage.getItem('la-nutria-token');
  const canEdit = user?.role === 'administrador' || user?.role === 'superusuario';
  const canDelete = user?.role === 'superusuario';

  const loadClients = useCallback(async () => {
    setError('');
    try { const result = await authApi.clients(window.localStorage.getItem('la-nutria-token')); setClientes(result.clients); }
    catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { setBusqueda(searchParams.get('q') || ''); }, [searchParams]);
  useEffect(() => { loadClients(); }, [loadClients]);

  const lista = useMemo(() => {
    const termino = normalizarBusqueda(busqueda);
    return clientes.filter((cliente) => normalizarBusqueda(`${cliente.nombre} ${cliente.correo}`).includes(termino));
  }, [busqueda, clientes]);

  async function saveClient(values) {
    const data = { ...values, visitas: Number(values.visitas) };
    if (editing.id) await authApi.updateClient(token, editing.id, data);
    else await authApi.createClient(token, data);
    setEditing(null);
    await loadClients();
  }

  async function deleteClient(client) {
    if (!window.confirm(`¿Eliminar a ${client.nombre}?`)) return;
    setError('');
    try { await authApi.deleteClient(token, client.id); await loadClients(); }
    catch (requestError) { setError(requestError.message); }
  }

  return (
    <section className="page-container">
      <header className="page-heading"><div><p className="page-eyebrow">RELACIONES</p><h1>Clientes</h1><p>Consulta información de contacto y actividad de tus clientes.</p></div><span className="page-count">{clientes.length} clientes</span></header>
      <div className="page-toolbar">
        <label className="search-field"><span className="sr-only">Buscar clientes</span><input value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder="Buscar por nombre o correo" /></label>
        {canEdit ? <button className="primary-button" type="button" onClick={() => setEditing({ nombre: '', correo: '', visitas: '', ultimaCompra: '' })}>Agregar cliente</button> : <span className="demo-note">Solo consulta</span>}
      </div>
      {error && <p className="data-error" role="alert">{error}</p>}
      {loading ? <Loader message="Cargando clientes…" compact /> : <div className="data-card table-scroll">
        <table className="data-table">
          <thead><tr><th>Cliente</th><th>Correo electrónico</th><th>Visitas</th><th>Última compra</th><th>Estado</th>{canEdit && <th>Acciones</th>}</tr></thead>
          <tbody>
            {lista.map((cliente) => <tr key={cliente.id}>
              <td className="cell-primary"><span className="client-avatar" aria-hidden="true">{cliente.nombre.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span>{cliente.nombre}</td>
              <td>{cliente.correo}</td><td>{cliente.visitas}</td><td>{cliente.ultimaCompra || '—'}</td><td><span className="status-pill status-ok">Activo</span></td>
              {canEdit && <td className="row-actions"><button type="button" onClick={() => setEditing({ ...cliente })}>Editar</button>{canDelete && <button className="danger-action" type="button" onClick={() => deleteClient(cliente)}>Eliminar</button>}</td>}
            </tr>)}
            {!lista.length && <tr><td className="empty-state" colSpan={canEdit ? 6 : 5}>{clientes.length ? 'No se encontraron clientes.' : 'No hay clientes registrados.'}</td></tr>}
          </tbody>
        </table>
      </div>}
      {editing && <RecordEditor title={editing.id ? 'Editar cliente' : 'Agregar cliente'} fields={clientFields} initialValues={editing} onCancel={() => setEditing(null)} onSave={saveClient} />}
    </section>
  );
}

export default Clientes;
