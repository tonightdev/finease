/** The net worth and recap cards, and their pictures, from dark to light. */
export const CARD_COLORS = ["#0b2f7f", "#1250cf", "#5b3fd6"] as const;

export const CARD_STYLE = {
  backgroundImage: `linear-gradient(to bottom right, ${CARD_COLORS.join(", ")})`,
};
