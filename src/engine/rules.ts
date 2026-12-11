import type {
  BrandProcess,
  CoverageSource,
  Holiday,
  RosterDay,
  RosterInput,
  Weekday,
} from "./types";

export interface Candidate {
  employeeId: string;
  source: Exclude<CoverageSource, "gap">;
  sources: Set<Exclude<CoverageSource, "gap">>;
  load: number;
}

export function toDate(value: string): Date {
  return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
}

export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: string, amount: number): string {
  const next = toDate(date);
  next.setUTCDate(next.getUTCDate() + amount);
  return formatDate(next);
}

export function weekday(date: string): Weekday {
  const day = toDate(date).getUTCDay();
  return (day === 0 ? 7 : day) as Weekday;
}

export function monthDates(month: string): string[] {
  const first = toDate(month);
  if (Number.isNaN(first.getTime())) {
    throw new RangeError(`Invalid roster month: ${month}`);
  }
  first.setUTCDate(1);
  const year = first.getUTCFullYear();
  const monthIndex = first.getUTCMonth();
  const count = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return Array.from({ length: count }, (_, day) =>
    formatDate(new Date(Date.UTC(year, monthIndex, day + 1))),
  );
}

export function mondayOfWeek(date: string): string {
  return addDays(date, 1 - weekday(date));
}

export function isHoliday(holidays: Holiday[], date: string): Holiday | undefined {
  return holidays.find((holiday) => holiday.date === date);
}

export function operatesOnDate(
  brandProcess: BrandProcess,
  date: string,
  holidays: Holiday[],
): boolean {
  if (
    brandProcess.calendarType === "HOLIDAYS_OFF" &&
    isHoliday(holidays, date)
  ) {
    return false;
  }
  if (
    brandProcess.calendarType === "SUNDAY_HOLIDAYS_OFF" &&
    (weekday(date) === 7 || isHoliday(holidays, date))
  ) {
    return false;
  }
  return true;
}

export function requiredStaff(
  brandProcess: BrandProcess,
  date: string,
): number {
  return (
    brandProcess.weekdayOverrides?.[weekday(date)] ?? brandProcess.minStaff
  );
}

function assignmentLoad(
  input: RosterInput,
  brandProcess: BrandProcess,
  employeeId: string,
): number {
  const direct = input.assignments.find(
    (assignment) =>
      assignment.brandProcessId === brandProcess.id &&
      assignment.employeeId === employeeId,
  );
  if (direct) return direct.load;

  const sameBrandAssignment = input.assignments.find((assignment) => {
    if (assignment.employeeId !== employeeId || assignment.type !== "primary") {
      return false;
    }
    const assignedProcess = input.brandProcesses.find(
      (item) => item.id === assignment.brandProcessId,
    );
    return assignedProcess?.brandId === brandProcess.brandId;
  });
  return sameBrandAssignment?.load ?? 1;
}

export function candidatesFor(
  input: RosterInput,
  brandProcess: BrandProcess,
): Candidate[] {
  const brand = input.brands.find((item) => item.id === brandProcess.brandId);
  if (!brand) return [];

  const byEmployee = new Map<string, Candidate>();
  const add = (
    employeeId: string,
    source: Exclude<CoverageSource, "gap">,
  ): void => {
    const employee = input.employees.find((item) => item.id === employeeId);
    if (!employee || employee.active === false || employee.role === "lead") {
      return;
    }
    const existing = byEmployee.get(employeeId);
    if (existing) {
      existing.sources.add(source);
      if (sourceRank(source) < sourceRank(existing.source)) {
        existing.source = source;
      }
      return;
    }
    byEmployee.set(employeeId, {
      employeeId,
      source,
      sources: new Set([source]),
      load: assignmentLoad(input, brandProcess, employeeId),
    });
  };

  for (const assignment of input.assignments) {
    const employee = input.employees.find(
      (item) => item.id === assignment.employeeId,
    );
    if (!employee || employee.active === false || employee.role === "lead") {
      continue;
    }
    if (assignment.brandProcessId === brandProcess.id) {
      if (assignment.type === "primary") {
        add(employee.id, "primary");
      } else {
        add(
          employee.id,
          employee.role === "floater" ? "floater" : "teammate",
        );
      }
      continue;
    }

    const assignedProcess = input.brandProcesses.find(
      (item) => item.id === assignment.brandProcessId,
    );
    if (assignedProcess?.brandId === brand.id) {
      add(employee.id, "teammate");
    }
  }

  for (const employee of input.employees) {
    if (
      employee.active !== false &&
      employee.role === "lead" &&
      employee.podId === brand.podId
    ) {
      byEmployee.set(employee.id, {
        employeeId: employee.id,
        source: "lead",
        sources: new Set(["lead"]),
        load: 1,
      });
    }
  }

  return [...byEmployee.values()].sort(
    (a, b) =>
      sourceRank(a.source) - sourceRank(b.source) ||
      a.employeeId.localeCompare(b.employeeId),
  );
}

export function sourceRank(source: Exclude<CoverageSource, "gap">): number {
  switch (source) {
    case "primary":
      return 0;
    case "teammate":
      return 1;
    case "floater":
      return 2;
    case "lead":
      return 3;
  }
}

export function exceedsMaxConsecutiveDays(
  employeeId: string,
  maximum: number,
  previousDays: RosterDay[],
  days: RosterDay[],
): boolean {
  const schedule = [...previousDays, ...days]
    .filter((day) => day.employeeId === employeeId)
    .sort((a, b) => a.date.localeCompare(b.date));
  let consecutiveWork = 0;
  let previousDate: string | undefined;
  for (const day of schedule) {
    if (previousDate && day.date !== addDays(previousDate, 1)) {
      consecutiveWork = 0;
    }
    if (day.status === "work") {
      consecutiveWork += 1;
      if (consecutiveWork > maximum) return true;
    } else {
      consecutiveWork = 0;
    }
    previousDate = day.date;
  }
  return false;
}
