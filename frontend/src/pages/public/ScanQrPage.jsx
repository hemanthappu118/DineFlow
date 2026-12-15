import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { QrCode, AlertCircle } from 'lucide-react';
import { tableService } from '../../services/tableService';
import { useCart } from '../../hooks/useCart';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';

export default function ScanQrPage() {
  const { qrIdentifier } = useParams();
  const navigate = useNavigate();
  const { setTableContext } = useCart();
  const { showToast } = useToast();
  const [error, setError] = useState('');

  useEffect(() => {
    const validateQr = async () => {
      try {
        const res = await tableService.getTableByQr(qrIdentifier);
        setTableContext(res.table);
        showToast(`Table ${res.table.tableNumber} verified! Welcome to DineFlow.`, 'success');
        navigate('/menu', { replace: true });
      } catch (err) {
        setError(
          err.response?.data?.message ||
            'This QR code is not recognized. Please ask a waiter for assistance.'
        );
      }
    };
    validateQr();
  }, [qrIdentifier, navigate, setTableContext, showToast]);

  if (!error) {
    return (
      <div className="container page-section">
        <Loader text="Validating table QR code..." />
      </div>
    );
  }

  return (
    <div className="container page-section" style={{ maxWidth: '540px' }}>
      <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
        <AlertCircle size={42} color="#ef4444" style={{ margin: '0 auto 0.85rem' }} />
        <h2 style={{ marginBottom: '0.5rem' }}>Invalid Table QR Code</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>{error}</p>
        <Link to="/menu" className="btn btn-primary">
          <QrCode size={16} /> Browse Menu Anyway
        </Link>
      </div>
    </div>
  );
}
