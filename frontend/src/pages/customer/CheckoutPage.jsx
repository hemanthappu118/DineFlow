import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  QrCode,
  Truck,
  Utensils,
  ShoppingBag,
  CreditCard,
  Banknote,
  Smartphone,
  Tag,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useCart } from '../../hooks/useCart';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { tableService } from '../../services/tableService';
import { orderService } from '../../services/orderService';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export default function CheckoutPage() {
  const { items, tableContext, setTableContext, cartSubtotal, clearCart } = useCart();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tables, setTables] = useState([]);
  const [orderType, setOrderType] = useState(tableContext ? 'dine-in' : 'delivery');
  const [selectedTableId, setSelectedTableId] = useState(tableContext?._id || '');
  const [guestName, setGuestName] = useState(user?.name || '');
  const [guestPhone, setGuestPhone] = useState(user?.phone || '');
  const [deliveryAddress, setDeliveryAddress] = useState({
    fullAddress: user?.address || '',
    city: 'Bengaluru',
    pincode: '',
    landmark: '',
  });
  const [notes, setNotes] = useState('');

  // Promo code state (preview matches backend validation rules)
  const [promoInput, setPromoInput] = useState('');
  const [appliedCode, setAppliedCode] = useState('');
  const [promoError, setPromoError] = useState('');

  // Payment state
  const [paymentMethod, setPaymentMethod] = useState(tableContext ? 'pay-at-counter' : 'cod');
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testPayRef, setTestPayRef] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [idempotencyKey] = useState(
    () => `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );

  useEffect(() => {
    tableService.getTables().then((res) => {
      const list = res.tables || [];
      setTables(list);
      if (!selectedTableId && !tableContext && list.length > 0) {
        setSelectedTableId(list[0]._id);
      }
    });
  }, []);

  // Keep payment method aligned with orderType defaults
  const handleOrderTypeChange = (nextType) => {
    setOrderType(nextType);
    if (nextType === 'delivery' && paymentMethod === 'pay-at-counter') {
      setPaymentMethod('cod');
    } else if (nextType !== 'delivery' && paymentMethod === 'cod') {
      setPaymentMethod('pay-at-counter');
    }
  };

  // Authoritative preview matching backend billingService math
  const summary = useMemo(() => {
    let discountAmount = 0;
    if (appliedCode === 'DINE10' && cartSubtotal >= 499) {
      discountAmount = round2(cartSubtotal * 0.1);
    } else if (appliedCode === 'WELCOME50' && cartSubtotal >= 299) {
      discountAmount = round2(Math.min(50, cartSubtotal));
    }
    const discounted = Math.max(round2(cartSubtotal - discountAmount), 0);
    const taxAmount = round2(discounted * 0.05);
    const serviceChargeAmount = orderType === 'dine-in' ? round2(discounted * 0.05) : 0;
    const deliveryFee = orderType === 'delivery' ? 30 : 0;
    const total = round2(discounted + taxAmount + serviceChargeAmount + deliveryFee);

    return {
      subtotal: round2(cartSubtotal),
      discountAmount,
      taxAmount,
      serviceChargeAmount,
      deliveryFee,
      total,
    };
  }, [cartSubtotal, appliedCode, orderType]);

  const handleApplyPromo = () => {
    setPromoError('');
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedCode('');
      return;
    }
    if (code === 'DINE10') {
      if (cartSubtotal < 499) {
        setPromoError('DINE10 requires a minimum order of ₹499.');
        return;
      }
      setAppliedCode('DINE10');
      showToast('Promo code DINE10 (10% off) applied!', 'success');
    } else if (code === 'WELCOME50') {
      if (cartSubtotal < 299) {
        setPromoError('WELCOME50 requires a minimum order of ₹299.');
        return;
      }
      setAppliedCode('WELCOME50');
      showToast('Promo code WELCOME50 (₹50 off) applied!', 'success');
    } else {
      setPromoError('Invalid promo code. Try DINE10 or WELCOME50.');
    }
  };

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

  const validateBeforeOrder = () => {
    if (!guestName.trim()) {
      setError('Please enter your name.');
      return false;
    }
    if (orderType === 'delivery') {
      if (guestPhone.replace(/\D/g, '').length < 10) {
        setError('Please enter a valid 10-digit mobile number for delivery.');
        return false;
      }
      if (!deliveryAddress.fullAddress.trim() || !deliveryAddress.city.trim() || !deliveryAddress.pincode.trim()) {
        setError('Please complete your full delivery address, city, and pincode.');
        return false;
      }
    }
    return true;
  };

  const submitOrderToBackend = async (verificationPayload = null) => {
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        orderType,
        tableId: orderType === 'dine-in' ? tableContext?._id || selectedTableId : null,
        qrIdentifier: orderType === 'dine-in' ? tableContext?.qrIdentifier || null : null,
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        deliveryAddress: orderType === 'delivery' ? deliveryAddress : undefined,
        notes,
        discountCode: appliedCode,
        paymentMethod,
        paymentVerification: verificationPayload,
        idempotencyKey,
        items: items.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          specialInstructions: item.specialInstructions,
        })),
      };

      const res = await orderService.createOrder(payload);
      clearCart();
      setTestModalOpen(false);
      showToast(res.message, 'success');

      if (isAuthenticated && user?.role === 'customer') {
        navigate(`/customer/orders/${res.order._id}`, { replace: true });
      } else {
        navigate(`/track-order/${res.order.orderNumber}`, { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to place order. Please check all fields.');
      setTestModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckoutSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!validateBeforeOrder()) return;

    if (paymentMethod === 'upi' || paymentMethod === 'card') {
      setTestPayRef(
        paymentMethod === 'upi' ? 'testuser@okicici' : 'TEST-CARD-4242'
      );
      setTestModalOpen(true);
      return;
    }

    submitOrderToBackend(null);
  };

  const handleVerifyTestPayment = (e) => {
    e.preventDefault();
    if (testPayRef.trim().length < 4) {
      showToast('Please enter a valid test UPI ID or card reference.', 'error');
      return;
    }
    submitOrderToBackend({
      mode: 'test',
      confirmed: true,
      transactionRef: `TEST-${paymentMethod.toUpperCase()}-${testPayRef.trim().slice(0, 18)}`,
    });
  };

  return (
    <div className="container page-section" style={{ maxWidth: '1040px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Checkout &amp; Payment</h1>
          <p className="page-subtitle">
            {isAuthenticated
              ? `Ordering as ${user.name}`
              : 'Guest checkout active — complete your order without mandatory registration'}
          </p>
        </div>
      </div>

      <form onSubmit={handleCheckoutSubmit} className="pos-split">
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

          {/* 1. Order Mode */}
          <div className="form-group">
            <label className="form-label">1. Select Service Type</label>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${orderType === 'delivery' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => handleOrderTypeChange('delivery')}
              >
                <Truck size={15} /> Home Delivery
              </button>
              <button
                type="button"
                className={`btn btn-sm ${orderType === 'dine-in' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => handleOrderTypeChange('dine-in')}
              >
                <Utensils size={15} /> Dine-In (Table)
              </button>
              <button
                type="button"
                className={`btn btn-sm ${orderType === 'takeaway' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => handleOrderTypeChange('takeaway')}
              >
                <ShoppingBag size={15} /> Takeaway Pickup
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

          {/* 2. Customer Details */}
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input
                type="text"
                className="form-control"
                placeholder="Enter your full name"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Phone Number {orderType === 'delivery' ? '*' : '(optional)'}
              </label>
              <input
                type="tel"
                className="form-control"
                placeholder="10-digit mobile number"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                required={orderType === 'delivery'}
              />
            </div>
          </div>

          {/* 3. Delivery Address */}
          {orderType === 'delivery' && (
            <div style={{ padding: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', marginBottom: '1rem' }}>
              <h4 style={{ fontSize: '0.95rem', marginBottom: '0.75rem', color: 'var(--accent-gold)' }}>
                Delivery Address Details
              </h4>
              <div className="form-group">
                <label className="form-label">House / Flat / Street Address *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Flat 304, Palm Residency, MG Road"
                  value={deliveryAddress.fullAddress}
                  onChange={(e) =>
                    setDeliveryAddress({ ...deliveryAddress, fullAddress: e.target.value })
                  }
                  required
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">City *</label>
                  <input
                    type="text"
                    className="form-control"
                    value={deliveryAddress.city}
                    onChange={(e) =>
                      setDeliveryAddress({ ...deliveryAddress, city: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Pincode *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. 560001"
                    value={deliveryAddress.pincode}
                    onChange={(e) =>
                      setDeliveryAddress({ ...deliveryAddress, pincode: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Landmark (optional)</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Near Metro / Park"
                    value={deliveryAddress.landmark}
                    onChange={(e) =>
                      setDeliveryAddress({ ...deliveryAddress, landmark: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* 4. Payment Method */}
          <div className="form-group">
            <label className="form-label">Select Payment Method</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.6rem' }}>
              <button
                type="button"
                className={`btn btn-sm ${
                  paymentMethod === 'cod' || paymentMethod === 'pay-at-counter'
                    ? 'btn-primary'
                    : 'btn-outline'
                }`}
                onClick={() =>
                  setPaymentMethod(orderType === 'delivery' ? 'cod' : 'pay-at-counter')
                }
              >
                <Banknote size={15} />{' '}
                {orderType === 'delivery' ? 'Cash on Delivery' : 'Pay at Counter'}
              </button>

              <button
                type="button"
                className={`btn btn-sm ${paymentMethod === 'upi' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setPaymentMethod('upi')}
              >
                <Smartphone size={15} /> UPI (Test Mode)
              </button>

              <button
                type="button"
                className={`btn btn-sm ${paymentMethod === 'card' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setPaymentMethod('card')}
              >
                <CreditCard size={15} /> Card (Test Mode)
              </button>
            </div>
            {(paymentMethod === 'upi' || paymentMethod === 'card') && (
              <small style={{ color: 'var(--accent-gold)', marginTop: '0.35rem', display: 'block' }}>
                Academic Test Mode: A verification step will appear before confirming payment.
              </small>
            )}
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Cooking / Delivery Instructions (optional)</label>
            <textarea
              rows={2}
              className="form-control"
              placeholder="Ring doorbell, extra cutlery, allergy note..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        {/* Order Summary Column */}
        <div className="card" style={{ position: 'sticky', top: '86px' }}>
          <h3 style={{ marginBottom: '1rem' }}>Order Summary ({items.length})</h3>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
              marginBottom: '1rem',
              fontSize: '0.88rem',
              maxHeight: '190px',
              overflowY: 'auto',
            }}
          >
            {items.map((item) => (
              <div key={item.menuItemId} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                <span>{item.quantity} × {item.name}</span>
                <span>₹{(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>

          {/* Promo Code */}
          <div style={{ marginBottom: '1rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-subtle)' }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Tag size={13} color="#f59e0b" /> Promo Code (DINE10 / WELCOME50)
            </label>
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              <input
                type="text"
                className="form-control"
                style={{ padding: '0.45rem 0.7rem', fontSize: '0.85rem' }}
                placeholder="Enter code"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
              />
              <button type="button" className="btn btn-outline btn-sm" onClick={handleApplyPromo}>
                Apply
              </button>
            </div>
            {promoError && <small style={{ color: '#f87171' }}>{promoError}</small>}
            {appliedCode && <small style={{ color: '#34d399' }}>Applied: {appliedCode}</small>}
          </div>

          {/* Breakdown */}
          <div
            style={{
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: '0.75rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem',
              fontSize: '0.88rem',
              marginBottom: '1.15rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Subtotal</span>
              <span>₹{summary.subtotal.toFixed(2)}</span>
            </div>
            {summary.discountAmount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#34d399' }}>
                <span>Discount ({appliedCode})</span>
                <span>- ₹{summary.discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>GST Tax (5%)</span>
              <span>₹{summary.taxAmount.toFixed(2)}</span>
            </div>
            {summary.serviceChargeAmount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Service Charge (5%)</span>
                <span>₹{summary.serviceChargeAmount.toFixed(2)}</span>
              </div>
            )}
            {summary.deliveryFee > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Delivery Partner Fee</span>
                <span>₹{summary.deliveryFee.toFixed(2)}</span>
              </div>
            )}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontWeight: 700,
                fontSize: '1.15rem',
                color: 'var(--accent-gold)',
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: '0.55rem',
                marginTop: '0.25rem',
              }}
            >
              <span>Total Payable</span>
              <span>₹{summary.total.toFixed(2)}</span>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={submitting}>
            <CheckCircle2 size={18} />
            {submitting
              ? 'Placing Order...'
              : paymentMethod === 'upi' || paymentMethod === 'card'
              ? `Verify & Pay ₹${summary.total.toFixed(2)}`
              : `Place Order · ₹${summary.total.toFixed(2)}`}
          </button>
        </div>
      </form>

      {/* Academic Test Payment Verification Modal */}
      {testModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form className="modal-card" style={{ maxWidth: '450px' }} onSubmit={handleVerifyTestPayment}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ShieldAlert size={20} color="#f59e0b" /> Test Payment Verification
              </h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setTestModalOpen(false)}>
                <X size={15} />
              </button>
            </div>

            <div style={{ padding: '0.8rem', borderRadius: 'var(--radius-sm)', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid var(--border-accent)', fontSize: '0.84rem', marginBottom: '1rem' }}>
              <strong>Academic Test Mode:</strong> Live payment gateway keys are not configured. Confirming below records a verified test {paymentMethod.toUpperCase()} transaction for <strong>₹{summary.total.toFixed(2)}</strong> without charging real funds.
            </div>

            <div className="form-group">
              <label className="form-label">
                {paymentMethod === 'upi' ? 'Test UPI ID' : 'Test Card Reference'}
              </label>
              <input
                type="text"
                className="form-control"
                value={testPayRef}
                onChange={(e) => setTestPayRef(e.target.value)}
                required
              />
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-outline" onClick={() => setTestModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-success" disabled={submitting}>
                {submitting ? 'Verifying...' : `Verify & Pay ₹${summary.total.toFixed(2)}`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
