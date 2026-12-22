export function formatRelativeTime(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 0) {
    const minsAhead = Math.round(Math.abs(diffMs) / 60000);
    if (minsAhead < 60) return `in ${minsAhead}m`;
    const hoursAhead = Math.round(minsAhead / 60);
    if (hoursAhead < 24) return `in ${hoursAhead}h`;
    return `in ${Math.round(hoursAhead / 24)}d`;
  }
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export interface MonthBucket {
  key: string;
  label: string;
  year: number;
  month: number;
}

export function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function buildLastSixMonths(now = new Date()): MonthBucket[] {
  const buckets: MonthBucket[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({
      key: getMonthKey(d),
      label: d.toLocaleDateString([], { month: 'short' }),
      year: d.getFullYear(),
      month: d.getMonth(),
    });
  }
  return buckets;
}

export function buildSmoothSvgPath(
  points: { x: number; y: number }[]
): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = (p0.x + p1.x) / 2;
    d += ` C ${midX.toFixed(1)} ${p0.y.toFixed(1)}, ${midX.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function buildSparklineGeometry(
  values: number[],
  width = 84,
  height = 30
): {
  linePath: string;
  areaPath: string;
  endPoint: { x: number; y: number };
  hasData: boolean;
} {
  const safeValues = values.length >= 2 ? values : [0, 0, 0, 0, 0, 0];
  const maxVal = Math.max(...safeValues, 0);
  const minVal = Math.min(...safeValues, 0);
  const hasData = maxVal > 0;
  const padX = 3;
  const padY = 4;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const points = safeValues.map((v, idx) => {
    const x = padX + (idx / (safeValues.length - 1)) * usableW;
    if (!hasData) {
      return { x, y: height - padY - 3 };
    }
    const range = Math.max(1, maxVal - minVal);
    const norm = (v - minVal) / range;
    const y = padY + (1 - norm) * usableH;
    return { x, y };
  });

  const linePath = buildSmoothSvgPath(points);
  const last = points[points.length - 1];
  const first = points[0];
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${height} L ${first.x.toFixed(1)} ${height} Z`;

  return { linePath, areaPath, endPoint: last, hasData };
}
