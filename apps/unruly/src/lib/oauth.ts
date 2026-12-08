import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { oauthClient, oauthCode, oauthToken, user } from "@/db/schema";
import { appOrigin } from "./email";
import {
  hashOf,
  newSecret,
  pkceMatches,
  redirectAllowed,
  redirectMatches,
} from "./oauthRules";

/**
 * The Claude connector's sign-in: a small OAuth 2.1 server, so each person
 * connects their own Claude to their own account.
 *
 * 1. Claude registers itself (/api/oauth/register) with where to send the
 *    person back.
 * 2. The person signs in here and allows it (/oauth/authorize); Claude gets
 *    a one-time code, bound to its PKCE challenge.
 * 3. Claude swaps the code for an access token (an hour) and a refresh
 *    token (30 days) at /api/oauth/token, and calls /api/mcp with it.
 *
 * Public clients only (no client secret): PKCE is what proves the code was
 * Claude's. Every code and token is stored as a hash.
 */

const CODE_MS = 10 * 60 * 1000;
const ACCESS_SECONDS = 60 * 60;
const REFRESH_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_REDIRECTS = 10;

export class OAuthError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export const issuer = () => appOrigin();
export const mcpUrl = () => `${issuer()}/api/mcp`;

/** RFC 8414: where each step is, for Claude to find on its own. */
export const serverMetadata = () => ({
  authorization_endpoint: `${issuer()}/oauth/authorize`,
  code_challenge_methods_supported: ["S256"],
  grant_types_supported: ["authorization_code", "refresh_token"],
  issuer: issuer(),
  registration_endpoint: `${issuer()}/api/oauth/register`,
  response_types_supported: ["code"],
  scopes_supported: ["unruly"],
  token_endpoint: `${issuer()}/api/oauth/token`,
  token_endpoint_auth_methods_supported: ["none"],
});

/** RFC 9728: who signs people in for the connector. */
export const resourceMetadata = () => ({
  authorization_servers: [issuer()],
  bearer_methods_supported: ["header"],
  resource: mcpUrl(),
  resource_name: "Unruly Authors",
  scopes_supported: ["unruly"],
});

/** RFC 7591: an app registers itself. Returns what it registered. */
export const registerClient = async (body: unknown) => {
  const asked =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const uris = Array.isArray(asked.redirect_uris)
    ? asked.redirect_uris.filter((u): u is string => typeof u === "string")
    : [];
  if (!uris.length || uris.length > MAX_REDIRECTS) {
    throw new OAuthError(
      "invalid_redirect_uri",
      "Give between 1 and 10 redirect_uris."
    );
  }
  const bad = uris.find((u) => !redirectAllowed(u));
  if (bad) {
    throw new OAuthError(
      "invalid_redirect_uri",
      `Not allowed: ${bad}. Use https, or http on localhost.`
    );
  }
  const name =
    typeof asked.client_name === "string" && asked.client_name.trim()
      ? asked.client_name.trim().slice(0, 80)
      : "Claude";
  const id = crypto.randomUUID();
  await db().insert(oauthClient).values({ id, name, redirectUris: uris });
  return {
    client_id: id,
    client_id_issued_at: Math.floor(Date.now() / 1000),
    client_name: name,
    grant_types: ["authorization_code", "refresh_token"],
    redirect_uris: uris,
    response_types: ["code"],
    token_endpoint_auth_method: "none",
  };
};

export type ClientRow = typeof oauthClient.$inferSelect;

/** The app asking, if it is registered and may be sent back there. */
export const clientFor = async (
  clientId: string,
  redirectUri: string
): Promise<ClientRow> => {
  const [client] = await db()
    .select()
    .from(oauthClient)
    .where(eq(oauthClient.id, clientId));
  if (!client) {
    throw new OAuthError("invalid_client", "That app isn't registered.");
  }
  if (!redirectMatches(redirectUri, client.redirectUris)) {
    throw new OAuthError(
      "invalid_request",
      "That return address isn't the app's."
    );
  }
  return client;
};

