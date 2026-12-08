import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Consent } from "@/components/connector/Consent";
import { KitLogo } from "@/components/kit/KitLogo";
import { auth } from "@/lib/auth";
import { clientFor, OAuthError } from "@/lib/oauth";

export const metadata: Metadata = { title: "Connect Claude · Unruly Authors" };
export const dynamic = "force-dynamic";

type Asked = Record<string, string | undefined>;

/**
 * Step 2 of the connector's sign-in: the person, signed in, allows the app
 * (Claude) to use their account. A wrong app or return address is shown
 * here, never sent anywhere; a bad request from a known app goes back to
 * it with the error, as OAuth says.
 */
export default async function AuthorizePage({
  searchParams,
}: {
  searchParams: Promise<Asked>;
}) {
  const asked = await searchParams;
  const logo = <KitLogo className="sign-in__logo" />;
  const clientId = asked.client_id ?? "";
  const redirectUri = asked.redirect_uri ?? "";
  let client: Awaited<ReturnType<typeof clientFor>>;
  try {
    client = await clientFor(clientId, redirectUri);
  } catch (e) {
    return (
      <Consent
        logo={logo}
        problem={
          e instanceof OAuthError
            ? `${e.message} Start again from Claude.`
            : "Something went wrong. Start again from Claude."
        }
      />
    );
  }
  const state = asked.state ?? null;
  const challenge = asked.code_challenge ?? "";
  if (
    asked.response_type !== "code" ||
    !challenge ||
    asked.code_challenge_method !== "S256"
  ) {
    const url = new URL(redirectUri);
    url.searchParams.set("error", "invalid_request");
    url.searchParams.set(
      "error_description",
      "Use response_type=code with an S256 code_challenge."
    );
    if (state) {
      url.searchParams.set("state", state);
    }
    redirect(url.toString());
  }
  const session = await auth().api.getSession({ headers: await headers() });
  if (!session) {
    const here = `/oauth/authorize?${new URLSearchParams(
      Object.entries(asked).filter(
        (pair): pair is [string, string] => typeof pair[1] === "string"
      )
    ).toString()}`;
    redirect(`/sign-in?next=${encodeURIComponent(here)}`);
  }
  return (
    <Consent
      app={client.name}
      asked={{ challenge, clientId, redirectUri, state }}
      email={session.user.email}
      logo={logo}
    />
  );
}
