import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccountForm } from "@/components/AccountForm";
import { SITE_PICTURES } from "@/components/site/pictures";
import { auth, discordReady } from "@/lib/auth";

export const metadata: Metadata = { title: "Make an account · Unruly Authors" };
export const dynamic = "force-dynamic";

const YOU_GET = [
  "The Wire every morning, every story stamped with who is making the claim.",
  "The Desk: three angles, a first draft, and checks before anything goes out.",
  "A LinkedIn preview of every post, and your own history of what went out.",
  "Nothing posted for you. You press Post, on LinkedIn.",
];

/**
 * Signing up: what you get beside the form. An invite's link brings its
 * sign-up code and address (?code=&email=), filled in. Someone signed in
 * goes on, to /start when they come with a code to enter.
 */
export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; email?: string }>;
}) {
  const [asked, { code = "", email = "" }] = await Promise.all([
    headers(),
    searchParams,
  ]);
  const session = await auth().api.getSession({ headers: asked });
  if (session) {
    redirect(code ? `/start?code=${encodeURIComponent(code)}` : "/wire");
  }
  return (
    <main className="site__main">
      <section className="site__band signup">
        <div className="signup__words">
          <p className="site__eyebrow">Make an account</p>
          <h2 className="site__title">Start with tomorrow morning's Wire.</h2>
          <ul className="ticks">
            {YOU_GET.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="site__note">
            {code
              ? "You were invited to a team. Use the address the invite went to."
              : "You start your own team next, and invite the people who write with you. Invited? Use the code from your email."}
          </p>
          <img
            alt=""
            className="signup__picture"
            height={768}
            src={SITE_PICTURES.hero}
            width={1024}
          />
        </div>
        <AccountForm
          className="signup__card"
          code={code}
          discord={discordReady()}
          email={email}
          mode="up"
        />
      </section>
    </main>
  );
}
