import { useCallback, useRef, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useI18n } from "@/i18n/i18n";
import brandLogo from "@/assets/brand-mark.svg";

/**
 * Renders a score card to an offscreen <canvas> and offers it as a download
 * (or native share sheet on mobile). No new dependencies.
 */
export function ShareResultCard({
  examTitle,
  mark20,
  pct,
  correct,
  total,
  rank,
}: {
  examTitle: string;
  mark20: number;
  pct: number;
  correct: number;
  total: number;
  rank?: number | null;
}) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [busy, setBusy] = useState<"square" | "story" | null>(null);

  const draw = useCallback(
    async (story: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const W = 1080;
    // Story format is 9:16; the default post format is 1:1.
    const H = story ? 1920 : 1080;
    const dpr = 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Background gradient (navy → teal → green, matching the brand).
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#0E2547");
    bg.addColorStop(0.5, "#0E7C6E");
    bg.addColorStop(1, "#1FA97A");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Soft radial highlight.
    const glow = ctx.createRadialGradient(W / 2, H * 0.35, 40, W / 2, H * 0.35, W * 0.7);
    glow.addColorStop(0, "rgba(255,255,255,0.22)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = "center";

    // Layout anchors scale with the canvas height so both formats share code.
    const topY = story ? 330 : 130;
    const ringCy = story ? 880 : 520;
    const ringR = story ? 240 : 190;

    // Wordmark
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.font = "700 46px Inter, system-ui, sans-serif";
    ctx.fillText("QuizPharm", W / 2, topY);

    // Exam title (wrapped)
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "500 30px Inter, system-ui, sans-serif";
    const words = examTitle.split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > W - 220) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    if (line) lines.push(line);
    lines.slice(0, story ? 3 : 2).forEach((l, i) => ctx.fillText(l, W / 2, topY + 60 + i * 40));

    // Score ring
    const cx = W / 2;
    const cy = ringCy;
    const r = ringR;
    ctx.lineWidth = 34;
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const ring = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    ring.addColorStop(0, "#FFFFFF");
    ring.addColorStop(1, "rgba(255,255,255,0.75)");
    ctx.strokeStyle = ring;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.max(0, Math.min(100, pct)) / 100) * Math.PI * 2);
    ctx.stroke();

    // Mark + percentage
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 ${story ? 150 : 120}px Inter, system-ui, sans-serif`;
    ctx.fillText(`${mark20.toFixed(2).replace(/\.00$/, "")}/20`, cx, cy + 30);
    ctx.font = "600 40px Inter, system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText(`${pct}%`, cx, cy + 90);

    // Stat row
    ctx.font = "600 34px Inter, system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillText(`${correct}/${total}`, cx, cy + r + 70);
    ctx.font = "400 26px Inter, system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillText(t.correctStat, cx, cy + r + 110);

    if (typeof rank === "number") {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = "700 34px Inter, system-ui, sans-serif";
      ctx.fillText(`#${rank} ${t.rank}`, cx, cy + r + 170);
    }

    // Footer
    ctx.font = "500 26px Inter, system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.fillText(t.landingFooterTag, cx, H - 70);

    return canvas;
    },
    [examTitle, mark20, pct, correct, total, rank, t],
  );

  const download = async (story: boolean) => {
    setBusy(story ? "story" : "square");
    try {
      const canvas = await draw(story);
      if (!canvas) throw new Error("canvas unavailable");
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("encode failed");
      const file = new File([blob], `quizpharm-${story ? "story" : "post"}.png`, {
        type: "image/png",
      });

      const navAny = navigator as Navigator & {
        canShare?: (d: { files: File[] }) => boolean;
        share?: (d: { files: File[]; title: string }) => Promise<void>;
      };
      if (navAny.canShare?.({ files: [file] }) && navAny.share) {
        await navAny.share({ files: [file], title: t.shareResult });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(url);
      }
      toast.success(t.cardDownloaded);
    } catch {
      toast.error(t.cardDownloaded);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap justify-center gap-2">
      <canvas ref={canvasRef} className="hidden" aria-hidden />
      <Button
        variant="outline"
        onClick={() => void download(false)}
        disabled={busy !== null}
        className="gap-2"
      >
        {busy === "square" ? (
          <Share2 className="size-4 animate-pulse" />
        ) : (
          <Download className="size-4" />
        )}
        {t.shareSquare}
      </Button>
      <Button
        variant="outline"
        onClick={() => void download(true)}
        disabled={busy !== null}
        className="gap-2"
      >
        {busy === "story" ? (
          <Share2 className="size-4 animate-pulse" />
        ) : (
          <Download className="size-4" />
        )}
        {t.shareStory}
      </Button>
    </div>
  );
}

export { brandLogo };
