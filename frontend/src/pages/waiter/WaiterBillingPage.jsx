import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Receipt, CreditCard, Printer } from 'lucide-react';
import { orderService } from '../../services/orderService';
import { billingService } from '../../services/billingService';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import StatusBadge from '../../components/StatusBadge';
import PrintableBill from '../../components/PrintableBill';

export default function WaiterBillingPage() {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const [orders, setOrders] = useState([]);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedOrderId, setSelectedOrderId] = useState(searchParams.get('orderId') || '');
  const [taxRate, setTaxRate] = useState(5);
  const [serviceChargeRate, setServiceChargeRate] = useState(5);
  const [discountType, setDiscountType] = useState('none');
  const [discountValue, setDiscountValue] = useState(0);
  const [splitCount, setSplitCount] = useState(1);

  const [activeBill, setActiveBill] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [closeTable, setCloseTable] = useState(true);
  const [processing, setProcessing] = useState(false);

  const [printTarget, setPrintTarget] = useState(null);

  const loadData = () => {
    Promise.all([orderService.getAllOrders(), billingService.getAllBills()])
      .then(([oRes, bRes]) => {
        const billableOrders = (oRes.orders || []).filter((o) => o.status !== 'cancelled');
        setOrders(billableOrders);
        setBills(bRes.bills || []);
        if (!selectedOrderId && billableOrders.length > 0) {
          const firstUnpaid = billableOrders.find((o) => o.status !== 'completed') || billableOrders[0];
          setSelectedOrderId(firstUnpaid._id);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleGenerateBill = async (e) => {
    e.preventDefault();
    if (!selectedOrderId) return;
    setProcessing(true);
    try {
      const res = await billingService.generateBill({
        orderId: selectedOrderId,
        taxRate: Number(taxRate),
        serviceChargeRate: Number(serviceChargeRate),
        discountType,
        discountValue: Number(discountValue),
        splitCount: Number(splitCount),
      });
      setActiveBill(res.bill);
      showToast(res.message, 'success');
      loadData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not generate bill.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleRecordPayment = async () => {
    if (!activeBill) return;
    setProcessing(true);
    try {
      const res = await billingService.recordPayment({
        billId: activeBill._id,
        method: paymentMethod,
        closeTable,
      });
      showToast(res.message, 'success');
      setPrintTarget({ bill: res.bill, payment: res.payment });
      setActiveBill(null);
      loadData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Payment failed.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const openBillReceipt = async (billId) => {
    const res = await billingService.getBillById(billId);
    setPrintTarget({ bill: res.bill, payment: res.payment });
  };

  if (loading) return <Loader text="Loading billing module..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Automated Billing &amp; Payments</h1>
          <p className="page-subtitle">Backend-verified tax, service charges, discounts, and simulated test payment recording</p>
        </div>
      </div>

      <div className="pos-split" style={{ marginBottom: '1.75rem' }}>
        {/* Bill Generator Form */}
        <form onSubmit={handleGenerateBill} className="card">
          <h3 style={{ marginBottom: '1rem' }}>1. Generate / Recalculate Bill</h3>

          <div className="form-group">
            <label className="form-label">Select Order</label>
            <select
              className="form-control"
              value={selectedOrderId}
              onChange={(e) => setSelectedOrderId(e.target.value)}
              required
            >
              {orders.map((o) => (
                <option key={o._id} value={o._id}>
                  {o.orderNumber} — {['Delivery', 'Takeaway'].includes(o.tableNumber) ? o.tableNumber : `Table ${o.tableNumber}`} — ₹{Number(o.totalAmount).toFixed(2)} ({o.status})
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Tax Rate (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                step="0.5"
                className="form-control"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Service Charge (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                step="0.5"
                className="form-control"
                value={serviceChargeRate}
                onChange={(e) => setServiceChargeRate(e.target.value)}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Discount Type</label>
              <select className="form-control" value={discountType} onChange={(e) => setDiscountType(e.target.value)}>
                <option value="none">No Discount</option>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (₹)</option>
              </select>
            </div>

            {discountType !== 'none' && (
              <div className="form-group">
                <label className="form-label">Discount Value</label>
                <input
                  type="number"
                  min={0}
                  className="form-control"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Split Bill (Ways)</label>
              <input
                type="number"
                min={1}
                max={24}
                className="form-control"
                value={splitCount}
                onChange={(e) => setSplitCount(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={processing || !selectedOrderId}>
            <Receipt size={16} /> Calculate &amp; Generate Bill
          </button>
        </form>

        {/* Simulated Payment Box */}
        <div className="card">
          <h3 style={{ marginBottom: '0.75rem' }}>2. Collect Simulated Payment</h3>

          {!activeBill ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Generate a bill on the left or click &quot;Pay&quot; on any unpaid bill below to record a Cash, Card, or UPI payment.
            </p>
          ) : (
            <div>
              <div style={{ padding: '0.9rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-secondary)', marginBottom: '1rem', fontSize: '0.9rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Bill #:</span><strong>{activeBill.billNumber}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal:</span><span>₹{activeBill.subtotal.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Discount:</span><span>- ₹{activeBill.discountAmount.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tax ({activeBill.taxRate}%):</span><span>₹{activeBill.taxAmount.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Service ({activeBill.serviceChargeRate}%):</span><span>₹{activeBill.serviceChargeAmount.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1.15rem', color: 'var(--accent-gold)', marginTop: '0.45rem', borderTop: '1px solid var(--border-subtle)', paddingTop: '0.45rem' }}>
                  <span>Final Payable:</span><span>₹{activeBill.finalAmount.toFixed(2)}</span>
                </div>
                {Number(activeBill.splitCount) > 1 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', color: '#38bdf8', marginTop: '0.25rem' }}>
                    <span>Split ({activeBill.splitCount} ways):</span>
                    <strong>₹{Number(activeBill.perPersonAmount || activeBill.finalAmount / activeBill.splitCount).toFixed(2)} / person</strong>
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Payment Method (Academic Test Mode)</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {['cash', 'card', 'upi'].map((method) => (
                    <button
                      key={method}
                      type="button"
                      className={`btn btn-sm ${paymentMethod === method ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => setPaymentMethod(method)}
                      style={{ flex: 1, textTransform: 'uppercase' }}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem', marginBottom: '1rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={closeTable}
                  onChange={(e) => setCloseTable(e.target.checked)}
                />
                <span>Close dining session &amp; mark table Available</span>
              </label>

              <button
                type="button"
                className="btn btn-success btn-lg"
                style={{ width: '100%' }}
                disabled={processing}
                onClick={handleRecordPayment}
              >
                <CreditCard size={17} /> Confirm Simulated {paymentMethod.toUpperCase()} Payment
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bills Table */}
      <h3 style={{ marginBottom: '0.75rem' }}>Recent Bills</h3>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Bill #</th>
              <th>Order #</th>
              <th>Table</th>
              <th>Final Amount</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {bills.map((b) => (
              <tr key={b._id}>
                <td><strong>{b.billNumber}</strong></td>
                <td>{b.order?.orderNumber || '—'}</td>
                <td>{b.tableNumber}</td>
                <td style={{ fontWeight: 700, color: 'var(--accent-gold)' }}>₹{Number(b.finalAmount).toFixed(2)}</td>
                <td><StatusBadge status={b.paymentStatus} /></td>
                <td>
                  <div style={{ display: 'flex', gap: '0.45rem' }}>
                    {b.paymentStatus === 'unpaid' && (
                      <button className="btn btn-primary btn-sm" onClick={() => setActiveBill(b)}>
                        Pay
                      </button>
                    )}
                    <button className="btn btn-outline btn-sm" onClick={() => openBillReceipt(b._id)}>
                      <Printer size={14} /> Receipt
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {printTarget && (
        <PrintableBill
          bill={printTarget.bill}
          payment={printTarget.payment}
          onClose={() => setPrintTarget(null)}
        />
      )}
    </div>
  );
}
