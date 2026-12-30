import { describe, expect, it } from "vitest";
import { chartSeries } from "./charts";
import type { Manager } from "./types";

const mgr = (entry: number, nets: Record<number, number>): Manager => ({
  entry,
  name: `M${entry}`,
  team: "",
  scores: Object.fromEntries(Object.entries(nets).map(([gw, net]) => [gw, { gw: +gw, net, gross: net, hits: 0 }])),
});

describe("chartSeries", () => {
  const a = mgr(1, { 1: 60, 2: 50 });
  const b = mgr(2, { 1: 40, 2: 70 });
  const late = mgr(3, { 2: 30 });
  const [sa, sb, sl] = chartSeries([a, b, late], [1, 2]);

  it("builds totals, gaps and positions", () => {
    expect(sa.total).toEqual([60, 110]);
    expect(sb.gap).toEqual([-20, 0]);
    expect(sa.position).toEqual([1, 1]);
    expect(sl.weekly).toEqual([null, 30]);
  });

  it("averages only managers who played each week, so a late joiner doesn't drag the baseline", () => {
    // GW1 average 50 (two players), GW2 average 50 (three): cumulative 50 then 100
    expect(sa.vsAvg).toEqual([10, 10]);
    expect(sb.vsAvg).toEqual([-10, 10]);
    expect(sl.vsAvg).toEqual([-50, -70]);
  });
});
