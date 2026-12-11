const BASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? "";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
  Prefer: "resolution=merge-duplicates,return=minimal",
};

async function upsert(table, body) {
  const res = await fetch(`${BASE_URL}/rest/v1/${table}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error(`FAIL ${table}: ${text}`);
    process.exit(1);
  }
  console.log(`OK   ${table} (${Array.isArray(body) ? body.length : 1})`);
}

await upsert("pods", [
  { id: "pod-north", name: "North pod" },
  { id: "pod-south", name: "South pod" },
  { id: "pod-east",  name: "East pod"  },
  { id: "pod-west",  name: "West pod"  },
]);

await upsert("processes", [
  { id: "cs",        name: "CS"        },
  { id: "acc",       name: "ACC"       },
  { id: "retention", name: "Retention" },
  { id: "ndr",       name: "NDR"       },
]);

await upsert("employees", [
  { id: "lead-north",    pod_id: "pod-north", full_name: "Morgan Lee",     role: "lead",    preferred_off: 6, max_consecutive_days: 6 },
  { id: "floater-north", pod_id: "pod-north", full_name: "Riley Chen",     role: "floater", preferred_off: 5, max_consecutive_days: 6 },
  { id: "agent-01",      pod_id: "pod-north", full_name: "Avery Brooks",   role: "agent",   preferred_off: 1, max_consecutive_days: 6 },
  { id: "agent-02",      pod_id: "pod-north", full_name: "Jordan Kim",     role: "agent",   preferred_off: 2, max_consecutive_days: 6 },
  { id: "agent-03",      pod_id: "pod-north", full_name: "Taylor Singh",   role: "agent",   preferred_off: 3, max_consecutive_days: 6 },
  { id: "agent-04",      pod_id: "pod-north", full_name: "Casey Patel",    role: "agent",   preferred_off: 4, max_consecutive_days: 6 },
  { id: "agent-05",      pod_id: "pod-north", full_name: "Jamie Nguyen",   role: "agent",   preferred_off: 5, max_consecutive_days: 6 },
  { id: "agent-06",      pod_id: "pod-north", full_name: "Robin Diaz",     role: "agent",   preferred_off: 6, max_consecutive_days: 6 },
  { id: "lead-south",    pod_id: "pod-south", full_name: "Drew Carter",    role: "lead",    preferred_off: 6, max_consecutive_days: 6 },
  { id: "floater-south", pod_id: "pod-south", full_name: "Quinn Rivera",   role: "floater", preferred_off: 5, max_consecutive_days: 6 },
  { id: "agent-07",      pod_id: "pod-south", full_name: "Skyler Adams",   role: "agent",   preferred_off: 1, max_consecutive_days: 6 },
  { id: "agent-08",      pod_id: "pod-south", full_name: "Emerson Bell",   role: "agent",   preferred_off: 2, max_consecutive_days: 6 },
  { id: "agent-09",      pod_id: "pod-south", full_name: "Harper Evans",   role: "agent",   preferred_off: 3, max_consecutive_days: 6 },
  { id: "agent-10",      pod_id: "pod-south", full_name: "Reese Foster",   role: "agent",   preferred_off: 4, max_consecutive_days: 6 },
  { id: "agent-11",      pod_id: "pod-south", full_name: "Kendall Gray",   role: "agent",   preferred_off: 5, max_consecutive_days: 6 },
  { id: "agent-12",      pod_id: "pod-south", full_name: "Parker Hall",    role: "agent",   preferred_off: 6, max_consecutive_days: 6 },
  { id: "agent-13",      pod_id: "pod-south", full_name: "Shiloh James",   role: "agent",   preferred_off: 7, max_consecutive_days: 6 },
  { id: "lead-east",     pod_id: "pod-east",  full_name: "Cameron Lane",   role: "lead",    preferred_off: 6, max_consecutive_days: 6 },
  { id: "floater-east",  pod_id: "pod-east",  full_name: "Alex Monroe",    role: "floater", preferred_off: 5, max_consecutive_days: 6 },
  { id: "agent-14",      pod_id: "pod-east",  full_name: "Finley Morgan",  role: "agent",   preferred_off: 1, max_consecutive_days: 6 },
  { id: "agent-15",      pod_id: "pod-east",  full_name: "Dakota Parker",  role: "agent",   preferred_off: 2, max_consecutive_days: 6 },
  { id: "agent-16",      pod_id: "pod-east",  full_name: "Sage Reed",      role: "agent",   preferred_off: 3, max_consecutive_days: 6 },
  { id: "agent-17",      pod_id: "pod-east",  full_name: "Rowan Scott",    role: "agent",   preferred_off: 4, max_consecutive_days: 6 },
  { id: "agent-18",      pod_id: "pod-east",  full_name: "Elliot Turner",  role: "agent",   preferred_off: 5, max_consecutive_days: 6 },
  { id: "agent-19",      pod_id: "pod-east",  full_name: "Micah Wells",    role: "agent",   preferred_off: 6, max_consecutive_days: 6 },
  { id: "lead-west",     pod_id: "pod-west",  full_name: "Devon Young",    role: "lead",    preferred_off: 6, max_consecutive_days: 6 },
  { id: "floater-west",  pod_id: "pod-west",  full_name: "Kai Bennett",    role: "floater", preferred_off: 5, max_consecutive_days: 6 },
  { id: "agent-20",      pod_id: "pod-west",  full_name: "Arden Cooper",   role: "agent",   preferred_off: 1, max_consecutive_days: 6 },
  { id: "agent-21",      pod_id: "pod-west",  full_name: "Blake Ellis",    role: "agent",   preferred_off: 2, max_consecutive_days: 6 },
  { id: "agent-22",      pod_id: "pod-west",  full_name: "Charlie Flores", role: "agent",   preferred_off: 3, max_consecutive_days: 6 },
  { id: "agent-23",      pod_id: "pod-west",  full_name: "Frankie Green",  role: "agent",   preferred_off: 4, max_consecutive_days: 6 },
  { id: "agent-24",      pod_id: "pod-west",  full_name: "Lennon Hayes",   role: "agent",   preferred_off: 5, max_consecutive_days: 6 },
  { id: "agent-25",      pod_id: "pod-west",  full_name: "Marley Irving",  role: "agent",   preferred_off: 6, max_consecutive_days: 6 },
  { id: "agent-26",      pod_id: "pod-west",  full_name: "Noel Jones",     role: "agent",   preferred_off: 7, max_consecutive_days: 6 },
]);

await upsert("brands", [
  { id: "brand-01", pod_id: "pod-north", name: "Juniper & Coast",   active: true },
  { id: "brand-02", pod_id: "pod-north", name: "Little Orbit",      active: true },
  { id: "brand-03", pod_id: "pod-north", name: "Fieldwork Supply",  active: true },
  { id: "brand-04", pod_id: "pod-north", name: "Sunday House",      active: true },
  { id: "brand-05", pod_id: "pod-south", name: "Morrow Goods",      active: true },
  { id: "brand-06", pod_id: "pod-south", name: "Goodside Pantry",   active: true },
  { id: "brand-07", pod_id: "pod-south", name: "Copper Finch",      active: true },
  { id: "brand-08", pod_id: "pod-south", name: "Northstar Kids",    active: true },
  { id: "brand-09", pod_id: "pod-east",  name: "Kindred Form",      active: true },
  { id: "brand-10", pod_id: "pod-east",  name: "Pine & Parcel",     active: true },
  { id: "brand-11", pod_id: "pod-east",  name: "Studio Current",    active: true },
  { id: "brand-12", pod_id: "pod-east",  name: "Mosslight",         active: true },
  { id: "brand-13", pod_id: "pod-west",  name: "Brightwell Pet",    active: true },
  { id: "brand-14", pod_id: "pod-west",  name: "Open Range Coffee", active: true },
  { id: "brand-15", pod_id: "pod-west",  name: "Softline Home",     active: true },
  { id: "brand-16", pod_id: "pod-west",  name: "Daybreak Active",   active: true },
  { id: "brand-17", pod_id: "pod-north", name: "Common Thread",     active: true },
  { id: "brand-18", pod_id: "pod-south", name: "Loom & Lark",       active: true },
  { id: "brand-19", pod_id: "pod-east",  name: "Rookery Baby",      active: true },
  { id: "brand-20", pod_id: "pod-west",  name: "Evergreen Ritual",  active: true },
]);

await upsert("brand_processes", [
  { id: "bp-brand-01-cs",  brand_id: "brand-01", process_id: "cs",  calendar_type: "ALL_365",             min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-02-cs",  brand_id: "brand-02", process_id: "cs",  calendar_type: "ALL_365",             min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-03-cs",  brand_id: "brand-03", process_id: "cs",  calendar_type: "ALL_365",             min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-04-cs",  brand_id: "brand-04", process_id: "cs",  calendar_type: "ALL_365",             min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-05-cs",  brand_id: "brand-05", process_id: "cs",  calendar_type: "ALL_365",             min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-06-cs",  brand_id: "brand-06", process_id: "cs",  calendar_type: "HOLIDAYS_OFF",        min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-07-cs",  brand_id: "brand-07", process_id: "cs",  calendar_type: "HOLIDAYS_OFF",        min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-08-cs",  brand_id: "brand-08", process_id: "cs",  calendar_type: "HOLIDAYS_OFF",        min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-09-cs",  brand_id: "brand-09", process_id: "cs",  calendar_type: "HOLIDAYS_OFF",        min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-10-cs",  brand_id: "brand-10", process_id: "cs",  calendar_type: "HOLIDAYS_OFF",        min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-11-cs",  brand_id: "brand-11", process_id: "cs",  calendar_type: "SUNDAY_HOLIDAYS_OFF", min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-12-cs",  brand_id: "brand-12", process_id: "cs",  calendar_type: "SUNDAY_HOLIDAYS_OFF", min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-13-cs",  brand_id: "brand-13", process_id: "cs",  calendar_type: "SUNDAY_HOLIDAYS_OFF", min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-14-cs",  brand_id: "brand-14", process_id: "cs",  calendar_type: "SUNDAY_HOLIDAYS_OFF", min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-15-cs",  brand_id: "brand-15", process_id: "cs",  calendar_type: "SUNDAY_HOLIDAYS_OFF", min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-16-cs",  brand_id: "brand-16", process_id: "cs",  calendar_type: "SUNDAY_HOLIDAYS_OFF", min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-17-cs",  brand_id: "brand-17", process_id: "cs",  calendar_type: "ALL_365",             min_staff: 1, weekday_overrides: { "1": 2 } },
  { id: "bp-brand-18-cs",  brand_id: "brand-18", process_id: "cs",  calendar_type: "HOLIDAYS_OFF",        min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-19-cs",  brand_id: "brand-19", process_id: "cs",  calendar_type: "SUNDAY_HOLIDAYS_OFF", min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-20-cs",  brand_id: "brand-20", process_id: "cs",  calendar_type: "ALL_365",             min_staff: 1, weekday_overrides: {} },
  { id: "bp-brand-01-ndr", brand_id: "brand-01", process_id: "ndr", calendar_type: "SUNDAY_HOLIDAYS_OFF", min_staff: 1, weekday_overrides: {} },
]);

await upsert("assignments", [
  { id: "as-brand-01-agent-01",     brand_process_id: "bp-brand-01-cs",  employee_id: "agent-01",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-02-agent-02",     brand_process_id: "bp-brand-02-cs",  employee_id: "agent-02",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-03-agent-03",     brand_process_id: "bp-brand-03-cs",  employee_id: "agent-03",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-04-agent-04",     brand_process_id: "bp-brand-04-cs",  employee_id: "agent-04",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-05-agent-07",     brand_process_id: "bp-brand-05-cs",  employee_id: "agent-07",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-06-agent-08",     brand_process_id: "bp-brand-06-cs",  employee_id: "agent-08",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-07-agent-09",     brand_process_id: "bp-brand-07-cs",  employee_id: "agent-09",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-08-agent-10",     brand_process_id: "bp-brand-08-cs",  employee_id: "agent-10",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-09-agent-14",     brand_process_id: "bp-brand-09-cs",  employee_id: "agent-14",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-10-agent-15",     brand_process_id: "bp-brand-10-cs",  employee_id: "agent-15",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-11-agent-16",     brand_process_id: "bp-brand-11-cs",  employee_id: "agent-16",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-12-agent-17",     brand_process_id: "bp-brand-12-cs",  employee_id: "agent-17",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-13-agent-20",     brand_process_id: "bp-brand-13-cs",  employee_id: "agent-20",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-14-agent-21",     brand_process_id: "bp-brand-14-cs",  employee_id: "agent-21",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-15-agent-22",     brand_process_id: "bp-brand-15-cs",  employee_id: "agent-22",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-16-agent-23",     brand_process_id: "bp-brand-16-cs",  employee_id: "agent-23",      assignment_type: "primary", load: 1.00 },
  { id: "as-brand-17-agent-05",     brand_process_id: "bp-brand-17-cs",  employee_id: "agent-05",      assignment_type: "primary", load: 0.50 },
  { id: "as-brand-17-agent-06",     brand_process_id: "bp-brand-17-cs",  employee_id: "agent-06",      assignment_type: "primary", load: 0.50 },
  { id: "as-brand-18-agent-11",     brand_process_id: "bp-brand-18-cs",  employee_id: "agent-11",      assignment_type: "primary", load: 0.34 },
  { id: "as-brand-18-agent-12",     brand_process_id: "bp-brand-18-cs",  employee_id: "agent-12",      assignment_type: "primary", load: 0.33 },
  { id: "as-brand-18-agent-13",     brand_process_id: "bp-brand-18-cs",  employee_id: "agent-13",      assignment_type: "primary", load: 0.33 },
  { id: "as-brand-19-agent-18",     brand_process_id: "bp-brand-19-cs",  employee_id: "agent-18",      assignment_type: "primary", load: 0.50 },
  { id: "as-brand-19-agent-19",     brand_process_id: "bp-brand-19-cs",  employee_id: "agent-19",      assignment_type: "primary", load: 0.50 },
  { id: "as-brand-20-agent-24",     brand_process_id: "bp-brand-20-cs",  employee_id: "agent-24",      assignment_type: "primary", load: 0.34 },
  { id: "as-brand-20-agent-25",     brand_process_id: "bp-brand-20-cs",  employee_id: "agent-25",      assignment_type: "primary", load: 0.33 },
  { id: "as-brand-20-agent-26",     brand_process_id: "bp-brand-20-cs",  employee_id: "agent-26",      assignment_type: "primary", load: 0.33 },
  { id: "as-brand-01-agent-01-ndr", brand_process_id: "bp-brand-01-ndr", employee_id: "agent-01",      assignment_type: "primary", load: 1.00 },
  // floater backups
  { id: "as-bp-brand-01-cs-bk-fn",  brand_process_id: "bp-brand-01-cs",  employee_id: "floater-north", assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-02-cs-bk-fn",  brand_process_id: "bp-brand-02-cs",  employee_id: "floater-north", assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-03-cs-bk-fn",  brand_process_id: "bp-brand-03-cs",  employee_id: "floater-north", assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-04-cs-bk-fn",  brand_process_id: "bp-brand-04-cs",  employee_id: "floater-north", assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-17-cs-bk-fn",  brand_process_id: "bp-brand-17-cs",  employee_id: "floater-north", assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-05-cs-bk-fs",  brand_process_id: "bp-brand-05-cs",  employee_id: "floater-south", assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-06-cs-bk-fs",  brand_process_id: "bp-brand-06-cs",  employee_id: "floater-south", assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-07-cs-bk-fs",  brand_process_id: "bp-brand-07-cs",  employee_id: "floater-south", assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-08-cs-bk-fs",  brand_process_id: "bp-brand-08-cs",  employee_id: "floater-south", assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-18-cs-bk-fs",  brand_process_id: "bp-brand-18-cs",  employee_id: "floater-south", assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-09-cs-bk-fe",  brand_process_id: "bp-brand-09-cs",  employee_id: "floater-east",  assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-10-cs-bk-fe",  brand_process_id: "bp-brand-10-cs",  employee_id: "floater-east",  assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-11-cs-bk-fe",  brand_process_id: "bp-brand-11-cs",  employee_id: "floater-east",  assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-12-cs-bk-fe",  brand_process_id: "bp-brand-12-cs",  employee_id: "floater-east",  assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-19-cs-bk-fe",  brand_process_id: "bp-brand-19-cs",  employee_id: "floater-east",  assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-13-cs-bk-fw",  brand_process_id: "bp-brand-13-cs",  employee_id: "floater-west",  assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-14-cs-bk-fw",  brand_process_id: "bp-brand-14-cs",  employee_id: "floater-west",  assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-15-cs-bk-fw",  brand_process_id: "bp-brand-15-cs",  employee_id: "floater-west",  assignment_type: "backup",  load: 0.20 },
  { id: "as-bp-brand-20-cs-bk-fw",  brand_process_id: "bp-brand-20-cs",  employee_id: "floater-west",  assignment_type: "backup",  load: 0.20 },
  { id: "as-brand-01-ndr-bk-fn",    brand_process_id: "bp-brand-01-ndr", employee_id: "floater-north", assignment_type: "backup",  load: 0.20 },
]);

await upsert("holidays", [
  { id: "holiday-2027-01-26", holiday_date: "2027-01-26", name: "Republic Day" },
]);

console.log("\nDone. Restart Docker: docker restart duty-board");
