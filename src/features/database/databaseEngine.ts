import { differenceInCalendarDays, parseISO } from "date-fns";

export type PropertyType =
  | "text"
  | "number"
  | "select"
  | "multi_select"
  | "date"
  | "checkbox"
  | "url"
  | "tag"
  | "relation"
  | "rollup"
  | "formula"
  | "scale";

export type DatabaseViewType =
  | "table"
  | "board"
  | "list"
  | "form"
  | "calendar"
  | "gallery"
  | "timeline"
  | "chart";

export interface DatabaseViewConfig {
  hiddenProps?: string[];
  boardGroupProp?: string;
  gallerySize?: "sm" | "md" | "lg";
  galleryShowCover?: boolean;
  calendarDateProp?: string;
  timelineStartProp?: string;
  timelineEndProp?: string;
  timelineScale?: "week" | "month" | "quarter";
  chartType?: "bar" | "horizontal" | "donut";
  chartGroupProp?: string;
  chartMetric?: "count" | "sum_number" | "avg_number";
  chartValueProp?: string;
  formTitle?: string;
  formDescription?: string;
  formHiddenProps?: string[];
  formRequiredProps?: string[];
}

export function parseViewConfig(viewsJson: string | undefined): DatabaseViewConfig {
  if (!viewsJson) return {};
  try {
    const parsed = JSON.parse(viewsJson) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const obj = parsed as { config?: DatabaseViewConfig };
      if (obj.config && typeof obj.config === "object") return obj.config;
      return parsed as DatabaseViewConfig;
    }
  } catch {
    // ignore malformed json
  }
  return {};
}

export function serializeViewConfig(config: DatabaseViewConfig): string {
  return JSON.stringify({
    views: ["table", "board", "list", "form", "calendar", "gallery", "timeline", "chart"],
    config,
  });
}

export interface SelectOption {
  label: string;
  tone: "accent" | "success" | "warning" | "danger" | "neutral";
}

export interface PropertyDef {
  id: string;
  name: string;
  type: PropertyType;
  options?: SelectOption[];
  formula?: string;
}

export interface ParsedRow {
  id: string;
  databaseId: string;
  sortOrder: number;
  values: Record<string, unknown>;
}

export interface FilterRule {
  id: string;
  propertyId: string;
  operator: "contains" | "equals" | "not_equals" | "checked";
  value: string;
}

export interface SortRule {
  propertyId: string;
  direction: "asc" | "desc";
}

export function getToneStyle(tone?: string): { bg: string; color: string } {
  switch (tone) {
    case "accent":
      return { bg: "var(--notme-accent-soft)", color: "var(--notme-accent-text)" };
    case "success":
      return { bg: "var(--notme-success-bg)", color: "var(--notme-success-text)" };
    case "warning":
      return { bg: "var(--notme-warning-bg)", color: "var(--notme-warning-text)" };
    case "danger":
      return { bg: "var(--notme-danger-bg)", color: "var(--notme-danger-text)" };
    default:
      return { bg: "rgba(148, 163, 184, 0.16)", color: "var(--notme-text-secondary)" };
  }
}

export function getOptionTone(prop: PropertyDef | undefined, val: string): SelectOption["tone"] {
  const match = prop?.options?.find((o) => o.label === val);
  return match?.tone ?? "neutral";
}

function getPropValueByName(
  name: string,
  rowValues: Record<string, unknown>,
  properties: PropertyDef[]
): unknown {
  const byId = rowValues[name];
  if (byId !== undefined) return byId;
  const found = properties.find((p) => p.name.toLowerCase() === name.toLowerCase());
  return found ? rowValues[found.id] : undefined;
}

function tokenizeArithmetic(expr: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ("+-*/()".includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = "";
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        num += expr[i++];
      }
      tokens.push(num);
      continue;
    }
    i++;
  }
  return tokens;
}

function evalArithmetic(expr: string): number {
  const tokens = tokenizeArithmetic(expr);
  let pos = 0;

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < tokens.length && (tokens[pos] === "+" || tokens[pos] === "-")) {
      const op = tokens[pos++];
      const rhs = parseTerm();
      val = op === "+" ? val + rhs : val - rhs;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parseFactor();
    while (pos < tokens.length && (tokens[pos] === "*" || tokens[pos] === "/")) {
      const op = tokens[pos++];
      const rhs = parseFactor();
      val = op === "*" ? val * rhs : rhs === 0 ? 0 : val / rhs;
    }
    return val;
  }

  function parseFactor(): number {
    if (tokens[pos] === "(") {
      pos++;
      const inner = parseExpression();
      if (tokens[pos] === ")") pos++;
      return inner;
    }
    if (tokens[pos] === "-") {
      pos++;
      return -parseFactor();
    }
    const raw = tokens[pos++];
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return tokens.length === 0 ? 0 : parseExpression();
}

