import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";

import { useAuth } from "@/hooks/use-auth";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n } from "@/i18n/i18n";
import { Brand } from "@/components/Brand";
import { AmbientBackdrop } from "@/components/AppShell";
import { AnswerSheetArt } from "@/components/Illustrations";
import { motion } from "framer-motion";
import { ArrowRight, Loader2, Mail, ShieldCheck, Sparkles, UserX } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

interface AuthProps {
  redirectAfterAuth?: string;
}

function GoogleG({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}

function resolveRedirectAfterAuth(
  returnTo: string | null,
  fallback = "/dashboard",
) {
  if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) {
    return returnTo;
  }
  return fallback;
}

function Auth({ redirectAfterAuth }: AuthProps = {}) {
  const { isLoading: authLoading, isAuthenticated, signIn } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = resolveRedirectAfterAuth(
    searchParams.get("returnTo"),
    redirectAfterAuth,
  );
  const [step, setStep] = useState<"signIn" | { email: string }>("signIn");
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate(redirect);
    }
  }, [authLoading, isAuthenticated, navigate, redirect]);
  const handleEmailSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      await signIn("email-otp", formData);
      setStep({ email: formData.get("email") as string });
      setIsLoading(false);
    } catch (error) {
      console.error("Email sign-in error:", error);
      setError(
        error instanceof Error ? error.message : t.authFailedCode,
      );
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      await signIn("email-otp", formData);

      console.log("signed in");

      navigate(redirect);
    } catch (error) {
      console.error("OTP verification error:", error);

      setError(t.authWrongCode);
      setIsLoading(false);

      setOtp("");
    }
  };

  const handleGuestLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      console.log("Attempting anonymous sign in...");
      await signIn("anonymous");
      console.log("Anonymous sign in successful");
      navigate(redirect);
    } catch (error) {
      console.error("Guest login error:", error);
      console.error("Error details:", JSON.stringify(error, null, 2));
      setError(`${t.authFailedGoogle.replace("Google", "guest")}: ${error instanceof Error ? error.message : "Unknown error"}`);
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    setError(null);
    try {
      // Redirect to Google; the client completes the flow on return and the
      // auth state effect above then navigates to `redirect`.
      await signIn("google", { redirectTo: redirect });
    } catch (error) {
      console.error("Google sign-in error:", error);
      const msg = error instanceof Error ? error.message : "";
      setError(
        msg.includes("not configured") || msg.includes("Unrecognized provider")
          ? t.googleNotReady
          : error instanceof Error
            ? error.message
            : t.authFailedGoogle,
      );
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col">
      <AmbientBackdrop />

      <div className="relative z-10 flex items-center justify-between p-4 sm:p-6">
        <Brand />
        <div className="flex items-center gap-1.5">
          <LanguageSwitcher compact />
          <ThemeToggle />
        </div>
      </div>

      {/* Auth Content */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-4 pb-16">
        <div className="grid w-full max-w-4xl items-center gap-10 md:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.21, 0.47, 0.32, 0.98] }}
            className="relative hidden md:block"
          >
            <div
              aria-hidden
              className="blob animate-pulse-ring -inset-8 start-1/2 size-64 -translate-x-1/2 bg-primary/30 rtl:translate-x-1/2"
            />
            <AnswerSheetArt className="relative w-full drop-shadow-2xl" />
            <p className="relative mt-6 text-balance text-center text-sm text-muted-foreground">
              {t.landingHeroBody}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
        <Card className="card-soft overflow-hidden pb-0">
          {step === "signIn" ? (
            <>
              <div aria-hidden className="grad-bg h-1.5" />
              <CardHeader className="text-center">
                <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-chart-4/15 ring-1 ring-primary/20">
                  <Sparkles className="size-5 text-primary" />
                </div>
                <CardTitle className="text-xl font-extrabold">{t.authGetStarted}</CardTitle>
                <CardDescription>{t.authEmailHint}</CardDescription>
              </CardHeader>
              <form onSubmit={handleEmailSubmit}>
                <CardContent>
                  <div className="relative flex items-center gap-2">
                    <div className="relative flex-1">
                      <Mail className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        name="email"
                        placeholder={t.authEmailPlaceholder}
                        type="email"
                        className="ps-9"
                        disabled={isLoading}
                        required
                      />
                    </div>
                    <Button type="submit" size="icon" disabled={isLoading} aria-label={t.signIn}>
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                      )}
                    </Button>
                  </div>
                  {error && <p className="mt-2 text-sm text-destructive">{error}</p>}

                  <div className="mt-5">
                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-card px-2 text-muted-foreground">{t.authOr}</span>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      className="mt-4 w-full transition-all hover:-translate-y-px hover:shadow-md"
                      onClick={handleGoogleSignIn}
                      disabled={isLoading}
                    >
                      {isGoogleLoading ? (
                        <Loader2 className="me-2 h-4 w-4 animate-spin" />
                      ) : (
                        <GoogleG className="me-2 h-4 w-4" />
                      )}
                      {t.authContinueGoogle}
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      className="mt-2 w-full text-muted-foreground"
                      onClick={handleGuestLogin}
                      disabled={isLoading}
                    >
                      <UserX className="me-2 h-4 w-4" />
                      {t.authContinueGuest}
                    </Button>
                  </div>
                </CardContent>
              </form>
            </>
          ) : (
            <>
              <div aria-hidden className="grad-bg h-1.5" />
              <CardHeader className="mt-4 text-center">
                <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-chart-3/25 to-primary/15">
                  <Mail className="size-5 text-chart-3" />
                </div>
                <CardTitle className="text-xl font-extrabold">{t.authCheckEmail}</CardTitle>
                <CardDescription>
                  {t.authCodeSent} <span className="font-semibold text-foreground">{step.email}</span>
                </CardDescription>
              </CardHeader>
              <form onSubmit={handleOtpSubmit}>
                <CardContent className="pb-4">
                  <input type="hidden" name="email" value={step.email} />
                  <input type="hidden" name="code" value={otp} />

                  <div className="flex justify-center">
                    <InputOTP
                      value={otp}
                      onChange={setOtp}
                      maxLength={6}
                      disabled={isLoading}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && otp.length === 6 && !isLoading) {
                          // Find the closest form and submit it
                          const form = (e.target as HTMLElement).closest("form");
                          if (form) {
                            form.requestSubmit();
                          }
                        }
                      }}
                    >
                      <InputOTPGroup>
                        {Array.from({ length: 6 }).map((_, index) => (
                          <InputOTPSlot key={index} index={index} />
                        ))}
                      </InputOTPGroup>
                    </InputOTP>
                  </div>
                  {error && <p className="mt-3 text-center text-sm text-destructive">{error}</p>}
                  <p className="mt-4 text-center text-sm text-muted-foreground">
                    {t.authNoCode}{" "}
                    <Button
                      variant="link"
                      className="h-auto p-0"
                      onClick={() => setStep("signIn")}
                    >
                      {t.authTryAgain}
                    </Button>
                  </p>
                </CardContent>
                <CardFooter className="flex-col gap-2">
                  <Button
                    type="submit"
                    className="w-full gap-2"
                    disabled={isLoading || otp.length !== 6}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t.authVerifying}
                      </>
                    ) : (
                      <>
                        {t.authVerify}
                        <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setStep("signIn")}
                    disabled={isLoading}
                    className="w-full text-muted-foreground"
                  >
                    {t.authUseDifferentEmail}
                  </Button>
                </CardFooter>
              </form>
            </>
          )}

          <div className="flex items-center justify-center gap-1.5 border-t bg-muted/50 px-6 py-3.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" />
            {t.authSecuredBy}{" "}
            <a
              href="https://freebuff.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline transition-colors hover:text-primary"
            >
              freebuff.com
            </a>
          </div>
        </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage(props: AuthProps) {
  return (
    <Suspense>
      <Auth {...props} />
    </Suspense>
  );
}
