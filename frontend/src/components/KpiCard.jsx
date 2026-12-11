/*
 * components/KpiCard.jsx - One small statistic (label + big number).
 * tone="warning"/"error" tints only the icon; the label text still says
 * what the number means, so colour is never the only signal.
 */
export default function KpiCard({ label, value, icon: Icon, tone, hint }) {
  return (
    <div className="kpi" data-tone={tone}>
      <span className="kpi-label">
        {Icon && <Icon size={16} aria-hidden="true" />}
        {label}
      </span>
      <span className="kpi-value num">{value}</span>
      {hint && <span className="small muted">{hint}</span>}
    </div>
  );
}
