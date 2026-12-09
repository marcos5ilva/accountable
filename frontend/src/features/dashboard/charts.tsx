// Dashboard charts (mockup B). Stage marks are always labelled with the stage name,
// because the brand stage colours alone are too close for some readers.
import { format, parseISO } from "date-fns";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Dashboard } from "../../api/types";
import { Money } from "../../components/Chips";
import { compactMoney, money, plural } from "../../lib/format";
import { STAGE_COLOR, STAGE_LABEL, STAGE_TEXT_ON_FILL } from "../../lib/stages";

const AXIS = { fontFamily: "JetBrains Mono, monospace", fontSize: 11, fill: "#4A6670" };
const month = (m: string, f = "MMM") => format(parseISO(`${m}-01`), f);

function ChartTip({ active, payload, label, render }: { active?: boolean; payload?: { value: number; dataKey: string }[]; label?: string; render: (p: { value: number; dataKey: string }[]) => React.ReactNode }) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div className="chart-tip">
      <div className="chart-tip-l">{month(label, "MMMM yyyy")}</div>
      {render(payload)}
    </div>
  );
}

export function RevenueChart({ data }: { data: Dashboard["monthly"] }) {
  return (
    <div role="img" aria-label="Line chart of revenue won per month over the last 12 months">
      <ResponsiveContainer width="100%" height={300} initialDimension={{ width: 800, height: 300 }}>
        <AreaChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: 4 }}>
          <defs>
            <linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#06D6A0" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#06D6A0" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#E3EAEC" />
          <XAxis dataKey="month" tickFormatter={(m) => month(m)} tick={AXIS} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v) => compactMoney(v)} tick={AXIS} axisLine={false} tickLine={false} width={56} />
          <Tooltip
            cursor={{ stroke: "#8FA3AA", strokeDasharray: "3 3" }}
            content={<ChartTip render={(p) => <div className="chart-tip-v">{money(p[0].value)}</div>} />}
          />
          <Area
            type="linear"
            dataKey="won_value"
            stroke="#06D6A0"
            strokeWidth={2}
            fill="url(#rev-fill)"
            dot={{ r: 4, fill: "#fff", stroke: "#06D6A0", strokeWidth: 2 }}
            activeDot={{ r: 6, fill: "#06D6A0", stroke: "#fff", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
      <MonthlyTable data={data} />
    </div>
  );
}

export function WonLostChart({ data }: { data: Dashboard["monthly"] }) {
  return (
    <div role="img" aria-label="Bar chart of deals won and lost per month">
      <ResponsiveContainer width="100%" height={210} initialDimension={{ width: 380, height: 210 }}>
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -24 }} barGap={1} barCategoryGap="14%">
          <CartesianGrid vertical={false} stroke="#E3EAEC" />
          <XAxis dataKey="month" tickFormatter={(m) => month(m)} tick={{ ...AXIS, fontSize: 10 }} axisLine={false} tickLine={false} interval={0} />
          <YAxis allowDecimals={false} domain={[0, (max: number) => Math.max(2, max + 1)]} tick={AXIS} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: "rgba(7,59,76,0.05)" }}
            content={
              <ChartTip
                render={(p) => (
                  <div className="chart-tip-v small">
                    {plural(p.find((x) => x.dataKey === "won_count")?.value ?? 0, "deal")} won · {p.find((x) => x.dataKey === "lost_count")?.value ?? 0} lost
                  </div>
                )}
              />
            }
          />
          <Bar dataKey="won_count" name="Won" fill="#06D6A0" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="lost_count" name="Lost" fill="#8FA3AA" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
      <div className="legend">
        <span>
          <span className="dot" style={{ background: "#06D6A0" }} /> Won
        </span>
        <span>
          <span className="dot" style={{ background: "#8FA3AA" }} /> Lost
        </span>
      </div>
    </div>
  );
}

function MonthlyTable({ data }: { data: Dashboard["monthly"] }) {
  return (
    <table className="sr-only">
      <caption>Won and lost per month</caption>
      <thead>
        <tr>
          <th>Month</th>
          <th>Revenue won (USD)</th>
          <th>Deals won</th>
          <th>Deals lost</th>
        </tr>
      </thead>
      <tbody>
        {data.map((m) => (
          <tr key={m.month}>
            <td>{month(m.month, "MMMM yyyy")}</td>
            <td>{money(m.won_value)}</td>
            <td>{m.won_count}</td>
            <td>{m.lost_count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Funnel of value that reached each stage (C8), Lost beside it. */
export function Funnel({ funnel }: { funnel: Dashboard["funnel"] }) {
  const top = Math.max(1, funnel.steps[0]?.value ?? 1);
  return (
    <div>
      <ol className="funnel" aria-label="Sales funnel">
        {funnel.steps.map((s, i) => {
          const width = Math.max(40, Math.min(100, 100 - i * 13, (s.value / top) * 100));
          return (
            <li key={s.stage} style={{ width: `${width}%`, background: STAGE_COLOR[s.stage], color: STAGE_TEXT_ON_FILL[s.stage] }}>
              <Link to="/pipeline" aria-label={`${STAGE_LABEL[s.stage]}: ${plural(s.count, "deal")}, ${money(s.value)}`}>
                <span>
                  {STAGE_LABEL[s.stage]} <span className="num funnel-n">· {s.count}</span>
                </span>
                <span className="num" title={money(s.value)}>
                  {compactMoney(s.value)}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="funnel-lost muted">
        {plural(funnel.lost.count, "deal")} lost along the way · <Money cents={funnel.lost.value} />
      </p>
    </div>
  );
}

/** Donut of open value per stage with a value / expected table (R-DASH-5). */
export function OpenByStage({ stages, total }: { stages: Dashboard["stages"]; total: number }) {
  const data = stages.filter((s) => s.value > 0);
  return (
    <div>
      <div className="donut" role="img" aria-label={`Open pipeline ${money(total)}, split by stage`}>
        <ResponsiveContainer width="100%" height={170} initialDimension={{ width: 300, height: 170 }}>
          <PieChart>
            <Pie
              data={data.length ? data : [{ stage: "new", value: 1 }]}
              dataKey="value"
              nameKey="stage"
              innerRadius={58}
              outerRadius={78}
              startAngle={90}
              endAngle={-270}
              stroke="#fff"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {(data.length ? data : [{ stage: "new" as const }]).map((s) => (
                <Cell key={s.stage} fill={data.length ? STAGE_COLOR[s.stage] : "#E3EAEC"} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) =>
                active && payload?.length && data.length ? (
                  <div className="chart-tip">
                    <div className="chart-tip-l">{STAGE_LABEL[payload[0].payload.stage as keyof typeof STAGE_LABEL]}</div>
                    <div className="chart-tip-v">{money(payload[0].value as number)}</div>
                  </div>
                ) : null
              }
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center">
          <span className="num" title={money(total)}>
            {compactMoney(total)}
          </span>
          <span className="muted">open (USD)</span>
        </div>
      </div>
      <table className="stage-table">
        <thead>
          <tr>
            <th>Stage</th>
            <th className="num">Value</th>
            <th className="num">Expected</th>
          </tr>
        </thead>
        <tbody>
          {stages.map((s) => (
            <tr key={s.stage}>
              <td>
                <Link to="/pipeline">
                  <span className="dot" style={{ background: STAGE_COLOR[s.stage], marginRight: 8 }} />
                  {STAGE_LABEL[s.stage]}
                </Link>
              </td>
              <td className="num">
                <Money cents={s.value} />
              </td>
              <td className="num muted">
                <Money cents={s.expected} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
