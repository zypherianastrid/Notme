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
  const lower = name.toLowerCase();
  const found = properties.find(
    (p) => p.name.toLowerCase() === lower || p.id.toLowerCase() === lower
  );
  if (found) return rowValues[found.id];
  const ciKey = Object.keys(rowValues).find((k) => k.toLowerCase() === lower);
  return ciKey ? rowValues[ciKey] : undefined;
}

type FormulaValue = number | string | boolean;

type FormulaToken =
  | { type: "number"; value: number }
  | { type: "string"; value: string }
  | { type: "bool"; value: boolean }
  | { type: "ident"; value: string }
  | { type: "op"; value: string };

function tokenizeFormula(expr: string): FormulaToken[] {
  const tokens: FormulaToken[] = [];
  let i = 0;
  const twoCharOps = ["==", "!=", ">=", "<=", "&&", "||"];
  const oneCharOps = new Set(["+", "-", "*", "/", "%", "(", ")", ",", "!", "<", ">"]);

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const pair = expr.slice(i, i + 2);
    if (twoCharOps.includes(pair)) {
      tokens.push({ type: "op", value: pair });
      i += 2;
      continue;
    }
    if (oneCharOps.has(ch)) {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let str = "";
      while (i < expr.length && expr[i] !== quote) {
        if (expr[i] === "\\" && i + 1 < expr.length) {
          i++;
        }
        str += expr[i++];
      }
      if (i < expr.length && expr[i] === quote) i++;
      tokens.push({ type: "string", value: str });
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && i + 1 < expr.length && /[0-9]/.test(expr[i + 1]))) {
      let num = "";
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        num += expr[i++];
      }
      const parsed = Number(num);
      tokens.push({ type: "number", value: Number.isFinite(parsed) ? parsed : 0 });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let ident = "";
      while (i < expr.length && /[A-Za-z0-9_]/.test(expr[i])) {
        ident += expr[i++];
      }
      if (ident === "true") tokens.push({ type: "bool", value: true });
      else if (ident === "false") tokens.push({ type: "bool", value: false });
      else tokens.push({ type: "ident", value: ident });
      continue;
    }
    i++;
  }
  return tokens;
}

function toNum(v: FormulaValue): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  const n = Number(v);
  return Number.isFinite(n) && v.trim() !== "" ? n : 0;
}

function toBool(v: FormulaValue): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0 && !Number.isNaN(v);
  const s = v.trim().toLowerCase();
  return s !== "" && s !== "false" && s !== "0";
}

function compareValues(lhs: FormulaValue, rhs: FormulaValue): number {
  if (typeof lhs === "number" && typeof rhs === "number") {
    return lhs === rhs ? 0 : lhs < rhs ? -1 : 1;
  }
  if (typeof lhs === "string" || typeof rhs === "string") {
    return String(lhs).localeCompare(String(rhs));
  }
  const ln = toNum(lhs);
  const rn = toNum(rhs);
  return ln === rn ? 0 : ln < rn ? -1 : 1;
}

function valuesEqual(lhs: FormulaValue, rhs: FormulaValue): boolean {
  if (typeof lhs === "boolean" || typeof rhs === "boolean") {
    return toBool(lhs) === toBool(rhs);
  }
  if (typeof lhs === "number" && typeof rhs === "number") {
    return lhs === rhs;
  }
  return String(lhs) === String(rhs);
}

/**
 * Evaluates Notion-style formulas safely without eval().
 * Supports prop(), dateBetween(), if(), round(), sum(), min(), max(), abs(), concat(), len(),
 * plus boolean, comparison (==, !=, <, <=, >, >=), logical (&&, ||, !), and arithmetic operators.
 */
