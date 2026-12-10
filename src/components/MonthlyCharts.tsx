import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  ReceiptText,
  Store,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { SlipEntry } from '../types/slip';
import {
  formatBaht,
  formatBahtCompact,
  formatThaiDateFull,
  formatThaiDayMonth,
  formatThaiMonth,
  formatThaiWeekRange,
  getWeekStartIso,
} from '../utils/format';

type ChartGranularity = 'daily' | 'weekly' | 'monthly';

interface MonthlyChartsProps {
  entries: SlipEntry[];
}

interface PeriodPoint {
  key: string;
  label: string;
  fullLabel: string;
  income: number;
  expense: number;
  net: number;
  count: number;
}

const PERIOD_META: Record<
  ChartGranularity,
  { tabLabel: string; noun: string; breakdownTitle: string }
> = {
  daily: {
    tabLabel: 'รายวัน',
    noun: 'รายวัน',
    breakdownTitle: 'สรุปยอดแต่ละวัน',
  },
  weekly: {
    tabLabel: 'รายสัปดาห์',
    noun: 'รายสัปดาห์',
    breakdownTitle: 'สรุปยอดแต่ละสัปดาห์',
  },
  monthly: {
    tabLabel: 'รายเดือน',
    noun: 'รายเดือน',
    breakdownTitle: 'สรุปยอดแต่ละเดือน',
  },
};

