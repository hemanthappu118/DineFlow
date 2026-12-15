import { useEffect, useState } from 'react';
import { Receipt, Printer } from 'lucide-react';
import { billingService } from '../../services/billingService';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import PrintableBill from '../../components/PrintableBill';

export default function BillHistoryPage() {
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedBill, setSelectedBill] = useState(null);
  const [selectedPayment, setSelectedPayment] = useState(null);

  useEffect(() => {
    billingService
      .getMyBills()
      .then((res) => setBills(res.bills || []))
      .finally(() => setLoading(false));
  }, []);

  const openReceipt = async (billId) => {
    try {
      const res = await billingService.getBillById(billId);
      setSelectedBill(res.bill);
      setSelectedPayment(res.payment);
    } catch {
      // Fallback
    }
  };

  if (loading) return <Loader text="Loading bill history..." />;

  if (bills.length === 0) {
    return (
      <EmptyState
        icon={Receipt}
        title="No bills generated yet"
        description="Once your dining session is billed, itemized receipts will appear here."
      />
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Bill History</h1>
          <p className="page-subtitle">View and print itemized restaurant receipts</p>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Bill #</th>
              <th>Order #</th>
              <th>Table</th>
              <th>Final Amount</th>
              <th>Payment</th>
              <th>Date</th>
              <th>Receipt</th>
            </tr>
          </thead>
          <tbody>
            {bills.map((bill) => (
              <tr key={bill._id}>
                <td><strong>{bill.billNumber}</strong></td>
                <td>{bill.order?.orderNumber || '—'}</td>
                <td>{bill.tableNumber}</td>
                <td style={{ fontWeight: 700, color: 'var(--accent-gold)' }}>
                  ₹{Number(bill.finalAmount).toFixed(2)}
                </td>
                <td><StatusBadge status={bill.paymentStatus} /></td>
                <td>{new Date(bill.createdAt).toLocaleDateString()}</td>
                <td>
                  <button className="btn btn-outline btn-sm" onClick={() => openReceipt(bill._id)}>
                    <Printer size={14} /> View / Print
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedBill && (
        <PrintableBill
          bill={selectedBill}
          payment={selectedPayment}
          onClose={() => {
            setSelectedBill(null);
            setSelectedPayment(null);
          }}
        />
      )}
    </div>
  );
}
