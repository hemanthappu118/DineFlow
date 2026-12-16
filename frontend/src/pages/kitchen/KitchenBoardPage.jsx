import { useCallback, useEffect, useState } from 'react';
import { ChefHat, Clock, CheckCircle2, Flame, BellRing, Utensils } from 'lucide-react';
import { orderService } from '../../services/orderService';
import { useSocket } from '../../hooks/useSocket';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';

/**
 * Kitchen Display System (KDS) supporting Overview Dashboard and dedicated status queues:
 * - all (Dashboard)
 * - incoming (pending / accepted)
 * - preparing
 * - ready
 * - completed (served)
 */
export default function KitchenBoardPage({ mode = 'all', title = 'Kitchen Display System' }) {
  const [kots, setKots] = useState([]);
  const [loading, setLoading] = useState(true);
  const { socket } = useSocket();
  const { showToast } = useToast();

  const loadKots = useCallback(() => {
    orderService
      .getKots()
      .then((res) => setKots(res.kots || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadKots();
  }, [loadKots]);

  useEffect(() => {
    if (!socket) return;

    const handleNewOrder = (payload) => {
      showToast(
        `New KOT ${payload?.kot?.kotNumber} received for Table ${payload?.kot?.tableNumber}!`,
        'warning',
        5000
      );
      loadKots();
    };

    socket.on('order:new', handleNewOrder);
    socket.on('kot:updated', loadKots);
    socket.on('order:statusUpdated', loadKots);

    return () => {
      socket.off('order:new', handleNewOrder);
      socket.off('kot:updated', loadKots);
      socket.off('order:statusUpdated', loadKots);
    };
  }, [socket, loadKots, showToast]);

  const advanceKot = async (kotId, nextStatus) => {
    try {
      const res = await orderService.updateKotStatus(kotId, nextStatus);
      showToast(res.message, 'success');
      loadKots();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update KOT status.', 'error');
    }
  };

  if (loading) return <Loader text="Loading kitchen tickets..." />;

  const counts = {
    incoming: kots.filter((k) => ['pending', 'accepted'].includes(k.status)).length,
    preparing: kots.filter((k) => k.status === 'preparing').length,
    ready: kots.filter((k) => k.status === 'ready').length,
    completed: kots.filter((k) => k.status === 'served').length,
  };

  const visibleKots = kots.filter((k) => {
    if (mode === 'incoming') return ['pending', 'accepted'].includes(k.status);
    if (mode === 'preparing') return k.status === 'preparing';
    if (mode === 'ready') return k.status === 'ready';
    if (mode === 'completed') return k.status === 'served';
    return k.status !== 'served'; // Overview shows active kitchen queue
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-subtitle">Live Kitchen Order Tickets (KOT) synced in real time via Socket.IO</p>
        </div>
      </div>

      {mode === 'all' && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div><div className="kpi-label">Incoming Queue</div><div className="kpi-value" style={{ color: '#fbbf24' }}>{counts.incoming}</div></div>
            <div className="kpi-icon"><Clock size={20} /></div>
          </div>
          <div className="kpi-card">
            <div><div className="kpi-label">Preparing</div><div className="kpi-value" style={{ color: '#c084fc' }}>{counts.preparing}</div></div>
            <div className="kpi-icon"><Flame size={20} /></div>
          </div>
          <div className="kpi-card">
            <div><div className="kpi-label">Ready for Pickup</div><div className="kpi-value" style={{ color: '#34d399' }}>{counts.ready}</div></div>
            <div className="kpi-icon"><BellRing size={20} /></div>
          </div>
          <div className="kpi-card">
            <div><div className="kpi-label">Served Today</div><div className="kpi-value">{counts.completed}</div></div>
            <div className="kpi-icon"><Utensils size={20} /></div>
          </div>
        </div>
      )}

      {visibleKots.length === 0 ? (
        <EmptyState
          icon={ChefHat}
          title="No tickets in this queue"
          description="New customer or waiter orders appear here automatically in real time."
        />
      ) : (
        <div className="grid-3">
          {visibleKots.map((kot) => {
            const elapsedMin = Math.max(
              0,
              Math.floor((Date.now() - new Date(kot.createdAt).getTime()) / 60000)
            );

            return (
              <div
                key={kot._id}
                className="card"
                style={{
                  borderColor:
                    kot.priority === 'high'
                      ? 'rgba(239,68,68,0.6)'
                      : kot.status === 'ready'
                      ? 'rgba(16,185,129,0.5)'
                      : 'var(--border-accent)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {kot.kotNumber} · {kot.orderNumber}
                    </div>
                    <h2 style={{ fontSize: '1.3rem', color: 'var(--accent-gold)' }}>
                      {['Delivery', 'Takeaway'].includes(kot.tableNumber)
                        ? kot.tableNumber
                        : `Table ${kot.tableNumber}`}
                    </h2>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.3rem' }}>
                    <StatusBadge status={kot.status} />
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {elapsedMin}m ago {kot.priority === 'high' ? '· RUSH' : ''}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
                  {kot.items.map((item, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '0.6rem 0.75rem',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-secondary)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: '0.96rem' }}>
                        <span>{item.name}</span>
                        <span style={{ color: 'var(--accent-gold)' }}>× {item.quantity}</span>
                      </div>
                      {item.specialInstructions && (
                        <div style={{ fontSize: '0.8rem', color: '#fbbf24', marginTop: '0.2rem' }}>
                          Note: {item.specialInstructions}
                        </div>
                      )}
                    </div>
                  ))}
                  {kot.notes && (
                    <div style={{ fontSize: '0.82rem', color: '#fca5a5', padding: '0.45rem 0.65rem', background: 'rgba(239,68,68,0.1)', borderRadius: 'var(--radius-sm)' }}>
                      Order Note: {kot.notes}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {kot.status === 'pending' && (
                    <button
                      className="btn btn-secondary"
                      style={{ flex: 1 }}
                      onClick={() => advanceKot(kot._id, 'accepted')}
                    >
                      <CheckCircle2 size={15} /> Accept Order
                    </button>
                  )}
                  {(kot.status === 'pending' || kot.status === 'accepted') && (
                    <button
                      className="btn btn-primary"
                      style={{ flex: 1 }}
                      onClick={() => advanceKot(kot._id, 'preparing')}
                    >
                      <Flame size={15} /> Start Preparing
                    </button>
                  )}
                  {kot.status === 'preparing' && (
                    <button
                      className="btn btn-success"
                      style={{ flex: 1 }}
                      onClick={() => advanceKot(kot._id, 'ready')}
                    >
                      <BellRing size={15} /> Mark Ready
                    </button>
                  )}
                  {kot.status === 'ready' && (
                    <button
                      className="btn btn-outline"
                      style={{ flex: 1 }}
                      onClick={() => advanceKot(kot._id, 'served')}
                    >
                      <Utensils size={15} /> Mark Served
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
