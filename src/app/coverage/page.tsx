import { readDutyData } from "../lib/supabaseData";
import { monthDates, operatesOnDate, requiredStaff } from "@/engine/rules";
import styles from "../page.module.css";

export const dynamic = "force-dynamic";

export default async function Coverage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; view?: string }>;
}) {
  const params = await searchParams;
  const month =
    params.month && /^\d{4}-\d{2}$/.test(params.month)
      ? params.month
      : new Date().toISOString().slice(0, 7);
  const result = await readDutyData(month);
  if (!result.ok) return <State error={result.error} />;
  const { input, plan } = result.data;
  const dates = monthDates(month);

  return (
    <main className={styles.main}>
      <section className={styles.headingRow}>
        <div>
          <p className={styles.eyebrow}>Assigned coverage</p>
          <h1>Coverage</h1>
        </div>
        <form method="get" className={styles.podForm}>
          <label htmlFor="month">Month</label>
          <input id="month" name="month" type="month" defaultValue={month} />
        </form>
      </section>
      <div className={styles.coverageList}>
        {input.brandProcesses.map((bp) => {
          const brand = input.brands.find((item) => item.id === bp.brandId);
          const process = input.processes.find((item) => item.id === bp.processId);
          return (
            <section className={styles.coverageRowPanel} key={bp.id}>
              <h2>{brand?.name ?? "Brand"} · {process?.name ?? "Process"}</h2>
              <div className={styles.coverageDayGrid}>
                {dates.map((date) => {
                  if (!operatesOnDate(bp, date, input.holidays)) {
                    return (
                      <div className={styles.coverageDayClosed} key={date}>
                        <strong>{date.slice(-2)}</strong><span>Closed</span>
                      </div>
                    );
                  }
                  const required = requiredStaff(bp, date);
                  const staffed = new Set(
                    plan.coverage
                      .filter(
                        (entry) =>
                          entry.brandProcessId === bp.id &&
                          entry.date === date &&
                          entry.source !== "gap" &&
                          entry.employeeId,
                      )
                      .map((entry) => entry.employeeId),
                  ).size;
                  return (
                    <div
                      className={
                        staffed < required
                          ? styles.coverageDayGap
                          : styles.coverageDay
                      }
                      key={date}
                    >
                      <strong>{date.slice(-2)}</strong>
                      <span>{staffed}/{required}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}

function State({ error }: { error: string }) {
  return (
    <main className={styles.main}>
      <div className={styles.setupState} role="alert">
        <p className={styles.eyebrow}>Data unavailable</p>
        <h1>Coverage unavailable</h1>
        <p>{error}</p>
      </div>
    </main>
  );
}
