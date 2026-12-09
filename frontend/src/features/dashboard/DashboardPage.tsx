// Dashboard, mockup B "Ledger" (spec 4.4, R-DASH-1..8).
import { format, parseISO } from "date-fns";
import { Check } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useDashboard, useMarkDone } from "../../api/hooks";
import type { TimelineEntry } from "../../api/types";
import { useToast } from "../../app/toast";
import { ErrorState, Loading } from "../../components/States";
import { TYPE_ICON, TYPE_LABEL } from "../../components/Timeline";
import { dateTime, dueText, money, plural, rate, relativeTime, shortDate, weekdayLong } from "../../lib/format";
import { Funnel, OpenByStage, RevenueChart, WonLostChart } from "./charts";

export function greeting(hour: number) {
  return hour < 12 ? "Good morning." : hour < 18 ? "Good afternoon." : "Good evening.";
}

function RecordLink({ e }: { e: TimelineEntry }) {
  return (
    <span className="rec-links">
      {e.deal_id ? (
        <Link className="link" to={`/deals/${e.deal_id}`}>
          {e.deal_name}
        </Link>
      ) : e.contact_id ? (
        <Link className="link" to={`/contacts/${e.contact_id}`}>
          {e.contact_name}
        </Link>
      ) : null}
      {e.organization_name && <span className="muted"> · {e.organization_name}</span>}
    </span>
  );
}

