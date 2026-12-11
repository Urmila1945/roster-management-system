import { readDutyData } from "../lib/supabaseData";
import styles from "../page.module.css";

export const dynamic = "force-dynamic";

export default async function Fragile() {
  const month = new Date().toISOString().slice(0, 7);
  const result = await readDutyData(month);
  if (!result.ok) return <State error={result.error} />;
  const { input } = result.data;

  const fragile = input.brands
    .map((brand) => {
      const brandProcesses = input.brandProcesses.filter(
        (bp) => bp.brandId === brand.id,
      );
      const backupCount = brandProcesses.reduce((count, bp) => {
        return count + new Set(
          input.assignments
            .filter(
              (assignment) =>
                assignment.brandProcessId === bp.id &&
                assignment.type === "backup",
            )
            .map((assignment) => assignment.employeeId),
        ).size;
      }, 0);
      return { brand, backupCount };
    })
    .filter((item) => item.backupCount <= 1)
    .sort(
      (a, b) =>
        a.backupCount - b.backupCount ||
        a.brand.name.localeCompare(b.brand.name),
    );

  return (
    <main className={styles.main}>
      <section className={styles.headingRow}>
        <div>
          <p className={styles.eyebrow}>Coverage risk</p>
          <h1>Fragile brands</h1>
        </div>
      </section>
      <div className={styles.fragileList}>
        {fragile.map(({ brand, backupCount }) => (
          <article key={brand.id}>
            <strong>{brand.name}</strong>
            <span>{backupCount === 0 ? "No backup" : "1 backup"}</span>
          </article>
        ))}
        {fragile.length === 0 && (
          <p>No brands have fewer than two backups.</p>
        )}
      </div>
    </main>
  );
}

function State({ error }: { error: string }) {
  return (
    <main className={styles.main}>
      <div className={styles.setupState} role="alert">
        <p className={styles.eyebrow}>Data unavailable</p>
        <h1>Fragile brand data unavailable</h1>
        <p>{error}</p>
      </div>
    </main>
  );
}
