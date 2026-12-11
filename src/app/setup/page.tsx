import { revalidatePath } from "next/cache";
import { readDutyData } from "../lib/supabaseData";
import styles from "../page.module.css";

async function addBrand(formData: FormData) {
  "use server";
  const baseUrl = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!baseUrl || !serviceKey) return;
  const name = String(formData.get("name") ?? "").trim();
  const podId = String(formData.get("podId") ?? "").trim();
  if (!name || !podId) return;
  const brandId = `brand-${Date.now()}`;
  const brandResponse = await fetch(`${baseUrl}/rest/v1/brands`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify({
      id: brandId,
      pod_id: podId,
      name,
      active: true,
    }),
  });
  if (!brandResponse.ok) return;
  await fetch(`${baseUrl}/rest/v1/brand_processes`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      id: `bp-${brandId}-cs`,
      brand_id: brandId,
      process_id: "cs",
      calendar_type: "ALL_365",
      min_staff: 1,
      weekday_overrides: {},
    }),
  });
  revalidatePath("/setup");
  revalidatePath("/");
  revalidatePath("/month");
  revalidatePath("/coverage");
}

async function removeBrand(formData: FormData) {
  "use server";
  const baseUrl = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const brandId = String(formData.get("brandId") ?? "").trim();
  if (!baseUrl || !serviceKey || !brandId) return;
  await fetch(`${baseUrl}/rest/v1/brands?id=eq.${encodeURIComponent(brandId)}`, {
    method: "DELETE",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
    },
  });
  revalidatePath("/setup");
  revalidatePath("/");
  revalidatePath("/month");
  revalidatePath("/coverage");
}

export default async function Setup({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const month =
    params.month && /^\d{4}-\d{2}$/.test(params.month)
      ? params.month
      : new Date().toISOString().slice(0, 7);
  const result = await readDutyData(month);
  if (!result.ok) return <State error={result.error} />;
  const { input, pods } = result.data;

  return (
    <main className={styles.main}>
      <section className={styles.headingRow}>
        <div>
          <p className={styles.eyebrow}>Roster configuration</p>
          <h1>Setup</h1>
        </div>
      </section>
      <div className={styles.setupGrid}>
        <section className={styles.panel}>
          <h2>Add brand</h2>
          <form action={addBrand} className={styles.changeForm}>
            <label>
              Brand name
              <input name="name" required />
            </label>
            <label>
              Pod
              <select name="podId" required>
                {pods.map((pod) => (
                  <option value={pod.id} key={pod.id}>{pod.name}</option>
                ))}
              </select>
            </label>
            <button type="submit">Add brand</button>
          </form>
        </section>
        <section className={styles.panel}>
          <h2>Master data</h2>
          <dl className={styles.setupCounts}>
            <div><dt>Pods</dt><dd>{pods.length}</dd></div>
            <div><dt>Employees</dt><dd>{input.employees.length}</dd></div>
            <div><dt>Brands</dt><dd>{input.brands.length}</dd></div>
            <div><dt>Processes</dt><dd>{input.brandProcesses.length}</dd></div>
            <div><dt>Holidays</dt><dd>{input.holidays.length}</dd></div>
          </dl>
        </section>
        <section className={styles.panel}>
          <h2>Brand list</h2>
          <ul className={styles.nameList}>
            {input.brands.map((brand) => (
              <li key={brand.id}>
                <form action={removeBrand} className={styles.inlineAction}>
                  <span>{brand.name}</span>
                  <input type="hidden" name="brandId" value={brand.id} />
                  <button type="submit">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

function State({ error }: { error: string }) {
  return (
    <main className={styles.main}>
      <div className={styles.setupState} role="alert">
        <p className={styles.eyebrow}>Server configuration</p>
        <h1>Setup unavailable</h1>
        <p>{error}</p>
      </div>
    </main>
  );
}
