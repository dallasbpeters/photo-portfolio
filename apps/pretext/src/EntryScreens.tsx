import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowLeft01Icon";
import { type ChangeEvent, lazy, Suspense, useEffect, useState } from "react";
import { authClient } from "./auth";
import { Button } from "./kit/Button";
import { Card } from "./kit/Card";
import { Input } from "./kit/Input";
import { LoginCard, type LoginCredentials } from "./kit/LoginCard";
import { Logo } from "./kit/Logo";
import { Text } from "./kit/Text";
import { Textarea } from "./kit/Textarea";
import { go } from "./navigation";
import posthog from "./posthog";
import { ResetPassword } from "./ResetPassword";
import { AppIcon } from "./shell/AppIcon";
import { Dashboard as ShellDashboard } from "./shell/Dashboard";
import { ProfilePictureField } from "./shell/ProfilePictureField";
import "./shell/EntryScreens.css";
import { Alert } from "./kit/Alert";

export function Dashboard() {
  return <ShellDashboard />;
}

/**
 * The animations, loaded only where they are shown: the split entry page on
 * a tablet or wider. A phone never downloads them. Sign in shows the
 * manuscript lines; the page you land on after signing out shows the
 * process sequence.
 */
const ManuscriptLines = lazy(() =>
  import("./kit/ManuscriptLines").then(({ ManuscriptLines: Lines }) => ({
    default: Lines,
  }))
);
const ProcessSequence = lazy(() =>
  import("./kit/ProcessSequence").then(({ ProcessSequence: Sequence }) => ({
    default: Sequence,
  }))
);

/** The width at which the sign-in page splits in two (EntryScreens.css). */
const WIDE = "(width >= 48rem)";

