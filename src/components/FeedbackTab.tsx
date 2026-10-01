import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "react-router";
import { Mail, MessageCircle, MessageSquareText, Phone, X } from "lucide-react";
import { useI18n } from "@/i18n/i18n";
import { SupportArt } from "@/components/Illustrations";

const EMAIL = "anessme6@gmail.com";
const PHONE_HREF = "tel:+213798798022";
const PHONE_LABEL = "0798 79 80 22";
const WHATSAPP_HREF = "https://wa.me/213798798022";

const CONTACTS = [
  {
    icon: Mail,
    label: "feedbackEmail" as const,
    value: EMAIL,
    href: `mailto:${EMAIL}?subject=${encodeURIComponent("QuizPharm feedback")}`,
  },
  { icon: Phone, label: "feedbackCall" as const, value: PHONE_LABEL, href: PHONE_HREF },
  {
    icon: MessageCircle,
    label: "feedbackWhatsApp" as const,
    value: PHONE_LABEL,
    href: WHATSAPP_HREF,
  },
];

/**
 * Floating feedback tab: a pill docked to the bottom-end corner that pops a
 * small support card (email / phone / WhatsApp). Hidden while a student is
 * mid-exam so it never competes with the timer or the answer palette.
 */
export function FeedbackTab() {
  const { pathname } = useLocation();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  // Close when navigating.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Close on Escape.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Never compete with the exam runner.
  if (pathname.startsWith("/take/") || pathname.startsWith("/exam/")) return null;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="feedback-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[2px]"
          />
        )}
      </AnimatePresence>

      <div className="fixed bottom-4 end-4 z-50 sm:bottom-6 sm:end-6">
        <AnimatePresence>
          {open && (
            <motion.div
              key="feedback-panel"
              initial={{ opacity: 0, y: 14, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              style={{ transformOrigin: "bottom center" }}
              role="dialog"
              aria-label={t.feedbackTitle}
              className="card-soft absolute bottom-full end-0 mb-3 w-[calc(100vw-2rem)] max-w-[19.5rem] overflow-hidden p-0"
            >
              <div className="relative overflow-hidden pb-1 pt-4">
                <div
                  aria-hidden
                  className="blob -top-16 start-1/2 size-44 -translate-x-1/2 bg-primary/20 rtl:translate-x-1/2"
                />
                <SupportArt className="relative mx-auto h-24 w-auto" />
              </div>

              <div className="px-5 pb-4 pt-1">
                <h3 className="text-base font-extrabold">{t.feedbackTitle}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                  {t.feedbackBody}
                </p>

                <div className="mt-4 space-y-2">
                  {CONTACTS.map(({ icon: Icon, label, value, href }) => (
                    <a
                      key={label}
                      href={href}
                      target={href.startsWith("http") ? "_blank" : undefined}
                      rel={href.startsWith("http") ? "noreferrer" : undefined}
                      className="group flex items-center gap-3 rounded-xl border border-border/70 bg-background/60 px-3 py-2.5 transition-colors hover:border-primary/40 hover:bg-primary/5"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/15 to-chart-4/15 text-primary ring-1 ring-inset ring-primary/20">
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-bold leading-tight">{t[label]}</span>
                        <span className="block truncate text-xs text-muted-foreground" dir="ltr">
                          {value}
                        </span>
                      </span>
                    </a>
                  ))}
                </div>

                <p className="mt-3.5 text-center text-[11px] text-muted-foreground">
                  {t.feedbackResponse}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex items-center gap-2 rounded-full bg-primary py-3 pe-4 ps-3.5 text-sm font-bold text-white shadow-[0_14px_34px_-12px_rgba(16,24,40,0.65)] ring-1 ring-primary/60 transition-all hover:-translate-y-0.5 hover:bg-primary/90 active:translate-y-0"
        >
          {open ? <X className="size-5" /> : <MessageSquareText className="size-5" />}
          <span>{t.feedback}</span>
        </button>
      </div>
    </>
  );
}
