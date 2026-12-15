import { useEffect, useState } from 'react';
import { UserPlus, Trash2 } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function AdminStaffPage() {
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: 'waiter' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { showToast } = useToast();

  const loadUsers = () => {
    adminService
      .getUsers({ role: roleFilter })
      .then((res) => setUsers(res.users || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers();
  }, [roleFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await adminService.createUser(form);
      showToast(res.message, 'success');
      setModalOpen(false);
      setForm({ name: '', email: '', phone: '', password: '', role: 'waiter' });
      loadUsers();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create account.', 'error');
    }
  };

  const toggleActive = async (user) => {
    try {
      await adminService.updateUser(user._id, { isActive: !user.isActive });
      showToast(`${user.name} is now ${!user.isActive ? 'active' : 'deactivated'}.`, 'info');
      loadUsers();
    } catch (err) {
      showToast(err.response?.data?.message || 'Update failed.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminService.deleteUser(deleteTarget._id);
      showToast('User removed.', 'info');
      setDeleteTarget(null);
      loadUsers();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not remove user.', 'error');
    }
  };

  if (loading) return <Loader text="Loading staff & customer directory..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Staff &amp; Customer Accounts</h1>
          <p className="page-subtitle">Manage Waiter, Kitchen, Admin staff and view registered Customers</p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <select className="form-control" style={{ width: 'auto' }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="all">All Roles</option>
            <option value="waiter">Waiters</option>
            <option value="kitchen">Kitchen Staff</option>
            <option value="admin">Administrators</option>
            <option value="customer">Customers</option>
          </select>
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <UserPlus size={16} /> Add Staff Member
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Role</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id}>
                <td><strong>{u.name}</strong></td>
                <td>{u.email}</td>
                <td>{u.phone || '—'}</td>
                <td><span className="badge badge-info">{u.role}</span></td>
                <td>
                  <span className={`badge ${u.isActive ? 'badge-success' : 'badge-danger'}`}>
                    {u.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button className="btn btn-outline btn-sm" onClick={() => toggleActive(u)}>
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(u)}>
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
          <form className="modal-card" onSubmit={handleCreate}>
            <h3 style={{ marginBottom: '1rem' }}>Create Staff / User Account</h3>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Email</label>
                <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Role</label>
                <select className="form-control" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option value="waiter">Waiter</option>
                  <option value="kitchen">Kitchen Staff</option>
                  <option value="admin">Administrator</option>
                  <option value="customer">Customer</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Temporary Password</label>
                <input type="password" minLength={6} className="form-control" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.75rem' }}>
              <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Create Account</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove User?"
        message={`Permanently remove ${deleteTarget?.name} (${deleteTarget?.role})?`}
        confirmText="Remove"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
