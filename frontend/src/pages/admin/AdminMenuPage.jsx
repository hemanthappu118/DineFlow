import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Upload, Search } from 'lucide-react';
import { menuService } from '../../services/menuService';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import ConfirmDialog from '../../components/ConfirmDialog';

const FALLBACK_IMAGE = '/uploads/seed/fallback.svg';
const CUISINES = ['Indian', 'Italian', 'Chinese', 'Mexican', 'Japanese', 'Thai', 'American', 'Korean'];
const SPICE_LEVELS = ['None', 'Mild', 'Medium', 'Spicy'];

const INITIAL_FORM = {
  name: '',
  description: '',
  ingredientsText: '',
  price: '',
  cuisine: 'Indian',
  category: '',
  spiceLevel: 'Medium',
  preparationTime: 15,
  isVeg: true,
  isAvailable: true,
  isPopular: false,
  tags: '',
  image: '',
};

export default function AdminMenuPage() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [cuisineFilter, setCuisineFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { showToast } = useToast();

  const loadAll = () => {
    Promise.all([menuService.getItems(), menuService.getCategories({ activeOnly: 'true' })])
      .then(([iRes, cRes]) => {
        setItems(iRes.items || []);
        setCategories(cRes.categories || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openCreate = () => {
    setEditingItem(null);
    setForm({ ...INITIAL_FORM, category: categories[0]?._id || '' });
    setImageFile(null);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setForm({
      name: item.name,
      description: item.description || '',
      ingredientsText: item.ingredientsText || '',
      price: item.price,
      cuisine: item.cuisine || 'Indian',
      category: item.category?._id || categories[0]?._id || '',
      spiceLevel: item.spiceLevel || 'Medium',
      preparationTime: item.preparationTime || 15,
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      isPopular: Boolean(item.isPopular),
      tags: (item.tags || []).join(', '),
      image: item.image || '',
    });
    setImageFile(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const fd = new FormData();
      Object.entries(form).forEach(([key, val]) => {
        fd.append(key, val);
      });
      if (imageFile) {
        fd.append('imageFile', imageFile);
      }

      if (editingItem) {
        await menuService.updateItem(editingItem._id, fd);
        showToast('Menu item updated.', 'success');
      } else {
        await menuService.createItem(fd);
        showToast('Menu item created.', 'success');
      }

      setModalOpen(false);
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save menu item.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await menuService.deleteItem(deleteTarget._id);
      showToast('Menu item deleted.', 'info');
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete item.', 'error');
    }
  };

  if (loading) return <Loader text="Loading menu catalog..." />;

  const filteredItems = items.filter((item) => {
    if (cuisineFilter !== 'all' && item.cuisine !== cuisineFilter) return false;
    if (categoryFilter !== 'all' && item.category?._id !== categoryFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      (item.cuisine || '').toLowerCase().includes(q) ||
      (item.category?.name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Menu Management ({filteredItems.length} / {items.length})</h1>
          <p className="page-subtitle">Manage cuisines, categories, pricing, popular picks, and food photos</p>
        </div>
        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="form-control"
              style={{ paddingLeft: '2.2rem', width: '190px' }}
              placeholder="Search menu..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="form-control" style={{ width: 'auto' }} value={cuisineFilter} onChange={(e) => setCuisineFilter(e.target.value)}>
            <option value="all">All Cuisines</option>
            {CUISINES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="form-control" style={{ width: 'auto' }} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="all">All Categories</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
          <button className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Add Menu Item
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Dish</th>
              <th>Cuisine</th>
              <th>Category</th>
              <th>Price</th>
              <th>Type</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.map((item) => (
              <tr key={item._id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                    <img
                      src={item.image || FALLBACK_IMAGE}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        if (!e.currentTarget.src.endsWith(FALLBACK_IMAGE)) {
                          e.currentTarget.src = FALLBACK_IMAGE;
                        }
                      }}
                      style={{ width: '46px', height: '46px', borderRadius: '8px', objectFit: 'cover' }}
                    />
                    <div>
                      <strong>{item.name}</strong>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {item.preparationTime} mins {item.isPopular ? '· Popular' : ''}
                      </div>
                    </div>
                  </div>
                </td>
                <td><span className="badge badge-warning">{item.cuisine || 'Indian'}</span></td>
                <td>{item.category?.name || '—'}</td>
                <td><strong>₹{Number(item.price).toFixed(0)}</strong></td>
                <td>
                  <span className={`badge ${item.isVeg ? 'badge-success' : 'badge-danger'}`}>
                    {item.isVeg ? 'Veg' : 'Non-Veg'}
                  </span>
                </td>
                <td>
                  <span className={`badge ${item.isAvailable ? 'badge-success' : 'badge-muted'}`}>
                    {item.isAvailable ? 'Available' : 'Unavailable'}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button className="btn btn-outline btn-sm" onClick={() => openEdit(item)}>
                      <Edit2 size={14} />
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(item)}>
                      <Trash2 size={14} />
                    </button>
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
            <h3 style={{ marginBottom: '1rem' }}>{editingItem ? 'Edit Menu Item' : 'Add New Menu Item'}</h3>

            <div className="form-group">
              <label className="form-label">Dish Name</label>
              <input
                type="text"
                className="form-control"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Cuisine</label>
                <select
                  className="form-control"
                  value={form.cuisine}
                  onChange={(e) => setForm({ ...form, cuisine: e.target.value })}
                >
                  {CUISINES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Category</label>
                <select
                  className="form-control"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  required
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Price (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  className="form-control"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Spice Level</label>
                <select
                  className="form-control"
                  value={form.spiceLevel}
                  onChange={(e) => setForm({ ...form, spiceLevel: e.target.value })}
                >
                  {SPICE_LEVELS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea
                rows={2}
                className="form-control"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Key Ingredients</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Paneer, tomato puree, butter, cashew cream"
                value={form.ingredientsText}
                onChange={(e) => setForm({ ...form, ingredientsText: e.target.value })}
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Prep Time (mins)</label>
                <input
                  type="number"
                  min={1}
                  className="form-control"
                  value={form.preparationTime}
                  onChange={(e) => setForm({ ...form, preparationTime: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Image URL (optional)</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="https://..."
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label"><Upload size={14} /> Or Upload Dish Photo (JPG/PNG/WEBP, max 3MB)</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="form-control"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              />
            </div>

            <div style={{ display: 'flex', gap: '1.1rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.isVeg} onChange={(e) => setForm({ ...form, isVeg: e.target.checked })} />
                <span>Vegetarian</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} />
                <span>Available</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.isPopular} onChange={(e) => setForm({ ...form, isPopular: e.target.checked })} />
                <span>Popular Pick</span>
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
              <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Item'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Menu Item?"
        message={`Remove "${deleteTarget?.name}" from the menu?`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
