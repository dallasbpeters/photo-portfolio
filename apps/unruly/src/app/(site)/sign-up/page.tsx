import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccountForm } from "@/components/AccountForm";
import { SITE_PICTURES } from "@/components/site/pictures";
import { auth } from "@/lib/auth";

export const metadata: Metadata = { title: "Make an account · Unruly Authors" };
export const dynamic = "force-dynamic";

const YOU_GET = [
  "The Wire every morning, every story stamped with who is making the claim.",
  "The Desk: three angles, a first draft, and checks before anything goes out.",
  "A LinkedIn preview of every post, and your own history of what went out.",
  "Nothing posted for you. You press Post, on LinkedIn.",
];

/** Signing up: what you get beside the form. Someone signed in goes on. */
export default async function SignUpPage() {
  const asked = await headers();
  const session = await auth().api.getSession({ headers: asked });
  if (session) {
    redirect("/wire");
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
            Use your work email. If your company isn't set up yet, ask your
            admin to add you.
          </p>
          <img
            alt=""
            className="signup__picture"
            height={768}
            src={SITE_PICTURES.hero}
            width={1024}
          />
        </div>
        <AccountForm className="signup__card" mode="up" />
      </section>
    </main>
  );
}
