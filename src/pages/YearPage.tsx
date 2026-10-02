import { useMutation, useQuery } from "convex/react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useI18n, interpolate } from "@/i18n/i18n";
import { useAccess } from "@/hooks/use-access";
import { AppShell, PageTitle } from "@/components/AppShell";
import { EmptyShelfArt, EmptyState, LockArt } from "@/components/Illustrations";
import {
  BookOpen,
  ChevronRight,
  GripVertical,
  Layers,
  Lock,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";

export default function YearPage() {
  const { yearId } = useParams<{ yearId: string }>();
  const { t } = useI18n();
  const { isAdmin } = useAccess();
  const data = useQuery(
    api.exams.getYear,
    yearId ? { yearId: yearId as Id<"years"> } : "skip",
  );
  const createModule = useMutation(api.exams.createModule);
  const renameModule = useMutation(api.exams.renameModule);
  const removeModule = useMutation(api.exams.removeModule);
  const reorderModules = useMutation(api.content.reorderModules);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<Id<"modules"> | null>(null);
  const [name, setName] = useState("");
  const [deleteId, setDeleteId] = useState<Id<"modules"> | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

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
        <h1 className="text-2xl font-bold">{t.examNotFound}</h1>
        <Button asChild variant="outline">
          <Link to="/dashboard">{t.backToDashboard}</Link>
        </Button>
      </div>
    );
  }

  const openNew = () => {
    setEditingId(null);
    setName("");
    setDialogOpen(true);
  };
  const openEdit = (m: { _id: Id<"modules">; title: string }) => {
    setEditingId(m._id);
    setName(m.title);
    setDialogOpen(true);
  };
  const submit = async () => {
    if (!name.trim() || !yearId) return;
    try {
      if (editingId) {
        await renameModule({ moduleId: editingId, title: name });
      } else {
        await createModule({ yearId: yearId as Id<"years">, title: name });
      }
      setDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <AppShell crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: data.year.title }]}>
      <PageTitle
        icon={<Layers className="size-5" />}
        title={data.year.title}
        subtitle={interpolate(t.modulesCount, { n: data.moduleCount })}
        actions={
          isAdmin ? (
            <Button onClick={openNew} className="gap-2">
              <Plus className="size-4" />
              {t.addModule}
            </Button>
          ) : undefined
        }
      />

      {data.locked && !isAdmin ? (
        // Nothing of the year is revealed until it is bought: just the offer.
        <div className="mt-8">
          <EmptyState
            art={<LockArt className="w-full" />}
            title={t.yearLockedTitle}
            body={t.yearLockedBody}
            action={
              <Button asChild className="h-11 gap-2 px-6">
                <Link to="/pricing">
                  <Lock className="size-4" />
                  {t.buyYearPass}
                </Link>
              </Button>
            }
          />
        </div>
      ) : data.modules.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            art={<EmptyShelfArt className="w-full" />}
            title={t.emptyModulesTitle}
            body={isAdmin ? t.emptyModulesBodyAdmin : t.noModulesBody}
            action={
              isAdmin ? (
                <Button onClick={openNew} className="gap-2">
                  <Plus className="size-4" />
                  {t.addModule}
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.modules.map((m, i) => (
            <motion.div
              key={m._id}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: Math.min(i, 8) * 0.05 }}
              draggable={isAdmin}
              onDragStart={() => setDragId(m._id as string)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={async () => {
                if (dragId && dragId !== (m._id as string) && yearId) {
                  const ids = data.modules.map((x) => x._id as string);
                  const from = ids.indexOf(dragId);
                  const next = [...ids];
                  next.splice(i, 0, ...next.splice(from, 1));
                  try {
                    await reorderModules({
                      yearId: yearId as Id<"years">,
                      orderedIds: next as Id<"modules">[],
                    });
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : String(err));
                  }
                }
                setDragId(null);
              }}
              onDragEnd={() => setDragId(null)}
              className={dragId === m._id ? "opacity-60" : undefined}
            >
              <Card className="card-lift group relative overflow-hidden py-0">
                <div
                  aria-hidden
                  className="pointer-events-none absolute -end-12 -top-12 size-40 rounded-full bg-chart-4/10 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
                />
                <CardContent className="relative py-5">                    <Link to={`/module/${m._id}`} className="flex items-start gap-3.5">
                      {isAdmin && (
                        <GripVertical
                          className="mt-3 size-4 shrink-0 cursor-grab text-muted-foreground/50"
                          aria-label={t.dragToReorder}
                        />
                      )}
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/18 to-chart-4/10 text-primary ring-1 ring-inset ring-foreground/10">
                      <BookOpen className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold leading-snug transition-colors group-hover:text-primary">
                        {m.title}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">{t.modules}</p>
                    </div>
                    <ChevronRight className="mt-3 size-4 shrink-0 text-muted-foreground/50 transition-transform duration-300 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
                  </Link>
                  {isAdmin && (
                    <div className="mt-4 flex gap-1 border-t border-border/60 pt-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                        onClick={() => openEdit(m)}
                      >
                        <Pencil className="size-3" />
                        {t.rename}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteId(m._id)}
                      >
                        <Trash2 className="size-3" />
                        {t.delete}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      {/* Create / rename module dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingId ? t.renameYear : t.addModule}</DialogTitle>
          </DialogHeader>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.moduleNamePlaceholder}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") void submit();
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              {t.cancel}
            </Button>
            <Button onClick={() => void submit()} disabled={!name.trim()}>
              {editingId ? t.rename : t.create}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete module confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteModuleQ}</AlertDialogTitle>
            <AlertDialogDescription>{t.deleteModuleBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!deleteId) return;
                try {
                  await removeModule({ moduleId: deleteId });
                  toast.success(t.moduleDeleted);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : String(err));
                }
                setDeleteId(null);
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
