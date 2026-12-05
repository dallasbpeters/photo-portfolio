import type { AssetStatus } from "./assetLibrary.js";

/**
 * The client portal (api/_lib/clientPortal.ts): collections shared with a
 * signed-in client, who comments on each asset, approves it or asks for
 * changes, and may add files of their own.
 */

/** A client a collection is shared with, as the admin sees them. */
export interface CollectionClient {
  canUpload: boolean;
  email: string;
  userId: string;
}

/** One file in a shared collection, as the client sees it. */
export interface PortalAsset {
  height: number | null;
  id: string;
  kind: "image" | "video";
  /** Comment threads still open on it. */
  openComments: number;
  status: AssetStatus;
  title: string | null;
  url: string;
  width: number | null;
}

/** A collection shared with the signed-in client. */
export interface PortalCollection {
  assets: PortalAsset[];
  canUpload: boolean;
  description: string | null;
  id: string;
  name: string;
}

/** What a client decides about one asset. */
export type PortalDecision = "approve" | "changes";

/** The tag an asset carries while a client's changes are waiting. */
export const CHANGES_TAG = "changes requested";

/** Where a client's own uploads are kept in the blob store. */
export const CLIENT_UPLOAD_PREFIX = "client-uploads";
