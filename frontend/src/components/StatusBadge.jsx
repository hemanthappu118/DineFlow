const STATUS_CLASS_MAP = {
  available: 'badge-success',
  confirmed: 'badge-info',
  seated: 'badge-purple',
  pending: 'badge-warning',
  accepted: 'badge-info',
  preparing: 'badge-purple',
  ready: 'badge-success',
  served: 'badge-success',
  completed: 'badge-success',
  paid: 'badge-success',
  occupied: 'badge-danger',
  reserved: 'badge-warning',
  unpaid: 'badge-warning',
  cancelled: 'badge-danger',
  failed: 'badge-danger',
};

export default function StatusBadge({ status }) {
  const key = String(status || '').toLowerCase();
  const cls = STATUS_CLASS_MAP[key] || 'badge-muted';
  return <span className={`badge ${cls}`}>{status}</span>;
}
