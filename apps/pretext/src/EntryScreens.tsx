import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowLeft01Icon";
import Login01Icon from "@hugeicons-pro/core-stroke-sharp/Login01Icon";
import MailSend01Icon from "@hugeicons-pro/core-stroke-sharp/MailSend01Icon";
import UserAdd01Icon from "@hugeicons-pro/core-stroke-sharp/UserAdd01Icon";
import { type FormEvent, useState } from "react";
import { Button } from "./kit/Button";
import { Card } from "./kit/Card";
import { Input } from "./kit/Input";
import { Link } from "./kit/Link";
import { LoginCard, type LoginCredentials } from "./kit/LoginCard";
import { Text } from "./kit/Text";
import { go } from "./navigation";
import { AppIcon } from "./shell/AppIcon";
import { Dashboard as ShellDashboard } from "./shell/Dashboard";
import "./shell/EntryScreens.css";

export function Dashboard() {
  return <ShellDashboard />;
}

export const DEMO_EMAIL = "reviewer@example.test";
export const DEMO_PASSWORD = "PretextDemo";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SIGN_IN_DELAY_MS = 600;

export function BrandLogo({ dark = false }: { dark?: boolean }) {
  return (
    <img
      alt="Pretex[t]"
      className="brand-logo"
      height={94}
      src={
        dark ? "/brand/kit-logo-on-dark.png" : "/brand/kit-logo-on-light.png"
      }
      width={292}
    />
  );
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
  if (email.trim().toLowerCase() !== DEMO_EMAIL || password !== DEMO_PASSWORD) {
    return "Email or password is incorrect. Use the demo account below.";
  }
  return null;
}

function SignIn({ enter }: { enter: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  return (
    <>
      <LoginCard
        defaultEmail={DEMO_EMAIL}
        error={error}
        onForgotPassword={() => go("/reset")}
        onSubmit={(credentials) => {
          const problem = validateCredentials(credentials);
          setError(problem);
          if (problem) {
            return;
          }
          setSubmitting(true);
          window.setTimeout(enter, SIGN_IN_DELAY_MS);
        }}
        submitLabel={submitting ? "Signing in…" : "Sign In"}
        submitting={submitting}
      />
      <Card className="entry-screen__hint" variant="border-left-primary">
        <Text variant="small">
          Demo account: <strong>{DEMO_EMAIL}</strong> /{" "}
          <strong>{DEMO_PASSWORD}</strong>
        </Text>
        <div className="entry-screen__hint-actions">
          <Button
            leadingIcon={<AppIcon icon={Login01Icon} />}
            onClick={enter}
            variant="secondary"
          >
            Enter with demo account
          </Button>
          <Button
            leadingIcon={<AppIcon icon={UserAdd01Icon} />}
            onClick={() => go("/signup")}
            variant="no-border-text"
          >
            Request access
          </Button>
        </div>
      </Card>
    </>
  );
}

function ResetPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Enter the email address you sign in with.");
      return;
    }
    setError(null);
    setSent(true);
  };
  return (
    <Card title="Reset your password" variant="sign-in">
      {sent ? (
        <div className="entry-screen__form">
          <Text role="status" variant="body">
            If {email.trim()} has an account, a reset link is on its way. This
            demo doesn't send email.
          </Text>
          <Button
            leadingIcon={<AppIcon icon={ArrowLeft01Icon} />}
            onClick={() => go("/login")}
          >
            Back to sign in
          </Button>
        </div>
      ) : (
        <form className="entry-screen__form" noValidate onSubmit={submit}>
          <Text variant="body">
            Enter your email address and we'll send a reset link.
          </Text>
          <Input
            error={error}
            label="Email Address"
            onValueChange={setEmail}
            showLabel
            value={email}
            variant="email"
          />
          <Button leadingIcon={<AppIcon icon={MailSend01Icon} />} type="submit">
            Send reset link
          </Button>
          <Button
            leadingIcon={<AppIcon icon={ArrowLeft01Icon} />}
            onClick={() => go("/login")}
            variant="no-border-text"
          >
            Back to sign in
          </Button>
        </form>
      )}
    </Card>
  );
}

interface SignUpErrors {
  email?: string;
  name?: string;
  password?: string;
}

function RequestAccess() {
  const [values, setValues] = useState({ email: "", name: "", password: "" });
  const [errors, setErrors] = useState<SignUpErrors>({});
  const [sent, setSent] = useState(false);
  const set = (key: keyof typeof values) => (value: string) =>
    setValues((previous) => ({ ...previous, [key]: value }));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: SignUpErrors = {};
    if (!values.name.trim()) {
      next.name = "Enter your full name.";
    }
    if (!EMAIL_PATTERN.test(values.email.trim())) {
      next.email = "Enter a valid email address.";
    }
    if (values.password.length < 8) {
      next.password = "Use at least 8 characters.";
    }
    setErrors(next);
    if (Object.keys(next).length === 0) {
      setSent(true);
    }
  };
  if (sent) {
    return (
      <Card title="Request sent" variant="sign-in">
        <div className="entry-screen__form">
          <Text role="status" variant="body">
            Thanks, {values.name.trim()}. An administrator reviews new study
            workspaces within one working day.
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
        <Text variant="body">Request access to a study workspace.</Text>
        <Input
          autoComplete="name"
          error={errors.name}
          label="Full name"
          onValueChange={set("name")}
          placeholder="Enter your full name"
          showLabel
          value={values.name}
          variant="text-field"
        />
        <Input
          error={errors.email}
          label="Email Address"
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
          onValueChange={set("password")}
          placeholder="Choose a password"
          showLabel
          value={values.password}
          variant="password"
        />
        <Button leadingIcon={<AppIcon icon={UserAdd01Icon} />} type="submit">
          Request access
        </Button>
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
  let panel = <SignIn enter={enter} />;
  if (page === "/reset") {
    panel = <ResetPassword />;
  }
  if (page === "/signup") {
    panel = <RequestAccess />;
  }
  return (
    <main className="entry-screen">
      <div className="entry-screen__identity">
        <BrandLogo />
        <Text variant="lead">
          Scientific writing, LLM-assisted, fully traceable.
        </Text>
      </div>
      <section aria-label="Account" className="entry-screen__panel">
        {panel}
      </section>
      <Text className="entry-screen__footer" variant="small">
        Browsing the components?{" "}
        <Link href="#/kit">Open the component kit</Link>
      </Text>
    </main>
  );
}
