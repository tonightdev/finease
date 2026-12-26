import { CARD_COLORS } from "@/lib/cardColors";

export interface RecapPicture {
  /** The month or year it is about. */
  month: string;
  headline: string;
  caption: string;
  facts: { label: string; value: string }[];
}

const WIDTH = 1080;
const HEIGHT = 1350;
const EDGE = 90;

/** Draws the recap as a picture. It is only given percentages, never amounts. */
function draw(recap: RecapPicture): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";

  const text = (
    value: string,
    y: number,
    size: number,
    weight: number,
    options: { color?: string; right?: boolean } = {},
  ) => {
    context.font = `${weight} ${size}px ${family}`;
    context.fillStyle = options.color ?? "#ffffff";
    context.textAlign = options.right ? "right" : "left";
    context.fillText(value, options.right ? WIDTH - EDGE - 40 : EDGE, y);
  };

  const background = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(0, CARD_COLORS[0]);
  background.addColorStop(0.55, CARD_COLORS[1]);
  background.addColorStop(1, CARD_COLORS[2]);
  context.fillStyle = background;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = "rgba(255,255,255,0.07)";
  for (const [x, y, radius] of [
    [960, 150, 280],
    [1060, 470, 170],
    [40, 1290, 230],
  ] as const) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  const soft = "rgba(255,255,255,0.8)";
  text(recap.month, 170, 44, 600, { color: soft });
  text(recap.headline, 370, recap.headline.length > 7 ? 130 : 180, 800);
  text(recap.caption, 450, 44, 500, { color: soft });

  const step = recap.facts.length > 3 ? 168 : 190;
  recap.facts.forEach((fact, index) => {
    const top = 545 + index * step;
    context.fillStyle = "rgba(255,255,255,0.13)";
    context.beginPath();
    context.roundRect(EDGE, top, WIDTH - EDGE * 2, step - 30, 36);
    context.fill();
    context.save();
    context.translate(40, 0);
    text(fact.label, top + step / 2, 40, 500);
    context.restore();
    text(fact.value, top + step / 2 + 4, 54, 700, { right: true });
  });

  text("Tracked with FinEase", HEIGHT - 80, 34, 600, { color: soft });
  return canvas;
}

/** Opens the phone's share sheet, or saves the picture where there is none. */
export async function shareRecap(
  recap: RecapPicture,
): Promise<"shared" | "saved" | "cancelled"> {
  await document.fonts?.ready;
  const canvas = draw(recap);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas ? canvas.toBlob(resolve, "image/png") : resolve(null),
  );
  if (!blob) throw new Error("The picture could not be made");
  const name = `finease-${recap.month.toLowerCase().replace(/\s+/g, "-")}.png`;
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "cancelled";
      }
      // Sharing is blocked here, so fall back to saving.
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "saved";
}
