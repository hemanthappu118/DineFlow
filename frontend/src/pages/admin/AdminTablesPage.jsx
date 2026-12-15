import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { tableService } from '../../services/tableService';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import StatusBadge from '../../components/StatusBadge';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function AdminTablesPage() {
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ tableNumber: '', capacity: 4, location: 'indoor' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { showToast } = useToast();

  const loadTables = () => {
    tableService
      .getTables()
      .then((res) => setTables(res.tables || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTables();
  }, []);

  const openModal = (table = null) => {
    setEditing(table);
    setForm(
      table
        ? { tableNumber: table.tableNumber, capacity: table.capacity, location: table.location }
        : { tableNumber: '', capacity: 4, location: 'indoor' }
    );
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await tableService.updateTable(editing._id, form);
        showToast('Table updated.', 'success');
      } else {
        await tableService.createTable(form);
        showToast('Table created with QR code!', 'success');
      }
      setModalOpen(false);
      loadTables();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save table.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await tableService.deleteTable(deleteTarget._id);
      showToast('Table deleted.', 'info');
      setDeleteTarget(null);
      loadTables();
    } catch (err) {
      showToast(err.response?.data?.message || 'Cannot delete table.', 'error');
    }
  };

  if (loading) return <Loader text="Loading restaurant tables..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Table Management</h1>
          <p className="page-subtitle">Configure dining tables, seating capacities, and zones</p>
        </div>
        <button className="btn btn-primary" onClick={() => openModal()}>
          <Plus size={16} /> Add Table
        </button>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Table #</th>
              <th>Capacity</th>
              <th>Location</th>
              <th>QR ID</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tables.map((t) => (
              <tr key={t._id}>
                <td><strong>{t.tableNumber}</strong></td>
                <td>{t.capacity} Guests</td>
                <td style={{ textTransform: 'uppercase' }}>{t.location}</td>
                <td><code>{t.qrIdentifier}</code></td>
                <td><StatusBadge status={t.status} /></td>
                <td>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button className="btn btn-outline btn-sm" onClick={() => openModal(t)}><Edit2 size={14} /></button>
                    <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(t)}><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="modal-backdrop">
          <form className="modal-card" onSubmit={handleSubmit}>
            <h3 style={{ marginBottom: '1rem' }}>{editing ? 'Edit Table' : 'Add Restaurant Table'}</h3>
            <div className="form-group">
              <label className="form-label">Table Number / Code</label>
              <input className="form-control" placeholder="e.g. T-07" value={form.tableNumber} onChange={(e) => setForm({ ...form, tableNumber: e.target.value })} required />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Capacity</label>
                <input type="number" min={1} max={24} className="form-control" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Zone</label>
                <select className="form-control" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })}>
                  <option value="indoor">Indoor</option>
                  <option value="outdoor">Outdoor</option>
                  <option value="vip">VIP Lounge</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.75rem' }}>
              <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save Table</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Table?"
        message={`Delete Table ${deleteTarget?.tableNumber}?`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
