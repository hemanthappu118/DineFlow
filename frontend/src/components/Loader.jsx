import { Loader2 } from 'lucide-react';

export default function Loader({ text = 'Loading...' }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '3rem 1rem',
        gap: '0.75rem',
        color: 'var(--text-muted)',
      }}
    >
      <Loader2 size={32} className="spin" color="#f59e0b" />
      <span>{text}</span>
    </div>
  );
}
