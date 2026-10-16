import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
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
import { EmptyShelfArt, EmptyState } from "@/components/Illustrations";
import { useI18n, interpolate } from "@/i18n/i18n";
import { useAccess } from "@/hooks/use-access";
import { ChevronRight, GraduationCap, Lock, Plus } from "lucide-react";

/**
 * The signed-in home screen: every university year with its lock state, each
 * leading into /year/:yearId and from there into /module/:moduleId.
 */
export default function Dashboard() {
  const { t } = useI18n();
  const { isAdmin } = useAccess();
  const years = useQuery(api.quality.listYears);
  const createYear = useMutation(api.quality.createYear);

  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  const submitAdd = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      await createYear({ title: title.trim() });
      toast.success(t.yearAdded);
      setTitle("");
      setAddOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const addYearButton = (
    <Button size="sm" className="gap-2" onClick={() => setAddOpen(true)}>
      <Plus className="size-4" />
      {t.addYear}
    </Button>
  );

  return (
    <AppShell width="max-w-5xl" crumbs={[{ label: t.dashboardShort }]}>
      <PageTitle
        icon={<GraduationCap className="size-5" />}
        title={t.yearsTitle}
        subtitle={t.pickYear}
        actions={isAdmin ? addYearButton : null}
      />

      {years === undefined ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={t.loading}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : !years || years.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            art={<EmptyShelfArt className="w-full" />}
            title={t.emptyYearsTitle}
            body={t.noYearsYet}
            action={isAdmin ? addYearButton : undefined}
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {years.map((y) => {
            const locked = y.locked && !isAdmin;
            return (
              <Link key={y._id} to={`/year/${y._id}`} className="group block h-full">
                <Card className="card-lift h-full">
                  <CardContent className="flex h-full flex-col gap-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-base font-semibold leading-snug transition-colors group-hover:text-primary">
                        {y.title}
                      </h2>
                      {locked ? (
                        <Lock className="size-4 shrink-0 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {interpolate(t.modulesCount, { n: y.moduleCount })}
                    </p>
                    {locked && (
                      <Badge variant="outline" className="w-fit text-xs">
                        {t.yearLocked}
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.addYear}</DialogTitle>
            <DialogDescription>{t.addYearBody}</DialogDescription>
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
