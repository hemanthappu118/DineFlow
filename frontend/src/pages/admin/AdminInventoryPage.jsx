import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, AlertTriangle } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import ConfirmDialog from '../../components/ConfirmDialog';

const EMPTY_INV = {
  itemName: '',
  category: 'Pantry',
  quantity: 10,
  unit: 'kg',
  minThreshold: 5,
  costPerUnit: 0,
  supplier: '',
};

export default function AdminInventoryPage() {
  const [items, setItems] = useState([]);
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_INV);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { showToast } = useToast();

  const loadInventory = () => {
    adminService
      .getInventory({ lowStockOnly: lowOnly ? 'true' : undefined })
      .then((res) => setItems(res.items || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadInventory();
  }, [lowOnly]);

  const openModal = (item = null) => {
    setEditing(item);
    setForm(
      item
        ? {
            itemName: item.itemName,
            category: item.category || 'General',
            quantity: item.quantity,
            unit: item.unit,
            minThreshold: item.minThreshold,
            costPerUnit: item.costPerUnit || 0,
            supplier: item.supplier || '',
          }
        : EMPTY_INV
    );
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await adminService.updateInventoryItem(editing._id, form);
        showToast('Inventory updated.', 'success');
      } else {
        await adminService.createInventoryItem(form);
        showToast('Inventory item added.', 'success');
      }
      setModalOpen(false);
      loadInventory();
    } catch (err) {
      showToast(err.response?.data?.message || 'Invalid stock update.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminService.deleteInventoryItem(deleteTarget._id);
      showToast('Inventory item deleted.', 'info');
      setDeleteTarget(null);
      loadInventory();
    } catch (err) {
      showToast(err.response?.data?.message || 'Delete failed.', 'error');
    }
  };

  if (loading) return <Loader text="Loading kitchen inventory..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventory Management</h1>
          <p className="page-subtitle">Track ingredient stock, thresholds, and low-stock alerts</p>
        </div>
        <div style={{ display: 'flex', gap: '0.7rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', fontSize: '0.9rem' }}>
            <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
            <span>Low Stock Only</span>
          </label>
          <button className="btn btn-primary" onClick={() => openModal()}>
            <Plus size={16} /> Add Ingredient
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Ingredient</th>
              <th>Category</th>
              <th>Stock</th>
              <th>Min Threshold</th>
              <th>Unit Cost</th>
              <th>Supplier</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const isLow = item.quantity <= item.minThreshold;
              return (
                <tr key={item._id}>
                  <td><strong>{item.itemName}</strong></td>
                  <td>{item.category}</td>
                  <td>{Number(Number(item.quantity).toFixed(2))} {item.unit}</td>
                  <td>{item.minThreshold} {item.unit}</td>
                  <td>₹{Number(item.costPerUnit).toFixed(0)}</td>
                  <td>{item.supplier || '—'}</td>
                  <td>
                    {isLow ? (
                      <span className="badge badge-danger">
                        <AlertTriangle size={12} /> Low Stock
                      </span>
                    ) : (
                      <span className="badge badge-success">Healthy</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button className="btn btn-outline btn-sm" onClick={() => openModal(item)}><Edit2 size={14} /></button>
                      <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(item)}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="modal-backdrop">
          <form className="modal-card" onSubmit={handleSubmit}>
            <h3 style={{ marginBottom: '1rem' }}>{editing ? 'Update Stock Item' : 'Add Stock Item'}</h3>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Item Name</label>
                <input className="form-control" value={form.itemName} onChange={(e) => setForm({ ...form, itemName: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Category</label>
                <input className="form-control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Quantity</label>
                <input type="number" min={0} step="0.1" className="form-control" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Unit</label>
                <select className="form-control" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                  {['kg', 'g', 'l', 'ml', 'pcs', 'packs'].map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Min Threshold</label>
                <input type="number" min={0} step="0.1" className="form-control" value={form.minThreshold} onChange={(e) => setForm({ ...form, minThreshold: Number(e.target.value) })} required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Cost Per Unit (₹)</label>
                <input type="number" min={0} className="form-control" value={form.costPerUnit} onChange={(e) => setForm({ ...form, costPerUnit: Number(e.target.value) })} />
              </div>
              <div className="form-group">
                <label className="form-label">Supplier</label>
                <input className="form-control" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.75rem' }}>
              <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Inventory Item?"
        message={`Remove "${deleteTarget?.itemName}" from inventory?`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
