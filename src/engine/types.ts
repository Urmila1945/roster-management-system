export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type EmployeeRole = "agent" | "floater" | "lead";
export type CalendarType =
  | "ALL_365"
  | "HOLIDAYS_OFF"
  | "SUNDAY_HOLIDAYS_OFF";
export type AssignmentType = "primary" | "backup";
export type ScheduleStatus =
  | "work"
  | "weekly_off"
  | "leave"
  | "comp_off"
  | "holiday";
export type CoverageSource =
  | "primary"
  | "teammate"
  | "floater"
  | "lead"
  | "gap";

export interface Employee {
  id: string;
  podId: string;
  role: EmployeeRole;
  preferredOff: Weekday;
  maxConsecutiveDays: number;
  active?: boolean;
}

export interface Brand {
  id: string;
  podId: string;
  name: string;
  active?: boolean;
}

export interface Process {
  id: string;
  name: string;
}

export interface BrandProcess {
  id: string;
  brandId: string;
  processId: string;
  calendarType: CalendarType;
  minStaff: number;
  weekdayOverrides?: Partial<Record<Weekday, number>>;
}

export interface Assignment {
  id: string;
  brandProcessId: string;
  employeeId: string;
  type: AssignmentType;
  load: number;
}

export interface Holiday {
  date: string;
  name: string;
}

export interface Leave {
  employeeId: string;
  startDate: string;
  endDate: string;
  type: "leave" | "comp_off";
  status: "pending" | "approved" | "rejected";
}

export interface RosterInput {
  employees: Employee[];
  brands: Brand[];
  processes: Process[];
  brandProcesses: BrandProcess[];
  assignments: Assignment[];
  holidays: Holiday[];
  leaves: Leave[];
}

export interface RosterDay {
  employeeId: string;
  date: string;
  status: ScheduleStatus;
  locked?: boolean;
}

export interface CoverageEntry {
  date: string;
  brandProcessId: string;
  employeeId: string | null;
  source: CoverageSource;
  load?: number;
  locked?: boolean;
  gapReason?: string;
}

export interface CompOffCredit {
  employeeId: string;
  workDate: string;
  holidayName: string;
}

export interface RosterPlan {
  month: string;
  days: RosterDay[];
  coverage: CoverageEntry[];
  previousDays?: RosterDay[];
  compOffCredits: CompOffCredit[];
}

export interface FixSuggestion {
  date: string;
  brandProcessId: string;
  employeeId: string;
  source: Exclude<CoverageSource, "gap">;
  action: "assign" | "move_weekly_off";
  weeklyOffToDate?: string;
  load: number;
  sideEffects: string[];
}

export interface RosterDiff {
  days: Array<{ before: RosterDay; after: RosterDay }>;
  coverage: { added: CoverageEntry[]; removed: CoverageEntry[] };
  compOffCredits: { added: CompOffCredit[]; removed: CompOffCredit[] };
}

export interface RepairResult {
  plan: RosterPlan;
  diff: RosterDiff;
}

export type RosterIssueType =
  | "minimum_staff"
  | "closed_day_coverage"
  | "leave_conflict"
  | "daily_load"
  | "max_consecutive_days"
  | "weekly_off_missing"
  | "unauthorized_cover"
  | "duplicate_coverage"
  | "missing_schedule"
  | "preferred_off_missed"
  | "unfair_sunday_off"
  | "floater_used"
  | "lead_used"
  | "missing_comp_off_credit";

export interface RosterIssue {
  id: string;
  type: RosterIssueType;
  severity: "blocker" | "warning";
  date: string;
  employeeId: string | null;
  brandId: string | null;
  brandName: string | null;
  processId: string | null;
  processName: string | null;
  shortfall: number;
  reason: string;
}
