import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Trash2, Send, Search } from 'lucide-react';
import { tableService } from '../../services/tableService';
import { menuService } from '../../services/menuService';
import { orderService } from '../../services/orderService';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';

export default function WaiterCreateOrderPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [tables, setTables] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [orderType, setOrderType] = useState('dine-in');
  const [tableId, setTableId] = useState(searchParams.get('tableId') || '');
  const [guestName, setGuestName] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState('normal');
  const [ticketItems, setTicketItems] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([
      tableService.getTables(),
      menuService.getItems({ availableOnly: 'true' }),
    ])
      .then(([tRes, mRes]) => {
        const tList = tRes.tables || [];
        setTables(tList);
        if (!tableId && tList.length > 0) {
          setTableId(tList[0]._id);
        }
        setMenuItems(mRes.items || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const addItem = (item) => {
    setTicketItems((prev) => {
      const idx = prev.findIndex((i) => i.menuItemId === item._id);
      if (idx > -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        { menuItemId: item._id, name: item.name, price: item.price, quantity: 1, specialInstructions: '' },
      ];
    });
  };

  const updateQty = (id, qty) => {
    if (qty <= 0) {
      setTicketItems((prev) => prev.filter((i) => i.menuItemId !== id));
    } else {
      setTicketItems((prev) => prev.map((i) => (i.menuItemId === id ? { ...i, quantity: qty } : i)));
    }
  };

  const updateNote = (id, note) => {
    setTicketItems((prev) =>
      prev.map((i) => (i.menuItemId === id ? { ...i, specialInstructions: note } : i))
    );
  };

  const filteredMenu = menuItems.filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase())
  );

  const ticketTotal = ticketItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (ticketItems.length === 0) {
      showToast('Please add at least one item to the order.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const res = await orderService.createOrder({
        orderType,
        tableId: orderType === 'dine-in' ? tableId : null,
        guestName: guestName || 'Dine-In Guest',
        notes,
        priority,
        items: ticketItems,
        idempotencyKey: `waiter-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      });
      showToast(res.message, 'success');
      navigate('/waiter/orders');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loader text="Loading POS menu & tables..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Create Table Order (POS)</h1>
          <p className="page-subtitle">Tap dishes to build a ticket and automatically generate a Kitchen KOT</p>
        </div>
      </div>

      <div className="pos-split">
        {/* Menu Picker */}
        <div className="card">
          <div style={{ position: 'relative', marginBottom: '1rem' }}>
            <Search size={16} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="form-control"
              style={{ paddingLeft: '2.35rem' }}
              placeholder="Quick search dishes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: '0.75rem' }}>
            {filteredMenu.map((item) => (
              <button
                key={item._id}
                type="button"
                onClick={() => addItem(item)}
                style={{
                  textAlign: 'left',
                  padding: '0.85rem',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.35rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                  <span className={`badge ${item.isVeg ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '0.68rem' }}>
                    {item.isVeg ? 'Veg' : 'Non-Veg'}
                  </span>
                  <Plus size={15} color="#f59e0b" />
                </div>
                <strong style={{ fontSize: '0.9rem' }}>{item.name}</strong>
                <span style={{ color: 'var(--accent-gold)', fontWeight: 700, fontSize: '0.9rem' }}>
                  ₹{Number(item.price).toFixed(0)}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Order Ticket Builder */}
        <form onSubmit={handleSubmit} className="card" style={{ position: 'sticky', top: '80px' }}>
          <h3 style={{ marginBottom: '0.9rem' }}>Current Order Ticket</h3>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Order Type</label>
              <select className="form-control" value={orderType} onChange={(e) => setOrderType(e.target.value)}>
                <option value="dine-in">Dine-In</option>
                <option value="takeaway">Takeaway</option>
              </select>
            </div>

            {orderType === 'dine-in' && (
              <div className="form-group">
                <label className="form-label">Table</label>
                <select className="form-control" value={tableId} onChange={(e) => setTableId(e.target.value)} required>
                  {tables.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.tableNumber} ({t.status})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Guest Name</label>
              <input
                type="text"
                className="form-control"
                placeholder="Walk-in Guest"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Kitchen Priority</label>
              <select className="form-control" value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="normal">Normal</option>
                <option value="high">High (Rush)</option>
              </select>
            </div>
          </div>

          <div style={{ maxHeight: '280px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1rem' }}>
            {ticketItems.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', padding: '1rem 0', textAlign: 'center' }}>
                Select dishes on the left to add them to this ticket.
              </p>
            ) : (
              ticketItems.map((item) => (
                <div key={item.menuItemId} style={{ padding: '0.65rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-secondary)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <strong style={{ fontSize: '0.88rem', flex: 1 }}>{item.name}</strong>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <button type="button" className="btn btn-outline btn-sm" style={{ padding: '0.2rem 0.5rem' }} onClick={() => updateQty(item.menuItemId, item.quantity - 1)}>-</button>
                      <span>{item.quantity}</span>
                      <button type="button" className="btn btn-outline btn-sm" style={{ padding: '0.2rem 0.5rem' }} onClick={() => updateQty(item.menuItemId, item.quantity + 1)}>+</button>
                    </div>
                    <button type="button" className="btn btn-danger btn-sm" style={{ padding: '0.25rem 0.45rem' }} onClick={() => updateQty(item.menuItemId, 0)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <input
                    type="text"
                    className="form-control"
                    style={{ marginTop: '0.45rem', padding: '0.35rem 0.6rem', fontSize: '0.78rem' }}
                    placeholder="Item note..."
                    value={item.specialInstructions}
                    onChange={(e) => updateNote(item.menuItemId, e.target.value)}
                  />
                </div>
              ))
            )}
          </div>

          <div className="form-group">
            <input
              type="text"
              className="form-control"
              placeholder="Overall order notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1.1rem', marginBottom: '1rem', color: 'var(--accent-gold)' }}>
            <span>Subtotal</span>
            <span>₹{ticketTotal.toFixed(2)}</span>
          </div>

          <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={submitting || ticketItems.length === 0}>
            <Send size={17} /> {submitting ? 'Sending...' : 'Send Order & Generate KOT'}
          </button>
        </form>
      </div>
    </div>
  );
}