function FollowUps({ overdue, upcoming, today }: { overdue: TimelineEntry[]; upcoming: TimelineEntry[]; today: string }) {
  const [tab, setTab] = useState<"overdue" | "upcoming">(overdue.length ? "overdue" : "upcoming");
  const markDone = useMarkDone();
  const toast = useToast();
  const list = tab === "overdue" ? overdue : upcoming;
  return (
    <section className="panel dash-p" aria-label="Follow-ups">
      <div className="panel-head">
        <h2>Follow-ups</h2>
      </div>
      <div className="pills" role="tablist" aria-label="Follow-ups">
        <button role="tab" aria-selected={tab === "overdue"} className={`pill ${tab === "overdue" ? "on alert" : ""}`} onClick={() => setTab("overdue")}>
          Overdue · {overdue.length}
        </button>
        <button role="tab" aria-selected={tab === "upcoming"} className={`pill ${tab === "upcoming" ? "on" : ""}`} onClick={() => setTab("upcoming")}>
          Coming up · {upcoming.length}
        </button>
      </div>
      {list.length === 0 ? (
        <p className="muted" style={{ padding: "16px 0" }}>
          {tab === "overdue" ? "Nothing overdue." : "No follow-ups due in the next 14 days."}
        </p>
      ) : (
        <ul className="fu-list" role="tabpanel" aria-label={tab === "overdue" ? "Overdue" : "Coming up"}>
          {list.map((a) => {
            const Icon = TYPE_ICON[a.type];
            const late = a.follow_up_date! < today;
            return (
              <li key={a.id} className="fu">
                <span className={`fu-ic ${late ? "od" : ""}`} role="img" aria-label={TYPE_LABEL[a.type]}>
                  <Icon size={15} />
                </span>
                <div className="fu-main">
                  <div>{a.description}</div>
                  <RecordLink e={a} />
                </div>
                <div className="fu-when">
                  <div className={`num ${late ? "late-text" : ""}`}>{shortDate(a.follow_up_date!)}</div>
                  <div className={late ? "late-text small" : "muted small"}>{dueText(a.follow_up_date!, today)}</div>
                </div>
                <button
                  className="done-btn"
                  aria-label={`Mark done: ${a.description}`}
                  title="Mark done"
                  disabled={markDone.isPending && markDone.variables?.id === a.id}
                  onClick={() =>
                    markDone.mutate(
                      { id: a.id, done: true },
                      { onSuccess: () => toast("Follow-up marked done"), onError: (e) => toast(e.message, "error") },
                    )
                  }
                >
                  <Check size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Recent({ items }: { items: TimelineEntry[] }) {
  return (
    <section className="panel dash-p" aria-label="Recent activity">
      <div className="panel-head">
        <h2>Recent activity</h2>
      </div>
      {items.length === 0 ? (
        <p className="muted">Nothing yet.</p>
      ) : (
        <ul className="ra-list">
          {items.map((e) => {
            const Icon = TYPE_ICON[e.type];
            return (
              <li key={`${e.kind}-${e.id}`} className="ra">
                <span className="when" title={dateTime(e.at)}>
                  {relativeTime(e.at)}
                </span>
                <span className={`ra-ic ${e.type}`} role="img" aria-label={TYPE_LABEL[e.type]}>
                  <Icon size={14} />
                </span>
                <div>
                  <div>{e.description}</div>
                  <RecordLink e={e} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function DashboardPage() {
  const dash = useDashboard();
  if (dash.isPending) return <Loading label="Loading the dashboard" />;
  if (dash.isError) return <ErrorState error={dash.error} />;
  const d = dash.data;
  const k = d.kpis;
  const now = new Date();
  const first = d.monthly[0]?.month;
  const last = d.monthly[d.monthly.length - 1]?.month;
  const period = first && last ? `${format(parseISO(`${first}-01`), "MMM yyyy")}–${format(parseISO(`${last}-01`), "MMM yyyy")}` : "";

  return (
    <div className="dash">
      <header className="dash-head">
        <h1 className="hello">
          {greeting(now.getHours())}{" "}
          <em title={plural(k.won_this_month.count, "deal") + " won this month"} data-testid="won-this-month">
            {money(k.won_this_month.value)}
          </em>{" "}
          won so far this month.
        </h1>
        <p className="muted dash-date">
          {weekdayLong(parseISO(d.today))} · {plural(k.won_this_month.count, "deal")} won this month ·{" "}
          <span className={k.overdue_follow_ups ? "late-text" : ""}>{plural(k.overdue_follow_ups, "follow-up")} overdue</span> ·{" "}
          {plural(k.open_pipeline.late, "deal")} running late
        </p>
      </header>

      <section className="panel hero" aria-label="Key figures">
        <div className="hero-k">
          <div className="hk" data-testid="kpi-won-12">
            <div className="l">Revenue won, last 12 months (USD)</div>
            <div className="v sea num">{money(k.won_12_months.value)}</div>
            <div className="d">{plural(k.won_12_months.count, "deal")}</div>
          </div>
          <div className="hk" data-testid="kpi-open">
            <div className="l">Open pipeline (USD)</div>
            <div className="v num">{money(k.open_pipeline.value)}</div>
            <div className="d">{plural(k.open_pipeline.count, "open deal")}</div>
          </div>
          <div className="hk" data-testid="kpi-expected">
            <div className="l">Expected revenue (USD)</div>
            <div className="v num">{money(k.expected_revenue)}</div>
            <div className="d">value × probability of close</div>
          </div>
          <div className="hk" data-testid="kpi-win-rate">
            <div className="l">Win rate, 12 months</div>
            <div className="v num">{rate(k.win_rate.rate)}</div>
            <div className="d">
              {k.win_rate.won} won · {k.win_rate.lost} lost
            </div>
          </div>
        </div>
        <div className="hero-c">
          <div className="panel-head">
            <h2>Revenue won per month (USD)</h2>
            <span className="muted small">{period}, by close date</span>
          </div>
          <RevenueChart data={d.monthly} />
        </div>
      </section>

      <div className="dash-row r3">
        <section className="panel dash-p" aria-label="Deals won and lost">
          <div className="panel-head">
            <h2>Deals won and lost</h2>
            <span className="muted small">per month</span>
          </div>
          <WonLostChart data={d.monthly} />
        </section>
        <section className="panel dash-p" aria-label="Sales funnel">
          <div className="panel-head">
            <h2>Sales funnel (USD)</h2>
            <span className="muted small">reached each stage</span>
          </div>
          <Funnel funnel={d.funnel} />
        </section>
        <section className="panel dash-p" aria-label="Open pipeline by stage">
          <div className="panel-head">
            <h2>Open pipeline (USD)</h2>
            <span className="muted small">value · expected</span>
          </div>
          <OpenByStage stages={d.stages} total={k.open_pipeline.value} />
        </section>
      </div>

      <div className="dash-row r2">
        <FollowUps key={d.today} overdue={d.follow_ups.overdue} upcoming={d.follow_ups.upcoming} today={d.today} />
        <Recent items={d.recent} />
      </div>
    </div>
  );
}
