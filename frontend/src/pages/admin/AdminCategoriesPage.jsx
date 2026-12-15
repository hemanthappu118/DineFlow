import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { menuService } from '../../services/menuService';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', displayOrder: 0, isActive: true });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { showToast } = useToast();

  const loadCategories = () => {
    menuService
      .getCategories()
      .then((res) => setCategories(res.categories || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const openModal = (cat = null) => {
    setEditing(cat);
    setForm(
      cat
        ? { name: cat.name, description: cat.description || '', displayOrder: cat.displayOrder || 0, isActive: cat.isActive }
        : { name: '', description: '', displayOrder: categories.length + 1, isActive: true }
    );
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await menuService.updateCategory(editing._id, form);
        showToast('Category updated.', 'success');
      } else {
        await menuService.createCategory(form);
        showToast('Category created.', 'success');
      }
      setModalOpen(false);
      loadCategories();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save category.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await menuService.deleteCategory(deleteTarget._id);
      showToast('Category deleted.', 'info');
      setDeleteTarget(null);
      loadCategories();
    } catch (err) {
      showToast(err.response?.data?.message || 'Cannot delete category.', 'error');
    }
  };

  if (loading) return <Loader text="Loading categories..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Category Management</h1>
          <p className="page-subtitle">Organize menu sections and display ordering</p>
        </div>
        <button className="btn btn-primary" onClick={() => openModal()}>
          <Plus size={16} /> Add Category
        </button>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Name</th>
              <th>Description</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => (
              <tr key={cat._id}>
                <td>{cat.displayOrder}</td>
                <td><strong>{cat.name}</strong></td>
                <td style={{ color: 'var(--text-muted)' }}>{cat.description || '—'}</td>
                <td>
                  <span className={`badge ${cat.isActive ? 'badge-success' : 'badge-muted'}`}>
                    {cat.isActive ? 'Active' : 'Hidden'}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button className="btn btn-outline btn-sm" onClick={() => openModal(cat)}><Edit2 size={14} /></button>
                    <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(cat)}><Trash2 size={14} /></button>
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
            <h3 style={{ marginBottom: '1rem' }}>{editing ? 'Edit Category' : 'New Category'}</h3>
            <div className="form-group">
              <label className="form-label">Category Name</label>
              <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea rows={2} className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Display Order</label>
                <input type="number" className="form-control" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                <span>Active</span>
              </label>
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
        title="Delete Category?"
        message={`Delete "${deleteTarget?.name}"?`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