export function evaluateFormula(
  formula: string,
  rowValues: Record<string, unknown>,
  properties: PropertyDef[]
): string | number {
  const trimmed = formula.trim();
  if (!trimmed) return "";

  try {
    // Handle dateBetween("d1", "d2") or dateBetween(prop("Start"), prop("Due"))
    const dateBetweenMatch = trimmed.match(/^dateBetween\((.+),(.+)\)$/i);
    if (dateBetweenMatch) {
      const resolveDate = (arg: string) => {
        const propRef = arg.trim().match(/^prop\(["'](.+?)["']\)$/);
        const raw = propRef
          ? String(getPropValueByName(propRef[1], rowValues, properties) ?? "")
          : arg.trim().replace(/^["']|["']$/g, "");
        return parseISO(raw);
      };
      const d1 = resolveDate(dateBetweenMatch[1]);
      const d2 = resolveDate(dateBetweenMatch[2]);
      if (!Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime())) {
        return differenceInCalendarDays(d2, d1);
      }
      return 0;
    }

    // Substitute prop("...") references
    const substituted = trimmed.replace(/prop\(["'](.+?)["']\)/g, (_m, propName) => {
      const val = getPropValueByName(propName, rowValues, properties);
      const num = Number(val);
      return Number.isFinite(num) ? String(num) : "0";
    });

    const roundMatch = substituted.match(/^round\((.+)\)$/i);
    if (roundMatch) {
      return Math.round(evalArithmetic(roundMatch[1]));
    }

    const sumMatch = substituted.match(/^sum\((.+)\)$/i);
    if (sumMatch) {
      return sumMatch[1]
        .split(",")
        .map((part) => evalArithmetic(part))
        .reduce((a, b) => a + b, 0);
    }

    const ifMatch = substituted.match(/^if\((.+),(.+),(.+)\)$/i);
    if (ifMatch) {
      const cond = evalArithmetic(ifMatch[1]) > 0;
      return cond
        ? ifMatch[2].trim().replace(/^["']|["']$/g, "")
        : ifMatch[3].trim().replace(/^["']|["']$/g, "");
    }

    return evalArithmetic(substituted);
  } catch {
    return 0;
  }
}

export function applyFiltersAndSorts(
  rows: ParsedRow[],
  properties: PropertyDef[],
  filters: FilterRule[],
  sorts: SortRule[]
): ParsedRow[] {
  let result = rows.filter((row) => {
    for (const f of filters) {
      const prop = properties.find((p) => p.id === f.propertyId);
      const rawVal =
        prop?.type === "formula"
          ? evaluateFormula(prop.formula ?? "", row.values, properties)
          : row.values[f.propertyId];

      if (f.operator === "checked") {
        if (!Boolean(rawVal)) return false;
      } else if (f.operator === "equals") {
        if (f.value && String(rawVal ?? "").toLowerCase() !== f.value.toLowerCase()) {
          return false;
        }
      } else if (f.operator === "not_equals") {
        if (f.value && String(rawVal ?? "").toLowerCase() === f.value.toLowerCase()) {
          return false;
        }
      } else if (f.operator === "contains") {
        if (
          f.value &&
          !String(rawVal ?? "")
            .toLowerCase()
            .includes(f.value.toLowerCase())
        ) {
          return false;
        }
      }
    }
    return true;
  });

  if (sorts.length > 0) {
    result = [...result].sort((a, b) => {
      for (const s of sorts) {
        const av = String(a.values[s.propertyId] ?? "");
        const bv = String(b.values[s.propertyId] ?? "");
        const cmp = av.localeCompare(bv, undefined, { numeric: true });
        if (cmp !== 0) return s.direction === "asc" ? cmp : -cmp;
      }
      return a.sortOrder - b.sortOrder;
    });
  }

  return result;
}

export function getDefaultSprintSchema(): PropertyDef[] {
  return [
    { id: "done", name: "Selesai", type: "checkbox" },
    { id: "title", name: "Nama", type: "text" },
    {
      id: "status",
      name: "Status",
      type: "select",
      options: [
        { label: "Backlog", tone: "neutral" },
        { label: "Dalam proses", tone: "accent" },
        { label: "Review", tone: "warning" },
        { label: "Selesai", tone: "success" },
      ],
    },
    {
      id: "priority",
      name: "Prioritas",
      type: "select",
      options: [
        { label: "Tinggi", tone: "danger" },
        { label: "Sedang", tone: "warning" },
        { label: "Rendah", tone: "success" },
      ],
    },
    { id: "dueDate", name: "Tenggat", type: "date" },
    { id: "estimate", name: "Estimasi", type: "number" },
    { id: "pic", name: "PIC", type: "text" },
    { id: "score", name: "Skor", type: "formula", formula: 'prop("Estimasi") * 2' },
  ];
}

export function getDefaultSprintRows(): Record<string, unknown>[] {
  return [
    {
      done: false,
      title: "Block editor engine",
      status: "Dalam proses",
      priority: "Tinggi",
      dueDate: "2026-12-12",
      startDate: "2026-12-03",
      estimate: 8,
      pic: "Rina",
    },
    {
      done: false,
      title: "Slash command menu",
      status: "Dalam proses",
      priority: "Sedang",
      dueDate: "2026-12-15",
      startDate: "2026-12-08",
      estimate: 5,
      pic: "Dika",
    },
    {
      done: false,
      title: "Titlebar & tabs",
      status: "Review",
      priority: "Rendah",
      dueDate: "2026-12-18",
      startDate: "2026-12-10",
      estimate: 3,
      pic: "Rina",
    },
    {
      done: false,
      title: "Import Markdown",
      status: "Backlog",
      priority: "Sedang",
      dueDate: "2026-12-22",
      startDate: "2026-12-17",
      estimate: 5,
      pic: "Sari",
    },
    {
      done: true,
      title: "Design tokens",
      status: "Selesai",
      priority: "Rendah",
      dueDate: "2026-12-01",
      startDate: "2026-12-01",
      estimate: 3,
      pic: "Dika",
    },
    {
      done: false,
      title: "Mermaid diagram",
      status: "Backlog",
      priority: "Sedang",
      dueDate: "2026-12-28",
      startDate: "2026-12-21",
      estimate: 4,
      pic: "Sari",
    },
  ];
}
