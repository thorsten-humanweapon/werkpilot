"use client";
import { startTransition, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Eraser, Loader2, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Signature with finger, pen or mouse (pointer events) → PNG data URL. */
export function SignaturePad({ onSubmit, pending }: { onSubmit: (dataUrl: string) => void; pending: boolean }) {
  const t = useTranslations("workOrders.steps");
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const c = canvas.current!;
    const ratio = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * ratio;
    c.height = c.offsetHeight * ratio;
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1f2933";
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const clear = () => {
    const c = canvas.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setEmpty(true);
  };

  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={canvas}
        className="h-36 w-full max-w-md touch-none rounded-md border-2 border-dashed border-neutral-300 bg-white"
        aria-label={t("signHere")}
        data-testid="signature-pad"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          const ctx = canvas.current!.getContext("2d")!;
          const { x, y } = point(e);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 0.1, y + 0.1);
          ctx.stroke();
          setEmpty(false);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const ctx = canvas.current!.getContext("2d")!;
          const { x, y } = point(e);
          ctx.lineTo(x, y);
          ctx.stroke();
        }}
        onPointerUp={() => { drawing.current = false; }}
        onPointerLeave={() => { drawing.current = false; }}
      />
      <p className="text-xs text-neutral-600">{t("signHere")}</p>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          disabled={empty || pending}
          data-testid="sign"
          onClick={() => startTransition(() => onSubmit(canvas.current!.toDataURL("image/png")))}
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <PenLine className="h-4 w-4" aria-hidden />}
          {t("sign")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clear} disabled={empty || pending}>
          <Eraser className="h-4 w-4" aria-hidden />
          {t("clearPad")}
        </Button>
      </div>
    </div>
  );
}
