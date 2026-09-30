import { useMutation, useQuery } from "convex/react";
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
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n } from "@/i18n/i18n";
import { useAccess } from "@/hooks/use-access";
import logo from "@/assets/logo.svg";
import { BookOpen, ChevronRight, Plus, Pencil, Trash2 } from "lucide-react";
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

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<Id<"modules"> | null>(null);
  const [name, setName] = useState("");
  const [deleteId, setDeleteId] = useState<Id<"modules"> | null>(null);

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
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <img src={logo} alt="QuizHall" className="size-8 rounded-lg" />
            <span className="text-[17px] font-bold tracking-tight">QuizHall</span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Link to="/dashboard" className="hover:text-foreground">
            {t.dashboardShort}
          </Link>
          <ChevronRight className="size-3.5 rtl:-scale-x-100" />
          <span className="font-medium text-foreground">{data.year.title}</span>
        </nav>

        <div className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{data.year.title}</h1>
            <p className="mt-1 text-muted-foreground">{t.yearsBody}</p>
          </div>
          {isAdmin && (
            <Button onClick={openNew} className="gap-2 self-start sm:self-auto">
              <Plus className="size-4" />
              {t.addModule}
            </Button>
          )}
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.modules.map((m) => (
            <Card
              key={m._id}
              className="group relative border-border/70 py-0 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_-12px_rgba(16,24,40,0.15)]"
            >
              <CardContent className="py-5">
                <Link to={`/module/${m._id}`} className="flex items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <BookOpen className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold group-hover:text-primary">{m.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{t.modules}</p>
                  </div>
                </Link>
                {isAdmin && (
                  <div className="mt-3 flex gap-1">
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
          ))}
        </div>

        {!isAdmin && data.modules.length === 0 && (
          <Card className="mt-8 border-dashed bg-card/50 shadow-none">
            <CardContent className="py-12 text-center">
              <p className="font-semibold">{t.noModulesYet}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t.noModulesBody}</p>
            </CardContent>
          </Card>
        )}
      </main>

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
                if (deleteId) await removeModule({ moduleId: deleteId });
                setDeleteId(null);
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