const useWide = () => {
  const [wide, setWide] = useState(
    () => typeof window !== "undefined" && window.matchMedia(WIDE).matches
  );
  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const onChange = () => setWide(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return wide;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The wordmark, from the kit's Logo. Its ink follows the theme; `dark` fixes
 * it light for the top bar, which is dark in both themes.
 */
export function BrandLogo({ dark = false }: { dark?: boolean }) {
  return <Logo className="brand-logo" tone={dark ? "on-dark" : "auto"} />;
}

export function validateCredentials({
  email,
  password,
}: LoginCredentials): string | null {
  if (!email.trim()) {
    return "Enter your email address.";
  }
  if (!EMAIL_PATTERN.test(email.trim())) {
    return "That email address doesn't look right.";
  }
  if (!password) {
    return "Enter your password.";
  }
  return null;
}

function SignIn({ enter }: { enter: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  return (
    <LoginCard
      error={error}
      onForgotPassword={() => go("/reset")}
      onSubmit={async (credentials) => {
        const problem = validateCredentials(credentials);
        setError(problem);
        if (problem) {
          return;
        }
        setSubmitting(true);
        try {
          const result = await authClient.signIn.email({
            ...credentials,
            email: credentials.email.trim(),
          });
          if (result.error) {
            setError(result.error.message || "Sign-in failed.");
          } else {
            enter();
          }
        } catch {
          setError("Couldn’t reach Pretext. Try again.");
        } finally {
          setSubmitting(false);
        }
      }}
      submitLabel={submitting ? "Signing in…" : "Sign In"}
      submitting={submitting}
    />
  );
}

interface SignUpErrors {
  email?: string;
  name?: string;
  password?: string;
}

function signUpProblem(
  key: "email" | "name" | "password",
  value: string
): string | undefined {
  if (key === "name" && !value.trim()) {
    return "Enter your full name.";
  }
  if (key === "email" && !EMAIL_PATTERN.test(value.trim())) {
    return "Enter a valid email address.";
  }
  if (key === "password" && value.length < 8) {
    return "Use at least 8 characters.";
  }
  return undefined;
}

function RequestAccess() {
  const [values, setValues] = useState({ email: "", name: "", password: "" });
  const [image, setImage] = useState("");
  const [errors, setErrors] = useState<SignUpErrors>({});
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState("");
  const set = (key: keyof typeof values) => (value: string) =>
    setValues((previous) => ({ ...previous, [key]: value }));
  /** Each field's problem, in plain words, checked as the person leaves it. */
  const check = (key: keyof typeof values) => {
    const problem = signUpProblem(key, values[key]);
    setErrors((previous) => ({ ...previous, [key]: problem }));
  };
  const submit = async (event: ChangeEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: SignUpErrors = {};
    for (const key of ["name", "email", "password"] as const) {
      const problem = signUpProblem(key, values[key]);
      if (problem) {
        next[key] = problem;
      }
    }
    setErrors(next);
    if (Object.keys(next).length) {
      return;
    }
    setBusy(true);
    setRequestError("");
    try {
      const result = await authClient.signUp.email({
        ...values,
        email: values.email.trim(),
        image: image || undefined,
        name: values.name.trim(),
      });
      if (result.error) {
        setRequestError(
          result.error.message || "Couldn’t submit your request."
        );
      } else {
        posthog.capture("access_requested");
        setSent(true);
      }
    } catch {
      setRequestError("Couldn’t reach Pretext. Try again.");
    } finally {
      setBusy(false);
    }
  };
  if (sent) {
    return (
      <Card title="Request sent" variant="sign-in">
        <div className="entry-screen__form">
          <Text role="status" variant="body">
            Thanks, {values.name.trim()}. Your request is in. An administrator
            approves new study workspaces within one working day, and you can
            sign in with this email and password as soon as it is approved.
          </Text>
          <Button
            leadingIcon={<AppIcon icon={ArrowLeft01Icon} />}
            onClick={() => go("/login")}
          >
            Back to sign in
          </Button>
        </div>
      </Card>
    );
  }
  return (
    <Card title="Request access" variant="sign-in">
      <form className="entry-screen__form" noValidate onSubmit={submit}>
        <Text variant="body">
          Turn your study data into a submission-ready manuscript, one step at a
          time.
        </Text>
        <Text variant="small">
          Access is approved separately: an administrator checks each request,
          usually within one working day. You can sign in once it is approved,
          and until then signing in says your request is waiting.
        </Text>
        <Input
          autoComplete="name"
          description="Shown to people on your projects, in place of a username."
          error={errors.name}
          label="Full name"
          onBlur={() => values.name && check("name")}
          onValueChange={set("name")}
          placeholder="Enter your full name"
          showLabel
          value={values.name}
          variant="text-field"
        />
        <Input
          error={errors.email}
          label="Email Address"
          onBlur={() => values.email && check("email")}
          onValueChange={set("email")}
          showLabel
          value={values.email}
          variant="email"
        />
        <Input
          autoComplete="new-password"
          description="At least 8 characters."
          error={errors.password}
          label="Password"
          onBlur={() => values.password && check("password")}
          onValueChange={set("password")}
          placeholder="Choose a password"
          showLabel
          value={values.password}
          variant="password"
        />
        <ProfilePictureField
          image={image}
          name={values.name}
          onChange={setImage}
        />
        {Boolean(requestError) && (
          <Alert variant="danger">{requestError}</Alert>
        )}
        <Button disabled={busy} type="submit">
          {busy ? "Submitting…" : "Request access"}
        </Button>
        <Text className="entry-screen__privacy" variant="small">
          Your study data stays in your projects, seen only by the people you
          add to them.
        </Text>
        <Button
          leadingIcon={<AppIcon icon={ArrowLeft01Icon} />}
          onClick={() => go("/login")}
          variant="no-border-text"
        >
          Back to sign in
        </Button>
      </form>
    </Card>
  );
}

/** Questions and concerns from anyone at the door, signed in or not. */
function ContactUs() {
  const [values, setValues] = useState({ comment: "", email: "", name: "" });
  const [errors, setErrors] = useState<Partial<typeof values>>({});
  const [sent, setSent] = useState(false);
  const set = (key: keyof typeof values) => (value: string) =>
    setValues((previous) => ({ ...previous, [key]: value }));
  const submit = (event: ChangeEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Partial<typeof values> = {};
    if (!values.name.trim()) {
      next.name = "Enter your name.";
    }
    if (!EMAIL_PATTERN.test(values.email.trim())) {
      next.email = "Enter a valid email address.";
    }
    if (!values.comment.trim()) {
      next.comment = "Write your question or concern.";
    }
    setErrors(next);
    if (Object.keys(next).length) {
      return;
    }
    posthog.capture("support_message_sent");
    setSent(true);
  };
  if (sent) {
    return (
      <Card title="Message sent" variant="sign-in">
        <div className="entry-screen__form">
          <Text role="status" variant="body">
            Thanks, {values.name.trim()}. The Pretext team will reply to{" "}
            {values.email.trim()}.
          </Text>
          <Button
            leadingIcon={<AppIcon icon={ArrowLeft01Icon} />}
            onClick={() => go("/login")}
          >
            Back to sign in
          </Button>
        </div>
      </Card>
    );
  }
  return (
    <Card title="Contact us" variant="sign-in">
      <form className="entry-screen__form" noValidate onSubmit={submit}>
        <Text variant="body">
          Ask a question or share a concern, and the Pretext team will reply by
          email.
        </Text>
        <Input
          autoComplete="name"
          error={errors.name}
          label="Name"
          onValueChange={set("name")}
          showLabel
          value={values.name}
          variant="text-field"
        />
        <Input
          autoComplete="email"
          error={errors.email}
          label="Email Address"
          onValueChange={set("email")}
          showLabel
          value={values.email}
          variant="email"
        />
        <Textarea
          error={errors.comment}
          label="Comment"
          onValueChange={set("comment")}
          showLabel
          value={values.comment}
        />
        <Button type="submit">Send message</Button>
        <Button
          leadingIcon={<AppIcon icon={ArrowLeft01Icon} />}
          onClick={() => go("/login")}
          variant="no-border-text"
        >
          Back to sign in
        </Button>
      </form>
    </Card>
  );
}

export function Login({ page, enter }: { page: string; enter: () => void }) {
  const wide = useWide();
  let panel = <SignIn enter={enter} />;
  if (page === "/reset") {
    panel = <ResetPassword />;
  }
  if (page === "/signup") {
    panel = <RequestAccess />;
  }
  if (page === "/contact") {
    panel = <ContactUs />;
  }
  return (
    <main className="entry-screen">
      <section aria-label="Account" className="entry-screen__panel">
        <div className="entry-screen__brand">
          {/* The panel is paper in both themes, so the ink is fixed dark. */}
          <a
            aria-label="Pretext home"
            className="entry-screen__home"
            href="https://pretext.viask.ai"
          >
            <Logo className="brand-logo" tone="on-light" />
          </a>
          <Text variant="lead">
            Scientific writing, AI-assisted, fully traceable.
          </Text>
          <Text className="entry-screen__endorse" variant="small">
            by Viaskai
          </Text>
        </div>
        {panel}
        {page === "/contact" ? null : (
          <Text className="entry-screen__help" variant="small">
            Questions or concerns?{" "}
            <button
              className="login-card__link"
              onClick={() => go("/contact")}
              type="button"
            >
              Contact us
            </button>
          </Text>
        )}
      </section>
      {wide ? (
        <div className="entry-screen__art">
          <Suspense fallback={null}>
            {page === "/signed-out" ? <ProcessSequence /> : <ManuscriptLines />}
          </Suspense>
        </div>
      ) : null}
    </main>
  );
}

/**
 * Just the sign-in or request-access card, with nothing around it, for the
 * brand guide to frame as a component.
 */
export function AccountPanel({ page }: { page: string }) {
  return (
    <main className="entry-screen entry-screen--component">
      <div className="entry-screen__panel">
        {page === "/signup" ? (
          <RequestAccess />
        ) : (
          <SignIn enter={() => undefined} />
        )}
      </div>
    </main>
  );
}
