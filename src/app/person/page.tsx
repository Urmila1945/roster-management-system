import { readDutyData } from "../lib/supabaseData";
import { monthDates } from "@/engine/rules";
import styles from "../page.module.css";

export const dynamic = "force-dynamic";

export default async function Person({
  searchParams,
}: {
  searchParams: Promise<{ employee?: string; month?: string }>;
}) {
  const params = await searchParams;
  const month =
    params.month && /^\d{4}-\d{2}$/.test(params.month)
      ? params.month
      : new Date().toISOString().slice(0, 7);
  const result = await readDutyData(month);
  if (!result.ok) return <State error={result.error} />;
  const { plan, employeeLabels } = result.data;
  const employeeId =
    employeeLabels.find((employee) => employee.id === params.employee)?.id ??
    employeeLabels[0]?.id;
  const employee = employeeLabels.find((item) => item.id === employeeId);
  const dates = monthDates(month);

  return (
    <main className={styles.main}>
      <section className={styles.headingRow}>
        <div>
          <p className={styles.eyebrow}>Person calendar</p>
          <h1>{employee?.name ?? "No employee"}</h1>
        </div>
        <form method="get" className={styles.podForm}>
          <label htmlFor="employee">Person</label>
          <select id="employee" name="employee" defaultValue={employeeId}>
            {employeeLabels.map((item) => (
              <option value={item.id} key={item.id}>{item.name}</option>
            ))}
          </select>
          <input type="month" name="month" defaultValue={month} aria-label="Month" />
        </form>
      </section>
      {employee && (
        <div className={styles.personGrid}>
          {dates.map((date) => {
            const day = plan.days.find(
              (item) => item.employeeId === employeeId && item.date === date,
            );
            const status = day?.status ?? "work";
            return (
              <div className={styles[`person_${status}`]} key={date}>
                <strong>{date.slice(-2)}</strong>
                <span>
                  {status === "weekly_off"
                    ? "Off"
                    : status === "comp_off"
                      ? "Comp off"
                      : status[0].toUpperCase() + status.slice(1)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}

function State({ error }: { error: string }) {
  return (
    <main className={styles.main}>
      <div className={styles.setupState} role="alert">
        <p className={styles.eyebrow}>Data unavailable</p>
        <h1>Person calendar unavailable</h1>
        <p>{error}</p>
      </div>
    </main>
  );
}
