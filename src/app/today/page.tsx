import { readDutyData } from "../lib/supabaseData";
import { validate } from "@/engine/validate";
import styles from "../page.module.css";

export const dynamic = "force-dynamic";

export default async function Today({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const params = await searchParams;
  const date =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : new Date().toISOString().slice(0, 10);
  const month = `${date.slice(0, 7)}-01`;
  const result = await readDutyData(month);
  if (!result.ok) {
    return <State title="Today unavailable" error={result.error} />;
  }
  const { input, plan, employeeLabels } = result.data;
  const issues = validate(input, plan);
  const working = plan.days.filter(
    (day) => day.date === date && day.status === "work",
  );
  const gaps = plan.coverage.filter(
    (entry) => entry.date === date && entry.source === "gap",
  );
  const nextDates = Array.from({ length: 7 }, (_, index) => {
    const next = new Date(`${date}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + index);
    return next.toISOString().slice(0, 10);
  });
  const risks = nextDates.flatMap((riskDate) =>
    plan.coverage
      .filter(
        (entry) =>
          entry.date === riskDate &&
          entry.source === "gap",
      )
      .map((entry) => ({
        date: riskDate,
        entry,
      })),
  );
  const nameById = new Map(
    employeeLabels.map((employee) => [employee.id, employee.name]),
  );

  return (
    <main className={styles.main} aria-labelledby="today-title">
      <section className={styles.headingRow}>
        <div>
          <p className={styles.eyebrow}>Operations today</p>
          <h1 id="today-title">{date}</h1>
        </div>
      </section>
      <div className={styles.todayGrid}>
        <section className={styles.panel}>
          <h2>Working today</h2>
          <strong className={styles.metric}>{working.length}</strong>
          <ul className={styles.nameList}>
            {working.map((day) => (
              <li key={day.employeeId}>
                {nameById.get(day.employeeId) ?? day.employeeId}
              </li>
            ))}
          </ul>
          {working.length === 0 && <p>No working schedule found for this date.</p>}
        </section>
        <section className={styles.panel}>
          <h2>Uncovered</h2>
          <strong className={styles.metricGap}>{gaps.length}</strong>
          {gaps.map((gap) => (
            <p key={`${gap.brandProcessId}-${gap.date}`}>
              {input.brands.find(
                (brand) =>
                  brand.id ===
                  input.brandProcesses.find((bp) => bp.id === gap.brandProcessId)?.brandId,
              )?.name ?? "Brand"} ·
              {" "}{gap.gapReason ?? "Minimum staffing not met"}
            </p>
          ))}
          {gaps.length === 0 && <p>All operating processes are covered.</p>}
        </section>
        <section className={styles.panel}>
          <h2>Next 7 days</h2>
          {risks.map((risk) => (
            <p key={`${risk.date}-${risk.entry.brandProcessId}`}>
              {risk.date}: 1 gap
            </p>
          ))}
          {risks.length === 0 && <p>No uncovered dates found.</p>}
        </section>
      </div>
      {issues.some((issue) => issue.severity === "blocker") && (
        <p className={styles.localNotice}>
          This preview has blockers. Publishing must remain blocked.
        </p>
      )}
    </main>
  );
}

function State({ title, error }: { title: string; error: string }) {
  return (
    <main className={styles.main}>
      <div className={styles.setupState} role="alert">
        <p className={styles.eyebrow}>Data unavailable</p>
        <h1>{title}</h1>
        <p>{error}</p>
      </div>
    </main>
  );
}
