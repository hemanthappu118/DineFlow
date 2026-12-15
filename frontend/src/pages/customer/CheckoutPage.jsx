import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, QrCode } from 'lucide-react';
import { useCart } from '../../hooks/useCart';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { tableService } from '../../services/tableService';
import { orderService } from '../../services/orderService';

export default function CheckoutPage() {
  const { items, tableContext, setTableContext, cartSubtotal, clearCart } = useCart();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tables, setTables] = useState([]);
  const [orderType, setOrderType] = useState('dine-in');
  const [selectedTableId, setSelectedTableId] = useState(tableContext?._id || '');
  const [guestName, setGuestName] = useState(user?.name || '');
  const [guestPhone, setGuestPhone] = useState(user?.phone || '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [idempotencyKey] = useState(() => `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    tableService.getTables().then((res) => {
      const list = res.tables || [];
      setTables(list);
      if (!selectedTableId && !tableContext && list.length > 0) {
        setSelectedTableId(list[0]._id);
      }
    });
  }, []);

  if (items.length === 0) {
    return (
      <div className="container page-section" style={{ maxWidth: '560px', textAlign: 'center' }}>
        <div className="card">
          <h2>Your cart is empty</h2>
          <p style={{ color: 'var(--text-muted)', margin: '0.5rem 0 1.25rem' }}>
            Please add items from the menu before checking out.
          </p>
          <Link to="/menu" className="btn btn-primary">Go to Menu</Link>
        </div>
      </div>
    );
  }

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        orderType,
        tableId: orderType === 'dine-in' ? tableContext?._id || selectedTableId : null,
        qrIdentifier: orderType === 'dine-in' ? tableContext?.qrIdentifier || null : null,
        guestName: guestName || 'QR Guest',
        guestPhone,
        notes,
        idempotencyKey,
        items: items.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          specialInstructions: item.specialInstructions,
        })),
      };

      const res = await orderService.createOrder(payload);
      clearCart();
      showToast(res.message, 'success');

      if (isAuthenticated && user?.role === 'customer') {
        navigate(`/customer/orders/${res.order._id}`, { replace: true });
      } else {
        navigate(`/track-order/${res.order.orderNumber}`, { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to place order. Please verify table and items.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container page-section" style={{ maxWidth: '860px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Confirm &amp; Place Order</h1>
          <p className="page-subtitle">
            {isAuthenticated
              ? `Ordering as ${user.name}`
              : 'Guest checkout active — no registration required'}
          </p>
        </div>
      </div>

      <form onSubmit={handlePlaceOrder} className="pos-split">
        <div className="card">
          {error && (
            <div
              style={{
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(239,68,68,0.14)',
                border: '1px solid rgba(239,68,68,0.35)',
                color: '#fca5a5',
                marginBottom: '1rem',
                fontSize: '0.88rem',
              }}
            >
              {error}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Order Type</label>
            <div style={{ display: 'flex', gap: '0.65rem' }}>
              <button
                type="button"
                className={`btn btn-sm ${orderType === 'dine-in' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setOrderType('dine-in')}
              >
                Dine-In (Table Service)
              </button>
              <button
                type="button"
                className={`btn btn-sm ${orderType === 'takeaway' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setOrderType('takeaway')}
              >
                Takeaway Pickup
              </button>
            </div>
          </div>

          {orderType === 'dine-in' && (
            <div className="form-group">
              <label className="form-label">Table Selection</label>
              {tableContext ? (
                <div
                  style={{
                    padding: '0.75rem 1rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-accent)',
                    background: 'rgba(245, 158, 11, 0.1)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <QrCode size={16} color="#f59e0b" />
                    <strong>QR Verified: Table {tableContext.tableNumber}</strong> ({tableContext.location})
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setTableContext(null)}
                  >
                    Change
                  </button>
                </div>
              ) : (
                <select
                  className="form-control"
                  value={selectedTableId}
                  onChange={(e) => setSelectedTableId(e.target.value)}
                  required
                >
                  {tables.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.tableNumber} ({t.location.toUpperCase()} · {t.capacity} seats) — {t.status}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Your Name</label>
              <input
                type="text"
                className="form-control"
                placeholder="Guest name"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Phone (optional)</label>
              <input
                type="tel"
                className="form-control"
                placeholder="For order updates"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Kitchen / Dining Notes (optional)</label>
            <textarea
              rows={2}
              className="form-control"
              placeholder="Any allergy note or serving preference..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: '1rem' }}>Items ({items.length})</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '1rem', fontSize: '0.9rem' }}>
            {items.map((item) => (
              <div key={item.menuItemId} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>{item.quantity} × {item.name}</span>
                <span>₹{(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>
          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1.1rem', color: 'var(--accent-gold)', marginBottom: '1.25rem' }}>
            <span>Subtotal</span>
            <span>₹{cartSubtotal.toFixed(2)}</span>
          </div>
          <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={submitting}>
            <CheckCircle2 size={18} /> {submitting ? 'Sending to Kitchen...' : 'Place Order & Send KOT'}
          </button>
        </div>
      </form>
    </div>
  );
}