export function MonthlyCharts({ entries }: MonthlyChartsProps) {
  const [period, setPeriod] = useState<ChartGranularity>('monthly');

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const e of entries) {
      if (e.type === 'income') income += e.amount;
      else expense += e.amount;
    }
    return {
      income,
      expense,
      net: income - expense,
    };
  }, [entries]);

  const seriesData = useMemo<PeriodPoint[]>(() => {
    const map = new Map<string, { income: number; expense: number; count: number }>();

    for (const e of entries) {
      const key =
        period === 'daily'
          ? e.date
          : period === 'weekly'
            ? getWeekStartIso(e.date)
            : e.date.slice(0, 7);

      const cur = map.get(key) ?? { income: 0, expense: 0, count: 0 };
      if (e.type === 'income') cur.income += e.amount;
      else cur.expense += e.amount;
      cur.count += 1;
      map.set(key, cur);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, stats]) => {
        const label =
          period === 'daily'
            ? formatThaiDayMonth(key)
            : period === 'weekly'
              ? formatThaiWeekRange(key, false)
              : formatThaiMonth(key, false);

        const fullLabel =
          period === 'daily'
            ? formatThaiDateFull(key)
            : period === 'weekly'
              ? formatThaiWeekRange(key, true)
              : formatThaiMonth(key, true);

        return {
          key,
          label,
          fullLabel,
          income: Math.round(stats.income * 100) / 100,
          expense: Math.round(stats.expense * 100) / 100,
          net: Math.round((stats.income - stats.expense) * 100) / 100,
          count: stats.count,
        };
      });
  }, [entries, period]);

  const topExpenseItems = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (const e of entries) {
      if (e.type !== 'expense') continue;
      const cur = map.get(e.recipient) ?? { total: 0, count: 0 };
      cur.total += e.amount;
      cur.count += 1;
      map.set(e.recipient, cur);
    }
    const sorted = Array.from(map.entries())
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
    const maxVal = sorted[0]?.total || 1;
    return sorted.map((item) => ({
      ...item,
      pct: Math.round((item.total / maxVal) * 100),
    }));
  }, [entries]);

  if (entries.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-state-title">ยังไม่มีข้อมูลสำหรับสร้างกราฟ</p>
        <p className="empty-state-desc">
          ส่งสลิปโอนเงินหรือเพิ่มรายการเพื่อดูกราฟสรุปรายวัน รายสัปดาห์ และรายเดือน
        </p>
      </div>
    );
  }

  const meta = PERIOD_META[period];

  return (
    <div className="charts-view">
      {/* KPI Cards */}
      <section className="kpi-grid" aria-label="สรุปยอดรวมทั้งหมด">
        <article className="kpi-card kpi-card--income">
          <div className="kpi-label">
            <TrendingUp size={16} aria-hidden="true" />
            <span>รายรับรวม</span>
          </div>
          <p className="kpi-value">฿{formatBaht(totals.income)}</p>
        </article>

        <article className="kpi-card kpi-card--expense">
          <div className="kpi-label">
            <TrendingDown size={16} aria-hidden="true" />
            <span>รายจ่ายรวม</span>
          </div>
          <p className="kpi-value">฿{formatBaht(totals.expense)}</p>
        </article>

        <article className="kpi-card kpi-card--net">
          <div className="kpi-label">
            <Wallet size={16} aria-hidden="true" />
            <span>คงเหลือสุทธิ</span>
          </div>
          <p className={`kpi-value ${totals.net >= 0 ? 'text-income' : 'text-expense'}`}>
            {totals.net >= 0 ? '+' : '-'}฿{formatBaht(Math.abs(totals.net))}
          </p>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">
            <ReceiptText size={16} aria-hidden="true" />
            <span>รายการทั้งหมด</span>
          </div>
          <p className="kpi-value">{entries.length} รายการ</p>
        </article>
      </section>

      {/* Granularity Switcher: รายวัน / รายสัปดาห์ / รายเดือน */}
      <section className="period-switcher-card" aria-label="เลือกช่วงเวลาของกราฟสรุป">
        <div className="segmented-control" role="group" aria-label="มุมมองกราฟสรุป">
          {(['daily', 'weekly', 'monthly'] as ChartGranularity[]).map((key) => (
            <button
              key={key}
              type="button"
              className={`seg-btn ${period === key ? 'seg-btn--active' : ''}`}
              aria-pressed={period === key}
              onClick={() => setPeriod(key)}
            >
              {PERIOD_META[key].tabLabel}
            </button>
          ))}
        </div>
      </section>

      {/* Bar Chart: Income vs Expense */}
      <section className="chart-card" aria-labelledby="period-bar-title">
        <div className="chart-card-head">
          <div>
            <h2 id="period-bar-title">กราฟสรุปรายรับ - รายจ่าย{meta.noun}</h2>
            <p className="chart-card-sub">
              เปรียบเทียบยอดรายรับและรายจ่ายแบบ{meta.noun} (บาท)
            </p>
          </div>
        </div>

        <div className="chart-box">
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={seriesData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                interval="preserveStartEnd"
              />
              <YAxis
                tickFormatter={(v: number) => formatBahtCompact(v)}
                tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-strong)',
                  borderRadius: '12px',
                  color: 'var(--text-primary)',
                }}
                formatter={(value: number, name: string) => [
                  `฿${formatBaht(Number(value))}`,
                  name,
                ]}
                labelFormatter={(_, payload) =>
                  (payload?.[0]?.payload as PeriodPoint | undefined)?.fullLabel ?? ''
                }
              />
              <Legend wrapperStyle={{ fontSize: 13 }} />
              <Bar dataKey="income" name="รายรับ" fill="#10b981" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expense" name="รายจ่าย" fill="#f43f5e" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Net Cashflow Trend */}
      <section className="chart-card" aria-labelledby="period-net-title">
        <div className="chart-card-head">
          <div>
            <h2 id="period-net-title">แนวโน้มยอดคงเหลือสุทธิ{meta.noun}</h2>
            <p className="chart-card-sub">คำนวณจาก รายรับ ลบ รายจ่าย ({meta.noun})</p>
          </div>
        </div>

        <div className="chart-box">
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={seriesData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="netFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0f766e" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#0f766e" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                interval="preserveStartEnd"
              />
              <YAxis
                tickFormatter={(v: number) => formatBahtCompact(v)}
                tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-strong)',
                  borderRadius: '12px',
                  color: 'var(--text-primary)',
                }}
                formatter={(value: number) => [`฿${formatBaht(Number(value))}`, 'คงเหลือสุทธิ']}
                labelFormatter={(_, payload) =>
                  (payload?.[0]?.payload as PeriodPoint | undefined)?.fullLabel ?? ''
                }
              />
              <Area
                type="monotone"
                dataKey="net"
                name="คงเหลือสุทธิ"
                stroke="#0f766e"
                strokeWidth={2.5}
                fill="url(#netFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Breakdowns Grid: Period Summary & Top Expense Items */}
      <div className="breakdown-grid">
        <section className="chart-card" aria-labelledby="period-breakdown-title">
          <div className="chart-card-head">
            <h2 id="period-breakdown-title" className="icon-heading">
              <Calendar size={18} aria-hidden="true" />
              {meta.breakdownTitle}
            </h2>
          </div>
          <div className="batch-summary-list">
            {[...seriesData].reverse().map((item) => (
              <div key={item.key} className="batch-summary-item">
                <div className="batch-summary-top">
                  <span className="batch-pill">{item.fullLabel}</span>
                  <span className="batch-count">{item.count} รายการ</span>
                </div>
                <div className="batch-summary-nums">
                  <span className="text-income">รับ +{formatBaht(item.income)}</span>
                  <span className="text-expense">จ่าย -{formatBaht(item.expense)}</span>
                  <strong className={item.net >= 0 ? 'text-income' : 'text-expense'}>
                    สุทธิ {item.net >= 0 ? '+' : '-'}
                    {formatBaht(Math.abs(item.net))}
                  </strong>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="chart-card" aria-labelledby="top-items-title">
          <div className="chart-card-head">
            <h2 id="top-items-title" className="icon-heading">
              <Store size={18} aria-hidden="true" />
              รายการยอดจ่ายสูงสุด
            </h2>
          </div>
          {topExpenseItems.length === 0 ? (
            <p className="muted-note">ยังไม่มีรายการรายจ่าย</p>
          ) : (
            <div className="merchant-bar-list">
              {topExpenseItems.map((m) => (
                <div key={m.name} className="merchant-bar-item">
                  <div className="merchant-bar-meta">
                    <span className="merchant-bar-name">{m.name}</span>
                    <span className="merchant-bar-val">
                      ฿{formatBaht(m.total)} ({m.count})
                    </span>
                  </div>
                  <div className="merchant-bar-track" aria-hidden="true">
                    <div
                      className="merchant-bar-fill"
                      style={{ width: `${m.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
