import { Printer, X } from 'lucide-react';

export default function PrintableBill({ bill, payment = null, onClose }) {
  if (!bill) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal-card printable-receipt" style={{ maxWidth: '520px' }}>
        <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ fontSize: '1.1rem' }}>Tax Invoice / Receipt</h3>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
              <Printer size={15} /> Print Receipt
            </button>
            <button className="btn btn-outline btn-sm" onClick={onClose}>
              <X size={15} />
            </button>
          </div>
        </div>

        <div style={{ borderBottom: '1px dashed var(--border-subtle)', paddingBottom: '0.9rem', marginBottom: '0.9rem', textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.35rem', color: 'var(--accent-gold)' }}>DineFlow Restaurant</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Smart Dining &amp; Hospitality Platform
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem', fontSize: '0.84rem', marginBottom: '1rem' }}>
          <div><strong>Bill No:</strong> {bill.billNumber}</div>
          <div><strong>Table:</strong> {bill.tableNumber}</div>
          <div><strong>Guest:</strong> {bill.customerName}</div>
          <div><strong>Status:</strong> {bill.paymentStatus?.toUpperCase()}</div>
          <div><strong>Date:</strong> {new Date(bill.createdAt).toLocaleString()}</div>
          {payment && (
            <div><strong>Method:</strong> {payment.method?.toUpperCase()} (Simulated)</div>
          )}
        </div>

        <table className="data-table" style={{ marginBottom: '1rem', fontSize: '0.83rem' }}>
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>Price</th>
              <th style={{ textAlign: 'right' }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {(bill.itemsSnapshot || []).map((item, idx) => (
              <tr key={idx}>
                <td>{item.name}</td>
                <td>{item.quantity}</td>
                <td>₹{Number(item.price).toFixed(2)}</td>
                <td style={{ textAlign: 'right' }}>₹{Number(item.lineTotal).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.88rem', borderTop: '1px dashed var(--border-subtle)', paddingTop: '0.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Subtotal</span>
            <span>₹{Number(bill.subtotal).toFixed(2)}</span>
          </div>
          {bill.discountAmount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#34d399' }}>
              <span>Discount ({bill.discountType === 'percentage' ? `${bill.discountValue}%` : 'Fixed'})</span>
              <span>- ₹{Number(bill.discountAmount).toFixed(2)}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Tax ({bill.taxRate}%)</span>
            <span>₹{Number(bill.taxAmount).toFixed(2)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Service Charge ({bill.serviceChargeRate}%)</span>
            <span>₹{Number(bill.serviceChargeAmount).toFixed(2)}</span>
          </div>
          {bill.deliveryFee > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Delivery Fee</span>
              <span>₹{Number(bill.deliveryFee).toFixed(2)}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1.1rem', borderTop: '1px solid var(--border-subtle)', paddingTop: '0.5rem', marginTop: '0.25rem', color: 'var(--accent-gold)' }}>
            <span>Final Payable</span>
            <span>₹{Number(bill.finalAmount).toFixed(2)}</span>
          </div>
          {Number(bill.splitCount) > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#38bdf8', paddingTop: '0.2rem' }}>
              <span>Split ({bill.splitCount} guests)</span>
              <span>₹{Number(bill.perPersonAmount || bill.finalAmount / bill.splitCount).toFixed(2)} / guest</span>
            </div>
          )}
        </div>

        {payment && (
          <div style={{ marginTop: '0.9rem', padding: '0.65rem', borderRadius: 'var(--radius-sm)', background: 'rgba(16, 185, 129, 0.1)', fontSize: '0.78rem', textAlign: 'center' }}>
            Payment Ref: <strong>{payment.paymentNumber}</strong> · {payment.transactionRef} (Academic Test Mode)
          </div>
        )}
      </div>
    </div>
  );
}
