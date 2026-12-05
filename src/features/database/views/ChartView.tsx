import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { NotmeButton, NotmeSelect } from "@/components/ui";
import type { DatabaseViewConfig, ParsedRow, PropertyDef } from "../databaseEngine";

interface ChartViewProps {
  properties: PropertyDef[];
  rows: ParsedRow[];
  config: DatabaseViewConfig;
  onUpdateConfig: (patch: Partial<DatabaseViewConfig>) => void;
}

const CHART_PALETTE = ["#4F46E5", "#0F766E", "#D97706", "#BE185D", "#0369A1", "#64748B"];

export function ChartView({ properties, rows, config, onUpdateConfig }: ChartViewProps) {
  const chartType = config.chartType ?? "bar";
  const groupCandidates = properties.filter(
    (p) => p.type === "select" || p.type === "tag" || p.type === "checkbox" || p.type === "text" || p.type === "scale"
  );
  const numericCandidates = properties.filter((p) => p.type === "number" || p.type === "scale");

  const groupPropId =
    config.chartGroupProp && properties.some((p) => p.id === config.chartGroupProp)
      ? config.chartGroupProp
      : groupCandidates.find((p) => p.id === "status")?.id ?? groupCandidates[0]?.id ?? "status";
  const metric = config.chartMetric ?? "count";
  const valuePropId =
    config.chartValueProp && properties.some((p) => p.id === config.chartValueProp)
      ? config.chartValueProp
      : numericCandidates[0]?.id ?? "estimate";

  const { kpis, series } = useMemo(() => {
    const total = rows.length;
    const groupProp = properties.find((p) => p.id === groupPropId);
    const checkboxProp = properties.find((p) => p.type === "checkbox");
    const pct = (part: number) => (total === 0 ? 0 : Math.round((part / total) * 100));

    let kpiCards: Array<{ label: string; value: string | number }>;
    if (groupProp?.type === "select" && groupProp.options && groupProp.options.length > 0) {
      const opts = groupProp.options.map((o) => o.label);
      const targetOpt =
        opts.find((l) => /^(selesai|done|closed|published)$/i.test(l)) ?? opts[opts.length - 1]!;
      const secondaryOpt =
        opts.find((l) => l !== targetOpt && /^(dalam proses|in progress|review)$/i.test(l)) ??
        opts.find((l) => l !== targetOpt) ??
        targetOpt;
      const targetCount = rows.filter((r) => r.values[groupProp.id] === targetOpt).length;
      const secondaryCount = rows.filter((r) => r.values[groupProp.id] === secondaryOpt).length;
      kpiCards = [
        { label: groupProp.id === "status" ? "Total tugas" : `Total (${groupProp.name})`, value: total },
        { label: targetOpt, value: targetCount },
        { label: secondaryOpt, value: secondaryCount },
        { label: `Rasio ${targetOpt}`, value: `${pct(targetCount)}%` },
      ];
    } else if (groupProp?.type === "checkbox" || (!groupProp && checkboxProp)) {
      const targetPropId = groupProp?.id ?? checkboxProp?.id ?? "done";
      const checkedCount = rows.filter((r) => Boolean(r.values[targetPropId])).length;
      kpiCards = [
        { label: `Total (${groupProp?.name ?? checkboxProp?.name ?? "Item"})`, value: total },
        { label: "Selesai", value: checkedCount },
        { label: "Belum", value: total - checkedCount },
        { label: "Penyelesaian", value: `${pct(checkedCount)}%` },
      ];
    } else if (groupProp?.type === "number" || groupProp?.type === "scale") {
      const nums = rows
        .map((r) => Number(r.values[groupProp.id]))
        .filter((n) => Number.isFinite(n));
      const sumNum = nums.reduce((a, b) => a + b, 0);
      const avgNum = nums.length ? Number((sumNum / nums.length).toFixed(1)) : 0;
      const maxNum = nums.length ? Math.max(...nums) : 0;
      kpiCards = [
        { label: `Total (${groupProp.name})`, value: total },
        { label: "Jumlah Nilai", value: Number(sumNum.toFixed(1)) },
        { label: "Rata-rata", value: avgNum },
        { label: "Maksimum", value: maxNum },
      ];
    } else {
      const filledCount = rows.filter((r) => {
        const val = r.values[groupPropId];
        return val !== undefined && val !== null && String(val).trim() !== "";
      }).length;
      const uniqueCount = new Set(rows.map((r) => String(r.values[groupPropId] ?? "")).filter(Boolean)).size;
      kpiCards = [
        { label: groupPropId === "status" ? "Total tugas" : `Total (${groupProp?.name ?? groupPropId})`, value: total },
        { label: "Terisi", value: filledCount },
        { label: "Nilai Unik", value: uniqueCount },
        { label: "Cakupan", value: `${pct(filledCount)}%` },
      ];
    }

    const bucketMap = new Map<string, { count: number; sum: number; numCount: number }>();
    if (groupProp?.options) {
      for (const opt of groupProp.options) {
        bucketMap.set(opt.label, { count: 0, sum: 0, numCount: 0 });
      }
    }

    for (const r of rows) {
      const rawKey = r.values[groupPropId];
      const label =
        groupProp?.type === "checkbox"
          ? rawKey
            ? "Ya"
            : "Belum"
          : String(rawKey ?? "Kosong") || "Kosong";
      const cur = bucketMap.get(label) ?? { count: 0, sum: 0, numCount: 0 };
      cur.count += 1;
      const numVal = Number(r.values[valuePropId]);
      if (Number.isFinite(numVal) && r.values[valuePropId] !== "" && r.values[valuePropId] !== undefined) {
        cur.sum += numVal;
        cur.numCount += 1;
      }
      bucketMap.set(label, cur);
    }

    const computedSeries = Array.from(bucketMap.entries()).map(([label, stat], idx) => {
      const val =
        metric === "count"
          ? stat.count
          : metric === "sum_number"
            ? Number(stat.sum.toFixed(2))
            : stat.numCount === 0
              ? 0
              : Number((stat.sum / stat.numCount).toFixed(2));
      return {
        label,
        value: val,
        count: stat.count,
        color: CHART_PALETTE[idx % CHART_PALETTE.length]!,
      };
    });

    return {
      kpis: kpiCards,
      series: computedSeries,
    };
  }, [rows, properties, groupPropId, metric, valuePropId]);

  const metricLabel =
    metric === "count"
      ? "Jumlah Item"
      : metric === "sum_number"
        ? `Total (${properties.find((p) => p.id === valuePropId)?.name ?? valuePropId})`
        : `Rata-rata (${properties.find((p) => p.id === valuePropId)?.name ?? valuePropId})`;

  const groupPropName = properties.find((p) => p.id === groupPropId)?.name ?? groupPropId;

  return (
    <div data-testid="db-view-chart" className="flex flex-col gap-4">
      {/* Chart Customization Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-subtle)] p-2.5 text-xs">
        <div className="flex items-center gap-1">
          {(["bar", "horizontal", "donut"] as const).map((t) => (
            <NotmeButton
              key={t}
              data-testid={`chart-type-${t}`}
              variant={chartType === t ? "subtle" : "secondary"}
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => onUpdateConfig({ chartType: t })}
            >
              {t === "bar" ? "Batang" : t === "horizontal" ? "Mendatar" : "Donat"}
            </NotmeButton>
          ))}
        </div>

        <span className="text-[var(--notme-text-muted)]">Grup:</span>
        <NotmeSelect
          triggerTestId="chart-group-select"
          value={groupPropId}
          onValueChange={(v) => onUpdateConfig({ chartGroupProp: v })}
          options={groupCandidates.map((p) => ({ value: p.id, label: p.name }))}
          className="w-36"
        />

        <span className="text-[var(--notme-text-muted)]">Metrik:</span>
        <NotmeSelect
          value={metric}
          onValueChange={(v) => onUpdateConfig({ chartMetric: v as DatabaseViewConfig["chartMetric"] })}
          options={[
            { value: "count", label: "Jumlah Item" },
            { value: "sum_number", label: "Total Angka" },
            { value: "avg_number", label: "Rata-rata" },
          ]}
          className="w-36"
        />

        {metric !== "count" && numericCandidates.length > 0 && (
          <NotmeSelect
            value={valuePropId}
            onValueChange={(v) => onUpdateConfig({ chartValueProp: v })}
            options={numericCandidates.map((p) => ({ value: p.id, label: p.name }))}
            className="w-36"
          />
        )}
      </div>

      {/* Dynamic KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {kpis.map((card) => (
          <div
            key={card.label}
            className="rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-4"
          >
            <div className="text-[13px] text-[var(--notme-text-muted)]">{card.label}</div>
            <div className="mt-1 text-[28px] font-semibold">{card.value}</div>
          </div>
        ))}
      </div>

      {/* Real Data Chart + Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-5 lg:col-span-2">
          <div className="mb-2 font-semibold text-[var(--notme-text-primary)]">
            {metricLabel} menurut {groupPropName}
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === "donut" ? (
                <PieChart>
                  <Tooltip />
                  <Pie
                    data={series}
                    dataKey="value"
                    nameKey="label"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={3}
                  >
                    {series.map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              ) : chartType === "horizontal" ? (
                <BarChart data={series} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--notme-border)" horizontal={false} />
                  <XAxis type="number" stroke="var(--notme-text-muted)" fontSize={12} allowDecimals={false} />
                  <YAxis type="category" dataKey="label" stroke="var(--notme-text-muted)" fontSize={12} width={110} />
                  <Tooltip />
                  <Bar dataKey="value" name={metricLabel} radius={[0, 6, 6, 0]}>
                    {series.map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <BarChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--notme-border)" vertical={false} />
                  <XAxis dataKey="label" stroke="var(--notme-text-muted)" fontSize={12} />
                  <YAxis stroke="var(--notme-text-muted)" fontSize={12} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="value" name={metricLabel} radius={[6, 6, 0, 0]}>
                    {series.map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-5">
          <div className="mb-4 font-semibold text-[var(--notme-text-primary)]">
            Distribusi {groupPropName}
          </div>
          <div className="flex flex-col gap-3.5">
            {series.map((b) => {
              const totalMetric = series.reduce((acc, s) => acc + s.value, 0);
              const pct = totalMetric === 0 ? 0 : Math.round((b.value / totalMetric) * 100);
              return (
                <div key={b.label}>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="truncate">{b.label}</span>
                    <span className="font-semibold">
                      {b.value} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--notme-border)]/60">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: b.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
