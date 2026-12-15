import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, PlusCircle, CheckCircle2, UserCheck } from 'lucide-react';
import { tableService } from '../../services/tableService';
import { useSocket } from '../../hooks/useSocket';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import StatusBadge from '../../components/StatusBadge';

export default function WaiterTablesPage() {
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const { socket } = useSocket();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const loadTables = useCallback(() => {
    tableService
      .getTables()
      .then((res) => setTables(res.tables || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  useEffect(() => {
    if (!socket) return;
    socket.on('table:updated', loadTables);
    return () => socket.off('table:updated', loadTables);
  }, [socket, loadTables]);

  const handleStatusChange = async (table, status, action = '') => {
    try {
      const res = await tableService.updateTableStatus(table._id, { status, action });
      showToast(res.message, 'success');
      loadTables();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update table status.', 'error');
    }
  };

  if (loading) return <Loader text="Loading restaurant floor..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Table Management</h1>
          <p className="page-subtitle">Seat walk-in customers, monitor occupancy, or start table orders</p>
        </div>
      </div>

      <div className="grid-3">
        {tables.map((table) => (
          <div
            key={table._id}
            className="card"
            style={{
              borderColor:
                table.status === 'occupied'
                  ? 'rgba(239, 68, 68, 0.45)'
                  : table.status === 'reserved'
                  ? 'rgba(245, 158, 11, 0.45)'
                  : 'rgba(16, 185, 129, 0.4)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.25rem' }}>{table.tableNumber}</h3>
              <StatusBadge status={table.status} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '0.85rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Users size={15} /> {table.capacity} Seats
              </span>
              <span style={{ textTransform: 'uppercase' }}>{table.location}</span>
            </div>

            {table.currentOrder && (
              <div style={{ padding: '0.55rem 0.75rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-secondary)', fontSize: '0.82rem', marginBottom: '0.85rem' }}>
                Active Order: <strong>{table.currentOrder.orderNumber}</strong> ({table.currentOrder.status})
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {table.status === 'available' && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleStatusChange(table, 'occupied', 'seat')}
                >
                  <UserCheck size={14} /> Seat Guests
                </button>
              )}

              <button
                className="btn btn-primary btn-sm"
                onClick={() => navigate(`/waiter/create-order?tableId=${table._id}`)}
              >
                <PlusCircle size={14} /> Create Order
              </button>

              {table.status !== 'available' && (
                <button
                  className="btn btn-success btn-sm"
                  onClick={() => handleStatusChange(table, 'available')}
                >
                  <CheckCircle2 size={14} /> Free Table
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
