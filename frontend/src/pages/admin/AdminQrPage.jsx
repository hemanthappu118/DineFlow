import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, RefreshCw, ExternalLink, Copy } from 'lucide-react';
import { tableService } from '../../services/tableService';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';

export default function AdminQrPage() {
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  const loadTables = () => {
    tableService
      .getTables()
      .then((res) => setTables(res.tables || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTables();
  }, []);

  const handleRegenerate = async (tableId) => {
    try {
      const res = await tableService.regenerateQr(tableId);
      showToast(res.message, 'success');
      loadTables();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not regenerate QR.', 'error');
    }
  };

  const copyScanUrl = (qrId) => {
    const url = `${window.location.origin}/scan/${qrId}`;
    navigator.clipboard?.writeText(url);
    showToast(`Copied scan URL for ${qrId}`, 'info');
  };

  if (loading) return <Loader text="Loading table QR codes..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Table QR Code Management</h1>
          <p className="page-subtitle">Download printable table QR codes or test guest scanning links</p>
        </div>
      </div>

      <div className="grid-3">
        {tables.map((table) => (
          <div key={table._id} className="card" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.15rem' }}>Table {table.tableNumber}</h3>
              <span className="badge badge-info">{table.location}</span>
            </div>

            <div style={{ background: '#ffffff', padding: '0.85rem', borderRadius: '12px', margin: '0 auto', width: 'fit-content' }}>
              <img
                src={table.qrCodeDataUrl}
                alt={`QR Code for ${table.tableNumber}`}
                style={{ width: '170px', height: '170px' }}
              />
            </div>

            <code style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{table.qrIdentifier}</code>

            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <a
                href={table.qrCodeDataUrl}
                download={`DineFlow-QR-${table.tableNumber}.png`}
                className="btn btn-primary btn-sm"
              >
                <Download size={14} /> PNG
              </a>
              <Link to={`/scan/${table.qrIdentifier}`} className="btn btn-outline btn-sm">
                <ExternalLink size={14} /> Test Scan
              </Link>
              <button className="btn btn-outline btn-sm" onClick={() => copyScanUrl(table.qrIdentifier)}>
                <Copy size={14} /> Link
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => handleRegenerate(table._id)}>
                <RefreshCw size={14} /> Regenerate
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
