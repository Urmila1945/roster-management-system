import { generate } from "@/engine/generate";
import type { ReactNode } from "react";
import type {
  Assignment,
  Brand,
  BrandProcess,
  CalendarType,
  CoverageEntry,
  Employee,
  Holiday,
  Leave,
  Process,
  RosterInput,
  RosterPlan,
  RosterDay,
} from "@/engine/types";
import DutyBoard from "./DutyBoard";
import styles from "./page.module.css";

type SearchParams = { month?: string | string[]; pod?: string | string[] };

type SupabaseRow = Record<string, unknown>;

function StatePage({
  eyebrow,
  title,
  children,
  alert = false,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
  alert?: boolean;
}) {
  return (
    <div className={styles.appShell}>
      <header className={styles.topRail}>
        <div className={styles.brandMark}>Duty Board</div>
      </header>
      <main className={styles.main}>
        <div className={styles.setupState} role={alert ? "alert" : undefined}>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h1>{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}

async function getSupabaseRows(
  baseUrl: string,
  serviceKey: string,
  table: string,
  query = "",
): Promise<{ rows: SupabaseRow[]; error?: string }> {
  try {
    const response = await fetch(
      `${baseUrl}/rest/v1/${table}${query ? `?${query}` : ""}`,
      {
        cache: "no-store",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      },
    );
    if (!response.ok) {
      return { rows: [], error: `${table}: ${response.status} ${await response.text()}` };
    }
    return { rows: (await response.json()) as SupabaseRow[] };
  } catch (error) {
    return { rows: [], error: `${table}: ${error instanceof Error ? error.message : "Request failed"}` };
  }
}

function value(row: SupabaseRow, key: string): string {
  return String(row[key] ?? "");
}

export default async function Home({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const monthParam = Array.isArray(params.month) ? params.month[0] : params.month;
  const podParam = Array.isArray(params.pod) ? params.pod[0] : params.pod;
  const month = monthParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam)
    ? monthParam
    : new Date().toISOString().slice(0, 7);
  const podId = podParam ?? "";

  const baseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  if (!baseUrl || !serviceKey) {
    return (
      <StatePage eyebrow="Server configuration" title="Supabase is not configured">
        <p>
          Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code>SUPABASE_SERVICE_ROLE_KEY</code>, apply the schema and seed,
          then reload this page.
        </p>
        <ol>
          <li>Keep the service role key in a server-only environment variable.</li>
          <li>Apply <code>supabase/migrations/20261208000000_initial_schema.sql</code>.</li>
          <li>Load your roster seed or organization data.</li>
        </ol>
      </StatePage>
    );
  }

  const [
    podsResult,
    employeesResult,
    brandsResult,
    processesResult,
    brandProcessesResult,
    assignmentsResult,
    holidaysResult,
    leavesResult,
  ] = await Promise.all([
    getSupabaseRows(baseUrl, serviceKey, "pods", "select=id,name&order=name"),
    getSupabaseRows(baseUrl, serviceKey, "employees", "select=id,pod_id,full_name,role,preferred_off,max_consecutive_days,active"),
    getSupabaseRows(baseUrl, serviceKey, "brands", "select=id,pod_id,name,active"),
    getSupabaseRows(baseUrl, serviceKey, "processes", "select=id,name"),
    getSupabaseRows(baseUrl, serviceKey, "brand_processes", "select=id,brand_id,process_id,calendar_type,min_staff,weekday_overrides"),
    getSupabaseRows(baseUrl, serviceKey, "assignments", "select=id,brand_process_id,employee_id,assignment_type,load"),
    getSupabaseRows(baseUrl, serviceKey, "holidays", "select=id,holiday_date,name"),
    getSupabaseRows(baseUrl, serviceKey, "leaves", "select=employee_id,start_date,end_date,leave_type,status"),
  ]);

  const failures = [
    podsResult, employeesResult, brandsResult, processesResult, brandProcessesResult,
    assignmentsResult, holidaysResult, leavesResult,
  ].filter((result) => result.error);

  if (failures.length) {
    return (
      <StatePage eyebrow="Data unavailable" title="Unable to read roster data" alert>
        {failures.map((failure) => (
          <p key={failure.error}>{failure.error}</p>
        ))}
        <p>Verify the migration and server role access, then reload.</p>
      </StatePage>
    );
  }

  if (
    employeesResult.rows.every((row) => row.active === false) ||
    brandsResult.rows.every((row) => row.active === false) ||
    brandProcessesResult.rows.length === 0
  ) {
    return (
      <StatePage eyebrow="No roster data" title="Nothing to schedule yet">
        <p>
          No active employees or brand-process assignments are available. Apply
          the seed or add roster configuration, then reload.
        </p>
      </StatePage>
    );
  }

  const employees: Employee[] = employeesResult.rows
    .filter((row) => row.active !== false)
    .map((row) => ({
      id: value(row, "id"),
      podId: value(row, "pod_id"),
      role: value(row, "role") as Employee["role"],
      preferredOff: Number(row.preferred_off) as Employee["preferredOff"],
      maxConsecutiveDays: Number(row.max_consecutive_days),
      active: true,
    }));
  const brands: Brand[] = brandsResult.rows
    .filter((row) => row.active !== false)
    .map((row) => ({
      id: value(row, "id"),
      podId: value(row, "pod_id"),
      name: value(row, "name"),
      active: true,
    }));
  const processes: Process[] = processesResult.rows.map((row) => ({
    id: value(row, "id"),
    name: value(row, "name"),
  }));
  const brandProcesses: BrandProcess[] = brandProcessesResult.rows.map((row) => ({
    id: value(row, "id"),
    brandId: value(row, "brand_id"),
    processId: value(row, "process_id"),
    calendarType: value(row, "calendar_type") as CalendarType,
    minStaff: Number(row.min_staff),
    weekdayOverrides:
      typeof row.weekday_overrides === "object" && row.weekday_overrides
        ? Object.fromEntries(
            Object.entries(row.weekday_overrides as Record<string, unknown>).map(([day, count]) => [day, Number(count)]),
          ) as BrandProcess["weekdayOverrides"]
        : {},
  }));
  const assignments: Assignment[] = assignmentsResult.rows.map((row) => ({
    id: value(row, "id"),
    brandProcessId: value(row, "brand_process_id"),
    employeeId: value(row, "employee_id"),
    type: value(row, "assignment_type") as Assignment["type"],
    load: Number(row.load),
  }));
  const holidays: Holiday[] = holidaysResult.rows.map((row) => ({
    date: value(row, "holiday_date"),
    name: value(row, "name"),
  }));
  const leaves: Leave[] = leavesResult.rows
    .filter((row) => value(row, "status") === "approved")
    .map((row) => ({
      employeeId: value(row, "employee_id"),
      startDate: value(row, "start_date"),
      endDate: value(row, "end_date"),
      type: value(row, "leave_type") as Leave["type"],
      status: "approved",
    }));

  const input: RosterInput = { employees, brands, processes, brandProcesses, assignments, holidays, leaves };
  let initialPlan: RosterPlan = generate(input, `${month}-01`);

  let rosterStatus: "draft" | "published" | "preview" = "preview";
  const rostersResult = await getSupabaseRows(
    baseUrl,
    serviceKey,
    "rosters",
    `select=id,status,month&month=eq.${encodeURIComponent(`${month}-01`)}&order=version.desc&limit=1`,
  );
  if (rostersResult.error) {
    return (
      <StatePage eyebrow="Data unavailable" title="Unable to read roster state" alert>
        <p>{rostersResult.error}</p>
        <p>Verify the roster migration and server role access, then reload.</p>
      </StatePage>
    );
  }
  if (rostersResult.rows.length > 0) {
    const roster = rostersResult.rows[0];
    const rosterId = value(roster, "id");
    const [daysResult, coverageResult] = await Promise.all([
      getSupabaseRows(baseUrl, serviceKey, "roster_days", `select=employee_id,work_date,status,locked&roster_id=eq.${encodeURIComponent(rosterId)}`),
      getSupabaseRows(baseUrl, serviceKey, "coverage", `select=brand_process_id,work_date,employee_id,coverage_type,locked&roster_id=eq.${encodeURIComponent(rosterId)}`),
    ]);
    if (daysResult.error || coverageResult.error) {
      return (
        <StatePage eyebrow="Data unavailable" title="Unable to read saved roster" alert>
          {daysResult.error && <p>{daysResult.error}</p>}
          {coverageResult.error && <p>{coverageResult.error}</p>}
          <p>Verify roster access, then reload.</p>
        </StatePage>
      );
    }

    const days: RosterDay[] = daysResult.rows.map((row) => ({
      employeeId: value(row, "employee_id"),
      date: value(row, "work_date"),
      status: value(row, "status") as RosterDay["status"],
      locked: Boolean(row.locked),
    }));
    const coverage: CoverageEntry[] = coverageResult.rows.map((row) => ({
      date: value(row, "work_date"),
      brandProcessId: value(row, "brand_process_id"),
      employeeId: row.employee_id ? value(row, "employee_id") : null,
      source: value(row, "coverage_type") as CoverageEntry["source"],
      locked: Boolean(row.locked),
    }));
    initialPlan = { month: `${month}-01`, days, coverage, compOffCredits: [] };
    rosterStatus = value(roster, "status") as "draft" | "published";
  }

  const podRows = podsResult.rows.map((row) => ({
    id: value(row, "id"),
    name: value(row, "name"),
  }));
  const employeeLabels = employeesResult.rows
    .filter((row) => row.active !== false)
    .map((row) => ({
      id: value(row, "id"),
      name: value(row, "full_name"),
      podId: value(row, "pod_id"),
    }));
  const processLabels = brandProcessesResult.rows.map((row) => {
    const processId = value(row, "process_id");
    const brandId = value(row, "brand_id");
    const brand = brands.find((item) => item.id === brandId);
    const process = processes.find((item) => item.id === processId);
    return {
      id: value(row, "id"),
      label: `${brand?.name ?? "Brand"} · ${process?.name ?? processId}`,
    };
  });

  return (
    <DutyBoard
      input={input}
      initialPlan={initialPlan}
      month={month}
      podId={podId}
      pods={podRows}
      employees={employeeLabels}
      processes={processLabels}
      rosterStatus={rosterStatus}
    />
  );
}
