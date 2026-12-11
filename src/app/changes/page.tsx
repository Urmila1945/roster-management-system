import { readDutyData } from "../lib/supabaseData";
import { generate } from "@/engine/generate";
import { validate } from "@/engine/validate";
import { suggest } from "@/engine/suggest";
import styles from "../page.module.css";

export const dynamic = "force-dynamic";

export default async function Changes({
  searchParams,
}: {
  searchParams: Promise<{
    employee?: string;
    date?: string;
    month?: string;
  }>;
}) {
  const params = await searchParams;
  const month =
    params.month && /^\d{4}-\d{2}$/.test(params.month)
      ? params.month
      : new Date().toISOString().slice(0, 7);
  const result = await readDutyData(month);
  if (!result.ok) return <State error={result.error} />;
  const { input, employeeLabels } = result.data;
  const date =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : `${month}-01`;
  const employeeId =
    employeeLabels.find((employee) => employee.id === params.employee)?.id ??
    employeeLabels[0]?.id;

  const previewInput = employeeId
    ? {
        ...input,
        leaves: [
          ...input.leaves,
          {
            employeeId,
            startDate: date,
            endDate: date,
            type: "leave" as const,
            status: "approved" as const,
          },
        ],
      }
    : input;
  const before = generate(input, `${month}-01`);
  const after = generate(previewInput, `${month}-01`);
  const beforeBlockers = validate(input, before).filter(
    (issue) => issue.severity === "blocker",
  ).length;
  const afterBlockers = validate(previewInput, after).filter(
    (issue) => issue.severity === "blocker",
  ).length;
  const gap = after.coverage.find(
    (entry) =>
      entry.date === date &&
      entry.source === "gap",
  );
  const fixes = gap
    ? suggest(previewInput, after, date, gap.brandProcessId)
    : [];

  return (
    <main className={styles.main}>
      <section className={styles.headingRow}>
        <div>
          <p className={styles.eyebrow}>Leave preview</p>
          <h1>Changes</h1>
        </div>
      </section>
      <form method="get" className={styles.changeForm}>
        <label>
          Person
          <select name="employee" defaultValue={employeeId}>
            {employeeLabels.map((employee) => (
              <option value={employee.id} key={employee.id}>
                {employee.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input name="date" type="date" defaultValue={date} />
        </label>
        <input name="month" type="hidden" value={month} />
        <button type="submit">Preview leave</button>
      </form>
      <div className={styles.beforeAfter}>
        <section>
          <h2>Before</h2>
          <strong>{beforeBlockers} blockers</strong>
        </section>
        <section>
          <h2>After leave</h2>
          <strong>{afterBlockers} blockers</strong>
        </section>
      </div>
      <section className={styles.panel}>
        <h2>Ranked fixes</h2>
        {fixes.map((fix, index) => (
          <article className={styles.fixRow} key={`${fix.employeeId}-${index}`}>
            <strong>{index + 1}. {employeeLabels.find((item) => item.id === fix.employeeId)?.name ?? fix.employeeId}</strong>
            <span>{fix.action === "assign" ? "Assign" : `Move off to ${fix.weeklyOffToDate}`}</span>
            {fix.sideEffects.map((effect) => <small key={effect}>{effect}</small>)}
          </article>
        ))}
        {fixes.length === 0 && (
          <p>No ranked engine fix is available for the preview gap.</p>
        )}
      </section>
      <p className={styles.localNotice}>
        Preview only. This change is not saved to Supabase.
      </p>
    </main>
  );
}

function State({ error }: { error: string }) {
  return (
    <main className={styles.main}>
      <div className={styles.setupState} role="alert">
        <p className={styles.eyebrow}>Data unavailable</p>
        <h1>Changes unavailable</h1>
        <p>{error}</p>
      </div>
    </main>
  );
}