export function evaluateFormula(
  formula: string,
  rowValues: Record<string, unknown>,
  properties: PropertyDef[]
): string | number {
  const trimmed = formula.trim();
  if (!trimmed) return "";

  try {
    const tokens = tokenizeFormula(trimmed);
    if (tokens.length === 0) return "";
    let pos = 0;

    const peek = () => tokens[pos];
    const matchOp = (op: string): boolean => {
      const tok = tokens[pos];
      if (tok && tok.type === "op" && tok.value === op) {
        pos++;
        return true;
      }
      return false;
    };

    const parseOr = (): FormulaValue => {
      let val = parseAnd();
      while (matchOp("||")) {
        const rhs = parseAnd();
        val = toBool(val) || toBool(rhs);
      }
      return val;
    };

    const parseAnd = (): FormulaValue => {
      let val = parseEquality();
      while (matchOp("&&")) {
        const rhs = parseEquality();
        val = toBool(val) && toBool(rhs);
      }
      return val;
    };

    const parseEquality = (): FormulaValue => {
      let val = parseComparison();
      while (true) {
        if (matchOp("==")) {
          val = valuesEqual(val, parseComparison());
        } else if (matchOp("!=")) {
          val = !valuesEqual(val, parseComparison());
        } else {
          break;
        }
      }
      return val;
    };

    const parseComparison = (): FormulaValue => {
      let val = parseAdditive();
      while (true) {
        if (matchOp(">=")) val = compareValues(val, parseAdditive()) >= 0;
        else if (matchOp("<=")) val = compareValues(val, parseAdditive()) <= 0;
        else if (matchOp(">")) val = compareValues(val, parseAdditive()) > 0;
        else if (matchOp("<")) val = compareValues(val, parseAdditive()) < 0;
        else break;
      }
      return val;
    };

    const parseAdditive = (): FormulaValue => {
      let val = parseMultiplicative();
      while (true) {
        if (matchOp("+")) {
          const rhs = parseMultiplicative();
          val = typeof val === "string" || typeof rhs === "string"
            ? `${val}${rhs}`
            : toNum(val) + toNum(rhs);
        } else if (matchOp("-")) {
          val = toNum(val) - toNum(parseMultiplicative());
        } else {
          break;
        }
      }
      return val;
    };

    const parseMultiplicative = (): FormulaValue => {
      let val = parseUnary();
      while (true) {
        if (matchOp("*")) {
          val = toNum(val) * toNum(parseUnary());
        } else if (matchOp("/")) {
          const rhs = toNum(parseUnary());
          val = rhs === 0 ? 0 : toNum(val) / rhs;
        } else if (matchOp("%")) {
          const rhs = toNum(parseUnary());
          val = rhs === 0 ? 0 : toNum(val) % rhs;
        } else {
          break;
        }
      }
      return val;
    };

    const parseUnary = (): FormulaValue => {
      if (matchOp("!")) return !toBool(parseUnary());
      if (matchOp("-")) return -toNum(parseUnary());
      if (matchOp("+")) return toNum(parseUnary());
      return parsePrimary();
    };

    const invokeBuiltin = (name: string, args: FormulaValue[]): FormulaValue => {
      const fn = name.toLowerCase();
      if (fn === "prop") {
        const propName = String(args[0] ?? "");
        const raw = getPropValueByName(propName, rowValues, properties);
        if (typeof raw === "boolean") return raw;
        if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
        if (raw === null || raw === undefined) return "";
        return String(raw);
      }
      if (fn === "datebetween") {
        const d1 = parseISO(String(args[0] ?? ""));
        const d2 = parseISO(String(args[1] ?? ""));
        return !Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime())
          ? differenceInCalendarDays(d2, d1)
          : 0;
      }
      if (fn === "if") {
        return toBool(args[0] ?? false) ? (args[1] ?? "") : (args[2] ?? "");
      }
      if (fn === "round") {
        return Math.round(toNum(args[0] ?? 0));
      }
      if (fn === "abs") {
        return Math.abs(toNum(args[0] ?? 0));
      }
      if (fn === "sum") {
        return args.reduce<number>((acc, v) => acc + toNum(v), 0);
      }
      if (fn === "min") {
        return args.length ? Math.min(...args.map(toNum)) : 0;
      }
      if (fn === "max") {
        return args.length ? Math.max(...args.map(toNum)) : 0;
      }
      if (fn === "concat") {
        return args.map((v) => String(v ?? "")).join("");
      }
      if (fn === "len") {
        return String(args[0] ?? "").length;
      }
      return 0;
    };

    const parsePrimary = (): FormulaValue => {
      if (matchOp("(")) {
        const inner = parseOr();
        matchOp(")");
        return inner;
      }
      const tok = peek();
      if (!tok) return 0;
      pos++;
      if (tok.type === "number" || tok.type === "string" || tok.type === "bool") {
        return tok.value;
      }
      if (tok.type === "ident") {
        if (matchOp("(")) {
          const args: FormulaValue[] = [];
          if (!matchOp(")")) {
            do {
              args.push(parseOr());
            } while (matchOp(","));
            matchOp(")");
          }
          return invokeBuiltin(tok.value, args);
        }
        return tok.value;
      }
      return 0;
    };

    const res = parseOr();
    if (typeof res === "boolean") return res ? 1 : 0;
    return res;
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
