import { generate } from "@/engine/generate";
import type {
  Assignment,
  Brand,
  BrandProcess,
  CalendarType,
  Employee,
  Holiday,
  Leave,
  Process,
  RosterInput,
  RosterPlan,
} from "@/engine/types";

type Row = Record<string, unknown>;

export type DutyData = {
  input: RosterInput;
  plan: RosterPlan;
  pods: { id: string; name: string }[];
  employeeLabels: { id: string; name: string; podId: string }[];
  processLabels: { id: string; name: string }[];
};

export type DataResult =
  | { ok: true; data: DutyData }
  | { ok: false; error: string };

function value(row: Row, key: string): string {
  return String(row[key] ?? "");
}

async function rows(
  baseUrl: string,
  serviceKey: string,
  table: string,
  query = "",
): Promise<{ rows: Row[]; error?: string }> {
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
      const body = await response.text();
      return { rows: [], error: `${table}: ${response.status} ${body}` };
    }
    return { rows: (await response.json()) as Row[] };
  } catch (error) {
    return {
      rows: [],
      error: `${table}: ${error instanceof Error ? error.message : "Request failed"}`,
    };
  }
}

export async function readDutyData(month: string): Promise<DataResult> {
  const baseUrl = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!baseUrl || !serviceKey) {
    return {
      ok: false,
      error: "Supabase is not configured. Set the server-only service role environment variables.",
    };
  }

  const [
    pods,
    employees,
    brands,
    processes,
    brandProcesses,
    assignments,
    holidays,
    leaves,
  ] = await Promise.all([
    rows(baseUrl, serviceKey, "pods", "select=id,name&order=name"),
    rows(baseUrl, serviceKey, "employees", "select=id,pod_id,full_name,role,preferred_off,max_consecutive_days,active"),
    rows(baseUrl, serviceKey, "brands", "select=id,pod_id,name,active"),
    rows(baseUrl, serviceKey, "processes", "select=id,name"),
    rows(baseUrl, serviceKey, "brand_processes", "select=id,brand_id,process_id,calendar_type,min_staff,weekday_overrides"),
    rows(baseUrl, serviceKey, "assignments", "select=id,brand_process_id,employee_id,assignment_type,load"),
    rows(baseUrl, serviceKey, "holidays", "select=holiday_date,name"),
    rows(baseUrl, serviceKey, "leaves", "select=employee_id,start_date,end_date,leave_type,status"),
  ]);

  const failed = [
    pods,
    employees,
    brands,
    processes,
    brandProcesses,
    assignments,
    holidays,
    leaves,
  ].find((result) => result.error);
  if (failed?.error) return { ok: false, error: failed.error };

  const employeeLabels: DutyData["employeeLabels"] = employees.rows
    .filter((row) => row.active !== false)
    .map((row) => ({
      id: value(row, "id"),
      name: value(row, "full_name"),
      podId: value(row, "pod_id"),
    }));
  const employeeInput: Employee[] = employeeLabels.map((employee) => {
    const row = employees.rows.find((item) => value(item, "id") === employee.id)!;
    return {
      id: employee.id,
      podId: employee.podId,
      role: value(row, "role") as Employee["role"],
      preferredOff: Number(row.preferred_off) as Employee["preferredOff"],
      maxConsecutiveDays: Number(row.max_consecutive_days),
      active: true,
    };
  });
  const brandInput: Brand[] = brands.rows
    .filter((row) => row.active !== false)
    .map((row) => ({
      id: value(row, "id"),
      podId: value(row, "pod_id"),
      name: value(row, "name"),
      active: true,
    }));
  const processInput: Process[] = processes.rows.map((row) => ({
    id: value(row, "id"),
    name: value(row, "name"),
  }));
  const brandProcessInput: BrandProcess[] = brandProcesses.rows.map((row) => ({
    id: value(row, "id"),
    brandId: value(row, "brand_id"),
    processId: value(row, "process_id"),
    calendarType: value(row, "calendar_type") as CalendarType,
    minStaff: Number(row.min_staff),
    weekdayOverrides:
      typeof row.weekday_overrides === "object" && row.weekday_overrides
        ? Object.fromEntries(
            Object.entries(row.weekday_overrides as Record<string, unknown>).map(
              ([day, count]) => [day, Number(count)],
            ),
          ) as BrandProcess["weekdayOverrides"]
        : {},
  }));
  const assignmentInput: Assignment[] = assignments.rows.map((row) => ({
    id: value(row, "id"),
    brandProcessId: value(row, "brand_process_id"),
    employeeId: value(row, "employee_id"),
    type: value(row, "assignment_type") as Assignment["type"],
    load: Number(row.load),
  }));
  const holidayInput: Holiday[] = holidays.rows.map((row) => ({
    date: value(row, "holiday_date"),
    name: value(row, "name"),
  }));
  const leaveInput: Leave[] = leaves.rows
    .filter((row) => value(row, "status") === "approved")
    .map((row) => ({
      employeeId: value(row, "employee_id"),
      startDate: value(row, "start_date"),
      endDate: value(row, "end_date"),
      type: value(row, "leave_type") as Leave["type"],
      status: "approved",
    }));

  const input: RosterInput = {
    employees: employeeInput,
    brands: brandInput,
    processes: processInput,
    brandProcesses: brandProcessInput,
    assignments: assignmentInput,
    holidays: holidayInput,
    leaves: leaveInput,
  };
  const plan = generate(input, `${month}-01`);

  return {
    ok: true,
    data: {
      input,
      plan,
      pods: pods.rows.map((row) => ({
        id: value(row, "id"),
        name: value(row, "name"),
      })),
      employeeLabels,
      processLabels: processInput,
    },
  };
}
