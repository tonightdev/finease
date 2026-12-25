/**
 * FinEase iOS Scriptable Widget Script Generator
 * Allows users to run native iOS Home Screen and Lock Screen widgets
 * using the popular Scriptable app on iOS 14+.
 */

export function generateScriptableWidgetCode(baseUrl: string): string {
  return `// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: blue; icon-glyph: wallet;

/**
 * FinEase iOS Home Screen & Lock Screen Widget
 * Powered by Scriptable
 */

const BASE_URL = "${baseUrl}";
// Paste the token from FinEase > Settings > Mobile between the quotes.
const TOKEN = "";
const WIDGET_URL = \`\${BASE_URL}/api/shortcuts\`;

async function createWidget() {
  const widget = new ListWidget();
  widget.backgroundColor = new Color("#090d16");
  widget.setPadding(14, 14, 14, 14);

  // Fetch live financial snapshot
  let data;
  try {
    const req = new Request(WIDGET_URL);
    req.timeoutInterval = 10;
    req.headers = { Authorization: "Bearer " + TOKEN };
    data = await req.loadJSON();
  } catch (e) {
    data = null;
  }

  // Header Row
  const headerStack = widget.addStack();
  headerStack.centerAlignContent();

  const titleText = headerStack.addText("FINEASE");
  titleText.font = Font.blackSystemFont(10);
  titleText.textColor = new Color("#818cf8");

  headerStack.addSpacer();

  const statusDot = headerStack.addText("● LIVE");
  statusDot.font = Font.boldSystemFont(8);
  statusDot.textColor = new Color("#10b981");

  widget.addSpacer(8);

  if (!data || !data.netWorthFormatted) {
    const errorText = widget.addText((data && data.message) || "Could not load. Try again later.");
    errorText.font = Font.mediumSystemFont(12);
    errorText.textColor = new Color("#94a3b8");
    return widget;
  }

  // Net Worth Section
  const nwLabel = widget.addText("Net worth");
  nwLabel.font = Font.semiboldSystemFont(8);
  nwLabel.textColor = new Color("#64748b");

  widget.addSpacer(2);

  const nwValue = widget.addText(data.netWorthFormatted);
  nwValue.font = Font.blackSystemFont(18);
  nwValue.textColor = new Color("#ffffff");

  widget.addSpacer(8);

  // Stats Grid Stack
  const statsStack = widget.addStack();
  statsStack.layoutHorizontally();

  // Liquid Reserves
  const liquidCol = statsStack.addStack();
  liquidCol.layoutVertically();

  const liquidLabel = liquidCol.addText("Cash & bank");
  liquidLabel.font = Font.semiboldSystemFont(7);
  liquidLabel.textColor = new Color("#64748b");

  liquidCol.addSpacer(1);

  const liquidVal = liquidCol.addText(data.liquidReservesFormatted || "₹0");
  liquidVal.font = Font.boldSystemFont(11);
  liquidVal.textColor = new Color("#34d399");

  statsStack.addSpacer();

  // Next Expiry
  if (data.upcomingExpiries && data.upcomingExpiries.length > 0) {
    const nextExp = data.upcomingExpiries[0];
    const expCol = statsStack.addStack();
    expCol.layoutVertically();

    const expLabel = expCol.addText("Next renewal");
    expLabel.font = Font.semiboldSystemFont(7);
    expLabel.textColor = new Color("#64748b");

    expCol.addSpacer(1);

    const expVal = expCol.addText(\`\${nextExp.name} (\${nextExp.daysLeft}d)\`);
    expVal.font = Font.boldSystemFont(10);
    expVal.textColor = nextExp.daysLeft < 7 ? new Color("#f43f5e") : new Color("#fbbf24");
  }

  widget.addSpacer(6);

  // Deep Link on Tap
  widget.url = \`\${BASE_URL}/dashboard\`;

  return widget;
}

const widget = await createWidget();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  widget.presentMedium();
}
Script.complete();
`;
}
