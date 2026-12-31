"use client";

import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@/store";
import { investmentMix } from "@/lib/allocation";
import { pointsIn, type Range } from "@/lib/range";
import type { useWealth } from "@/lib/useWealth";
import { hasLeftOutLoans } from "@/lib/wealth";
import { EmptyNote, Panel } from "@/components/wealth/Panel";
import { DriversPanel } from "@/components/reports/DriversPanel";
import { FirePanel } from "@/components/reports/FirePanel";
import { GrowthPanel } from "@/components/reports/GrowthPanel";
import { InflationPanel } from "@/components/reports/InflationPanel";
import { InvestmentsPanel } from "@/components/reports/InvestmentsPanel";
import { LoansPanel } from "@/components/reports/LoansPanel";
import { OwnedPanel } from "@/components/reports/OwnedPanel";
import { SpeedPanel } from "@/components/reports/SpeedPanel";

/**
 * How the wealth performs. Today's totals are on the dashboard and everything
 * over time is under History, so neither is repeated here.
 */
export function AnalyticsView({
  wealth,
}: {
  wealth: ReturnType<typeof useWealth>;
}) {
  const { accounts, live, steady, months, spending, plan, now } = wealth;
  const [range, setRange] = useState<Range>("1y");
  const assetClasses = useSelector((s: RootState) => s.assetClasses.items);
  const mix = useMemo(
    () => investmentMix(accounts, assetClasses),
    [accounts, assetClasses],
  );
  const start = useMemo(
    () => pointsIn(range, steady, live)[0] ?? live,
    [range, steady, live],
  );

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <FirePanel
        totals={live.totals}
        spending={spending}
        plan={plan}
        now={now}
      />
      <InflationPanel history={steady} live={live} />
      {steady.length > 0 ? (
        <DriversPanel
          start={start}
          live={live}
          range={range}
          onRange={setRange}
        />
      ) : (
        <Panel title="What changed">
          <EmptyNote>Shown after your first monthly update.</EmptyNote>
        </Panel>
      )}
      <SpeedPanel months={months} />
      <OwnedPanel live={live} mix={mix} />
      <LoansPanel
        accounts={accounts}
        leftOut={hasLeftOutLoans(wealth.allAccounts)}
        plan={plan}
        now={now}
      />
      <InvestmentsPanel accounts={accounts} />
      <GrowthPanel live={live} plan={plan} />
    </div>
  );
}
