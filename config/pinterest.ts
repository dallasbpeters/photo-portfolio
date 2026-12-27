/**
 * Pinterest API v5: the admin connects their own account once (OAuth), and
 * the board panel lists every board and pin, secret ones included.
 *
 * The app is made at developers.pinterest.com; its id and secret live in
 * Doppler (PINTEREST_CLIENT_ID, PINTEREST_CLIENT_SECRET). The redirect URI
 * must be registered there exactly as it is here.
 */

import { bootstrapEnv } from "../api/_lib/bootstrapEnv.ts";

// Read at module load, which can come before db.ts loads the env files.
bootstrapEnv();

export const PINTEREST_CLIENT_ID =
  process.env.PINTEREST_CLIENT_ID?.trim() ?? "";
export const PINTEREST_CLIENT_SECRET =
  process.env.PINTEREST_CLIENT_SECRET?.trim() ?? "";
export const PINTEREST_REDIRECT_URI =
  process.env.PINTEREST_REDIRECT_URI?.trim() ||
  "https://www.dallaspeters.com/api/pinterest/callback";

export const PINTEREST_AUTHORIZE_URL = "https://www.pinterest.com/oauth/";
export const PINTEREST_API = "https://api.pinterest.com/v5";

/** Reading only: boards and pins, secret ones too, and who is connected. */
export const PINTEREST_SCOPES = [
  "boards:read",
  "boards:read_secret",
  "pins:read",
  "pins:read_secret",
  "user_accounts:read",
].join(",");

export const isPinterestConfigured = (): boolean =>
  Boolean(PINTEREST_CLIENT_ID && PINTEREST_CLIENT_SECRET);
