import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AppShell, PageTitle } from "@/components/AppShell";
import { EmptyShelfArt, EmptyState, LockArt } from "@/components/Illustrations";
import { useI18n, interpolate } from "@/i18n/i18n";
import { useAccess } from "@/hooks/use-access";
import { BookOpen, ChevronRight, Plus } from "lucide-react";

/**
 * One university year: the modules it holds (and the way to add one, for the
 * admin), or the locked state that sends a student without a pass to /pricing.
 */
export default function YearPage() {
  const { yearId } = useParams<{ yearId: string }>();
  const { t } = useI18n();
  const { isAdmin } = useAccess();
  const data = useQuery(
    api.quality.getYear,
    yearId ? { yearId: yearId as Id<"years"> } : "skip",
  );
  const createModule = useMutation(api.quality.createModule);

  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  const submitAdd = async () => {
    if (!title.trim() || !yearId) return;
    setSaving(true);
    try {
      await createModule({ yearId: yearId as Id<"years">, title: title.trim() });
      toast.success(t.moduleAdded);
      setTitle("");
      setAddOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  if (data === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">{t.loading}</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <h1 className="text-heading font-bold">{t.examNotFound}</h1>
        <Button asChild variant="outline">
          <Link to="/dashboard">{t.backToDashboard}</Link>
        </Button>
      </div>
    );
  }

  const locked = data.locked && !isAdmin;
  const addModuleButton = (
    <Button size="sm" className="gap-2" onClick={() => setAddOpen(true)}>
      <Plus className="size-4" />
      {t.addModule}
    </Button>
  );

  return (
    <AppShell
      width="max-w-5xl"
      crumbs={[
        { label: t.dashboardShort, to: "/dashboard" },
        { label: data.year.title },
      ]}
    >
      {/* Animated gradient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      <PageTitle
        icon={<BookOpen className="size-5" />}
        title={data.year.title}
        subtitle={interpolate(t.modulesCount, { n: data.moduleCount })}
        actions={isAdmin && !locked ? addModuleButton : null}
      />

      {locked ? (
        <div className="mt-6">
          <EmptyState
            art={<LockArt className="w-full" />}
            title={t.yearLockedTitle}
            body={t.yearLockedBody}
            action={
              <Button asChild size="sm">
                <Link to="/pricing">{t.buyPass}</Link>
              </Button>
            }
          />
        </div>
      ) : data.modules.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            art={<EmptyShelfArt className="w-full" />}
            title={t.noModulesYet}
            body={t.noModulesBody}
            action={isAdmin ? addModuleButton : undefined}
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {data.modules.map((m) => (
            <Link key={m._id} to={`/module/${m._id}`} className="group block h-full">
              <Card className="card-lift h-full">
                <CardContent className="flex items-center justify-between gap-3 p-5">
                  <h2 className="min-w-0 truncate text-base font-semibold transition-colors group-hover:text-primary">
                    {m.title}
                  </h2>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.addModule}</DialogTitle>
            <DialogDescription>{t.addModuleBody}</DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.itemNamePlaceholder}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submitAdd();
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              {t.cancel}
            </Button>
            <Button disabled={!title.trim() || saving} onClick={() => void submitAdd()}>
              {t.create}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
