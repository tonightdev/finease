/** The widgets on Home, in the order they have until someone changes it. */
export const HOME_WIDGETS = [
  { id: "move", label: "Best move" },
  { id: "invest", label: "Safe to invest" },
  { id: "extra", label: "Pay a little more" },
  { id: "future", label: "At this pace" },
  { id: "wins", label: "Your wins" },
  { id: "progress", label: "Keep going" },
  { id: "split", label: "Wealth split" },
  { id: "month", label: "Monthly overview" },
  { id: "health", label: "Financial health" },
  { id: "upcoming", label: "Coming up" },
] as const;

export type HomeWidget = (typeof HOME_WIDGETS)[number]["id"];

export interface HomeLayout {
  order: HomeWidget[];
  hidden: HomeWidget[];
}

/**
 * What was saved, made safe: widgets that no longer exist are dropped, and new
 * ones appear at the end instead of staying unseen.
 */
export function homeLayout(
  saved: { order?: string[]; hidden?: string[] } | undefined,
): HomeLayout {
  const all = HOME_WIDGETS.map((w) => w.id);
  const known = (ids: string[] | undefined) =>
    Array.isArray(ids)
      ? [...new Set(ids)].filter((id): id is HomeWidget =>
          (all as string[]).includes(id),
        )
      : [];
  const order = known(saved?.order);
  return {
    order: [...order, ...all.filter((id) => !order.includes(id))],
    hidden: known(saved?.hidden),
  };
}
