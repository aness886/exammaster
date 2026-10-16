import { Brand } from "@/components/Brand";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Full-screen boot state: brand mark plus skeleton content rows, so route
 * transitions and exam boot never flash a bare spinner or blank page.
 */
export function LoadingScreen({ lines = 3, label = "Loading" }: { lines?: number; label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-6">
      <Brand size="md" />
      <div className="w-full max-w-sm space-y-3" aria-hidden>
        <Skeleton className="h-10 w-2/3" />
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