/** The person allowed the app: a one-time code for it. */
export const issueCode = async (input: {
  challenge: string;
  clientId: string;
  redirectUri: string;
  userId: string;
}) => {
  const code = newSecret();
  await db()
    .insert(oauthCode)
    .values({
      ...input,
      expiresAt: new Date(Date.now() + CODE_MS),
      hash: await hashOf(code),
    });
  return code;
};

const issueTokens = async (clientId: string, userId: string) => {
  const access = newSecret();
  const refresh = newSecret();
  await db()
    .insert(oauthToken)
    .values([
      {
        clientId,
        expiresAt: new Date(Date.now() + ACCESS_SECONDS * 1000),
        hash: await hashOf(access),
        kind: "access",
        userId,
      },
      {
        clientId,
        expiresAt: new Date(Date.now() + REFRESH_MS),
        hash: await hashOf(refresh),
        kind: "refresh",
        userId,
      },
    ]);
  return {
    access_token: access,
    expires_in: ACCESS_SECONDS,
    refresh_token: refresh,
    scope: "unruly",
    token_type: "Bearer",
  };
};

const field = (form: URLSearchParams, name: string) => {
  const value = form.get(name);
  if (!value) {
    throw new OAuthError("invalid_request", `${name} is missing.`);
  }
  return value;
};

/** The token endpoint: a code, or a refresh token, for fresh tokens. */
export const exchange = async (form: URLSearchParams) => {
  const grant = form.get("grant_type");
  const clientId = field(form, "client_id");
  if (grant === "authorization_code") {
    const hash = await hashOf(field(form, "code"));
    // Taken as it is read: a code works once, even if two requests race.
    const [found] = await db()
      .delete(oauthCode)
      .where(eq(oauthCode.hash, hash))
      .returning();
    const fine =
      found &&
      found.clientId === clientId &&
      found.expiresAt > new Date() &&
      found.redirectUri === field(form, "redirect_uri") &&
      (await pkceMatches(field(form, "code_verifier"), found.challenge));
    if (!fine) {
      throw new OAuthError("invalid_grant", "That code doesn't work.");
    }
    return issueTokens(clientId, found.userId);
  }
  if (grant === "refresh_token") {
    const hash = await hashOf(field(form, "refresh_token"));
    // Each refresh token works once: the app gets a new pair each time.
    const [found] = await db()
      .delete(oauthToken)
      .where(and(eq(oauthToken.hash, hash), eq(oauthToken.kind, "refresh")))
      .returning();
    if (!found || found.clientId !== clientId || found.expiresAt < new Date()) {
      throw new OAuthError("invalid_grant", "Sign in again.");
    }
    return issueTokens(clientId, found.userId);
  }
  throw new OAuthError("unsupported_grant_type", "Use a code or a refresh.");
};

export interface TokenUser {
  clientId: string;
  email: string;
  id: string;
  name: string;
  role: string;
}

/** The person an access token is for, or null for a bad or old one. */
export const userForToken = async (
  token: string
): Promise<TokenUser | null> => {
  const hash = await hashOf(token);
  const [row] = await db()
    .select({
      banned: user.banned,
      clientId: oauthToken.clientId,
      email: user.email,
      id: user.id,
      name: user.name,
      role: user.role,
    })
    .from(oauthToken)
    .innerJoin(user, eq(user.id, oauthToken.userId))
    .where(
      and(
        eq(oauthToken.hash, hash),
        eq(oauthToken.kind, "access"),
        gt(oauthToken.expiresAt, new Date())
      )
    );
  if (!row || row.banned) {
    return null;
  }
  await db()
    .update(oauthToken)
    .set({ lastUsedAt: new Date() })
    .where(eq(oauthToken.hash, hash));
  const { banned: _banned, ...person } = row;
  return person;
};
