import { useRef, useState, type RefObject } from "react";
import { ChevronDown, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { exportNodeToJpg } from "@/lib/exportChart";
import { EXPORT_SIZES, type ExportSizeId } from "@/lib/exportSizes";

interface ChartExportButtonProps {
  /** Base of the file name and, unless `heading` is set, the heading drawn on the image. */
  title: string;
  /** Heading on the image when it should read differently from the file name base. */
  heading?: string;
  /** Date of the last data point (ISO). Without it the image says "Exported <today>". */
  asOf?: string | null;
  /** Node to capture. Defaults to the closest ancestor marked with `data-chart-export`. */
  targetRef?: RefObject<HTMLElement | null>;
  className?: string;
}

/** The one chart export control: a dropdown with the two JPG sizes. Used on every chart. */
export function ChartExportButton({ title, heading, asOf, targetRef, className }: ChartExportButtonProps) {
  const selfRef = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);

  const run = async (size: ExportSizeId) => {
    const node =
      targetRef?.current ?? selfRef.current?.closest<HTMLElement>("[data-chart-export]") ?? null;
    if (!node) return;
    setBusy(true);
    try {
      await exportNodeToJpg(node, { title, heading, asOf, size });
    } catch (err) {
      toast.error("Could not export chart", { description: (err as Error)?.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={selfRef}
          type="button"
          variant="outline"
          size="sm"
          data-export-ignore=""
          disabled={busy}
          onClick={(e) => e.stopPropagation()}
          title="Export chart as JPG"
          aria-label="Export chart as JPG"
          className={cn("h-6 shrink-0 px-1.5 text-[10px] uppercase tracking-wider gap-1 [&_svg]:size-3", className)}
        >
          {busy ? <Loader2 className="animate-spin" /> : <Download />}
          Export
          <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[11rem] rounded-sm" onClick={(e) => e.stopPropagation()}>
        {EXPORT_SIZES.map((s) => (
          <DropdownMenuItem
            key={s.id}
            className="text-xs tabular-nums"
            onSelect={() => {
              // Let the menu close and give focus back before the panel is re-laid out for capture.
              setTimeout(() => void run(s.id), 0);
            }}
          >
            {s.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
