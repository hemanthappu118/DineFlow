import { CheckCircle2, Clock, ChefHat, BellRing, Utensils } from 'lucide-react';

const STEPS = [
  { key: 'pending', label: 'Pending', icon: Clock },
  { key: 'accepted', label: 'Accepted', icon: CheckCircle2 },
  { key: 'preparing', label: 'Preparing', icon: ChefHat },
  { key: 'ready', label: 'Ready', icon: BellRing },
  { key: 'served', label: 'Served', icon: Utensils },
];

export default function OrderStatusStepper({ status }) {
  if (status === 'cancelled') {
    return (
      <div className="badge badge-danger" style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}>
        Order Cancelled
      </div>
    );
  }

  const normalized = status === 'completed' ? 'served' : status;
  const activeIdx = Math.max(
    STEPS.findIndex((s) => s.key === normalized),
    0
  );

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
        gap: '0.75rem',
        margin: '1rem 0',
      }}
    >
      {STEPS.map((step, index) => {
        const Icon = step.icon;
        const done = index <= activeIdx;
        const current = index === activeIdx;

        return (
          <div
            key={step.key}
            style={{
              padding: '0.85rem 0.65rem',
              borderRadius: 'var(--radius-md)',
              border: `1px solid ${current ? 'var(--accent-gold)' : done ? 'rgba(16, 185, 129, 0.4)' : 'var(--border-subtle)'}`,
              background: current
                ? 'rgba(245, 158, 11, 0.12)'
                : done
                ? 'rgba(16, 185, 129, 0.08)'
                : 'var(--bg-secondary)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.4rem',
              textAlign: 'center',
            }}
          >
            <Icon
              size={20}
              color={current ? '#f59e0b' : done ? '#10b981' : '#64748b'}
            />
            <span
              style={{
                fontSize: '0.82rem',
                fontWeight: current ? 700 : 500,
                color: done ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
