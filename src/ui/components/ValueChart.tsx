import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import type { MonthKey } from '../../domain/types';
import { useTheme } from '../AppProviders';

export interface ChartSeries {
  key: string;
  label: string;
  color: string;
}

export interface ChartRow {
  month: MonthKey;
  date: string;
  total: number;
  [key: string]: number | string;
}

interface Props {
  data: ChartRow[];
  series: ChartSeries[];
  /** Stack series (portfolio composition) vs. a single line+area (one account). */
  stacked?: boolean;
  height?: number;
  ariaLabel: string;
}

/**
 * Value-over-time chart. Stacked areas show composition; the tooltip always
 * leads with the total so the overall figure is one tap away on mobile.
 */
export function ValueChart({ data, series, stacked = true, height = 240, ariaLabel }: Props) {
  const { colors: c, fmt } = useTheme();
  const single = data.length === 1;
  const gradId = `g-${series[0]?.key ?? 'x'}`;
  return (
    <div className="chart" role="img" aria-label={ariaLabel} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 6, bottom: 0, left: 0 }}>
          {!stacked && (
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={series[0]?.color} stopOpacity={0.28} />
                <stop offset="100%" stopColor={series[0]?.color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
          )}
          <CartesianGrid vertical={false} stroke={c.grid} strokeWidth={1} />
          <XAxis
            dataKey="month"
            tickFormatter={(m: string) => fmt.month(m)}
            tick={{ fill: c.textSecondary, fontSize: 11.5 }}
            axisLine={{ stroke: c.axis }}
            tickLine={false}
            minTickGap={28}
            interval="preserveStartEnd"
            padding={single ? { left: 40, right: 40 } : undefined}
          />
          <YAxis
            tickFormatter={(v: number) => fmt.money(v, { compact: true })}
            tick={{ fill: c.textSecondary, fontSize: 11.5 }}
            axisLine={false}
            tickLine={false}
            width={58}
            domain={stacked ? [0, 'auto'] : ['auto', 'auto']}
            tickCount={5}
          />
          <Tooltip
            content={<ChartTooltip series={series} stacked={stacked} />}
            cursor={{ stroke: c.axis, strokeWidth: 1 }}
            isAnimationActive={false}
            wrapperStyle={{ outline: 'none', zIndex: 5 }}
          />
          {series.map((s) => (
            <Area
              key={s.key}
              dataKey={s.key}
              name={s.label}
              type="linear"
              stackId={stacked ? 'a' : undefined}
              stroke={stacked ? c.surface : s.color}
              strokeWidth={2}
              fill={stacked ? s.color : `url(#${gradId})`}
              fillOpacity={stacked ? 0.92 : 1}
              dot={single ? { r: 4, fill: s.color, stroke: c.surface, strokeWidth: 2 } : false}
              activeDot={{ r: 4.5, fill: s.color, stroke: c.surface, strokeWidth: 2 }}
              animationDuration={450}
              animationEasing="ease-out"
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function ChartTooltip({ active, payload, series, stacked }: TooltipProps<number, string> & { series: ChartSeries[]; stacked: boolean }) {
  const { fmt } = useTheme();
  if (!active || !payload?.length) return null;
  const row = payload[0].payload as ChartRow;
  const isMonthEnd = row.date.slice(0, 7) === row.month && row.date.endsWith(String(new Date(+row.month.slice(0, 4), +row.month.slice(5), 0).getDate()));
  const rows = [...series].reverse().filter((s) => typeof row[s.key] === 'number' && row[s.key] !== 0);
  return (
    <div className="chart-tip">
      <div className="chart-tip-title">{isMonthEnd ? fmt.month(row.month, 'long') : `As of ${fmt.date(row.date)}`}</div>
      <div className="chart-tip-total">{fmt.money(stacked ? row.total : (row[series[0].key] as number) ?? 0)}</div>
      {stacked &&
        rows.map((s) => (
          <div className="chart-tip-row" key={s.key}>
            <span className="key-line" style={{ background: s.color }} />
            <span className="chart-tip-val">{fmt.money(row[s.key] as number, { whole: true })}</span>
            <span className="chart-tip-label">{s.label}</span>
          </div>
        ))}
    </div>
  );
}

export function Legend({ series }: { series: ChartSeries[] }) {
  return (
    <ul className="legend">
      {series.map((s) => (
        <li key={s.key}>
          <span className="key-swatch" style={{ background: s.color }} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}
