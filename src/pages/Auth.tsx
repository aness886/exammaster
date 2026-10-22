import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { useI18n } from "@/i18n/i18n";
import { Brand } from "@/components/Brand";
import { motion } from "framer-motion";
import { Loader2, Mail, UserX, Eye, EyeOff } from "lucide-react";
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
  // The signed-in student's own choice of landing screen wins over the route
  // default; unsaved students just get /dashboard.
  const prefs = useQuery(api.study.getPrefs, isAuthenticated ? {} : "skip");
  const redirect = resolveRedirectAfterAuth(
    searchParams.get("returnTo"),
    redirectAfterAuth ?? prefs?.startPage ?? undefined,
  );
  const [step, setStep] = useState<"signIn" | { email: string }>("signIn");
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");

  /** Transport failures get a plain-language message instead of convex internals. */
  const friendlyAuthError = (error: unknown, fallback: string) => {
    const msg = error instanceof Error ? error.message : "";
    return /connection lost|failed to fetch|network|timeout|timed out|econn/i.test(msg)
      ? t.authConnectionLost
      : msg || fallback;
  };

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
      // Include password in the form data for password-based auth
      formData.set("email", formData.get("email") as string);
      if (password) formData.set("password", password);
      await signIn("email-otp", formData);
      setStep({ email: formData.get("email") as string });
      setIsLoading(false);
    } catch (error) {
      console.error("Email sign-in error:", error);
      setError(friendlyAuthError(error, t.authFailedCode));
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
      navigate(redirect);
    } catch (error) {
      console.error("OTP verification error:", error);
      setError(friendlyAuthError(error, t.authWrongCode));
      setIsLoading(false);
      setOtp("");
    }
  };

  const handleGuestLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signIn("anonymous");
      navigate(redirect);
    } catch (error) {
      console.error("Guest login error:", error);
      setError(friendlyAuthError(error, t.authFailedGoogle.replace("Google", "guest")));
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    setError(null);
    try {
      await signIn("google", { redirectTo: redirect });
    } catch (error) {
      console.error("Google sign-in error:", error);
      const msg = error instanceof Error ? error.message : "";
      setError(
        msg.includes("not configured") || msg.includes("Unrecognized provider")
          ? t.googleNotReady
          : friendlyAuthError(error, t.authFailedGoogle),
      );
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Top bar */}
      <div className="flex items-center justify-between border-b border-border bg-background px-4 py-3 sm:px-6">
        <Brand />
        <div className="flex items-center gap-2">
          <LanguageSwitcher compact />
            <ThemeSwitch />
                  </div>
      </div>

      {/* Auth Card */}
      <div className="flex flex-1 items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <style>{`
            .auth-form {
              display: flex;
              flex-direction: column;
              gap: 8px;
              background-color: #ffffff;
              padding: 18px;
              width: 360px;
              max-width: 92vw;
              border-radius: 20px;
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
              box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);
            }
            .dark .auth-form {
              background-color: #1a1a1a;
              border: 1px solid #333;
            }
            .auth-form input::placeholder {
              font-family: inherit;
              color: #94a3b8;
            }
            .auth-form button {
              align-self: stretch;
            }
            .auth-label {
              color: #151717;
              font-weight: 600;
              font-size: 14px;
            }
            .dark .auth-label {
              color: #e2e8f0;
            }
            .inputForm {
              border: 1.5px solid #ecedec;
              border-radius: 10px;
              height: 40px;
              display: flex;
              align-items: center;
              padding-left: 10px;
              transition: 0.2s ease-in-out;
              background: white;
            }
            .dark .inputForm {
              border-color: #334155;
              background: #1e293b;
            }
            .inputForm:focus-within {
              border: 1.5px solid #2d79f3;
            }
            .auth-input {
              margin-left: 10px;
              border: none;
              width: 85%;
              height: 100%;
              background: transparent;
              font-size: 14px;
              color: #151717;
            }
            .dark .auth-input {
              color: #e2e8f0;
            }
            .auth-input:focus {
              outline: none;
            }
            .button-submit {
              margin: 8px 0 6px 0;
              background-color: #151717;
              border: none;
              color: white;
              font-size: 15px;
              font-weight: 500;
              border-radius: 10px;
              height: 40px;
              cursor: pointer;
              transition: 0.2s ease-in-out;
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 8px;
            }
            .button-submit:hover {
              background-color: #252727;
            }
            .button-submit:disabled {
              background-color: #64748b;
              cursor: not-allowed;
            }
            .auth-btn {
              margin-top: 4px;
              width: 100%;
              height: 40px;
              border-radius: 10px;
              display: flex;
              justify-content: center;
              align-items: center;
              font-weight: 500;
              gap: 10px;
              border: 1px solid #ededef;
              background-color: white;
              cursor: pointer;
              transition: 0.2s ease-in-out;
              font-size: 14px;
            }
            .dark .auth-btn {
              background-color: #1e293b;
              border-color: #334155;
              color: #e2e8f0;
            }
            .auth-btn:hover {
              border-color: #2d79f3;
            }
            .auth-p {
              text-align: center;
              color: #64748b;
              font-size: 14px;
              margin: 5px 0;
            }
            .dark .auth-p {
              color: #94a3b8;
            }
            .auth-span {
              font-size: 14px;
              color: #2d79f3;
              font-weight: 500;
              cursor: pointer;
              text-decoration: none;
            }
            .auth-span:hover {
              text-decoration: underline;
            }
            /* Password toggle button */
            .password-toggle {
              position: absolute;
              right: 12px;
              top: 50%;
              transform: translateY(-50%);
              background: none;
              border: none;
              padding: 0;
              cursor: pointer;
              color: #94a3b8;
              transition: color 0.2s ease-in-out;
            }
            .password-toggle:hover {
              color: #2d79f3;
            }
          `}</style>
          
          <div className="auth-form">
            {step === "signIn" ? (
              <>
                <div className="text-center mb-4">
                  <h1 className="text-xl font-bold text-foreground mb-1">
                    {t.authGetStarted}
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    {t.authEmailHint}
                  </p>
                </div>

                <form onSubmit={handleEmailSubmit} className="flex flex-col gap-3">
                  <div className="flex flex-col gap-2">
                    <label className="auth-label">
                      {t.authEmailPlaceholder || "Email"}
                    </label>
                    <div className="inputForm">
                      <Mail className="ml-2 h-4 w-4 text-muted-foreground" />
                      <input
                        name="email"
                        type="email"
                        placeholder={t.authEmailPlaceholder}
                        className="auth-input"
                        disabled={isLoading}
                        required
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="auth-label">
                      {t.authPasswordPlaceholder || "Password"}
                    </label>
                    <div className="inputForm relative">
                      <Eye className="ml-2 h-4 w-4 text-muted-foreground" />
                      <input
                        name="password"
                        type={showPassword ? "text" : "password"}
                        placeholder={t.authPasswordPlaceholder || "Enter your password"}
                        className="auth-input pr-10"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={isLoading}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p className="text-sm text-red-500 text-center">{error}</p>
                  )}

                  <button
                    type="submit"
                    className="button-submit"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : null}
                    {t.signIn}
                  </button>

                  {/* Divider */}
                  <div className="relative my-3">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-border"></div>
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-background px-2 text-slate-500">
                        {t.authOr}
                      </span>
                    </div>
                  </div>

                  {/* Google button */}
                  <button
                    type="button"
                    className="auth-btn"
                    onClick={handleGoogleSignIn}
                    disabled={isLoading}
                  >
                    {isGoogleLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <GoogleG className="h-4 w-4" />
                    )}
                    <span>{t.authContinueGoogle}</span>
                  </button>

                  {/* Guest login */}
                  <button
                    type="button"
                    className="auth-btn"
                    onClick={handleGuestLogin}
                    disabled={isLoading}
                  >
                    <UserX className="h-4 w-4" />
                    <span>{t.authContinueGuest}</span>
                  </button>
                </form>

                {/* Footer links */}
                <p className="auth-p">
                  <a href="/auth/forgot-password" className="auth-span">
                    {"Forgot password?"}
                  </a>
                </p>
              </>
            ) : (
              <>
                <div className="text-center mb-4">
                  <h1 className="text-xl font-bold text-foreground mb-1">
                    {t.authCheckEmail}
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    {t.authCodeSent}{" "}
                    <span className="font-semibold text-foreground">
                      {step.email}
                    </span>
                  </p>
                </div>

                <form onSubmit={handleOtpSubmit} className="flex flex-col gap-3">
                  <input type="hidden" name="email" value={step.email} />
                  <input type="hidden" name="code" value={otp} />

                  <div className="flex justify-center">
                    <div className="flex gap-2">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <input
                          key={i}
                          type="text"
                          maxLength={1}
                          className="w-10 h-12 text-center text-lg font-bold border-2 border-border rounded-lg focus:border-primary focus:outline-none bg-secondary text-foreground"
                          value={otp[i] || ""}
                          onChange={(e) => {
                            const newOtp = otp.split("");
                            newOtp[i] = e.target.value;
                            setOtp(newOtp.join(""));
                            if (e.target.value && i < 5) {
                              const next = e.target.nextElementSibling as HTMLInputElement;
                              next?.focus();
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Backspace" && !otp[i] && i > 0) {
                              const prev = (e.target as HTMLElement).previousElementSibling as HTMLInputElement | null;
                              prev?.focus();
                            }
                          }}
                          disabled={isLoading}
                        />
                      ))}
                    </div>
                  </div>

                  {error && (
                    <p className="text-sm text-red-500 text-center">{error}</p>
                  )}

                  <button
                    type="submit"
                    className="button-submit"
                    disabled={isLoading || otp.length !== 6}
                  >
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        {t.authVerify}
                        <span>→</span>
                      </>
                    )}
                  </button>

                  <p className="auth-p">
                    {t.authNoCode}{" "}
                    <button
                      type="button"
                      className="auth-span"
                      onClick={() => setStep("signIn")}
                    >
                      {t.authTryAgain}
                    </button>
                  </p>

                  <button
                    type="button"
                    className="auth-btn"
                    onClick={() => setStep("signIn")}
                    disabled={isLoading}
                  >
                    <span>{t.authUseDifferentEmail}</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </motion.div>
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

