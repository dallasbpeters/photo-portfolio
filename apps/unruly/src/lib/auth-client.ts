"use client";
import { createAuthClient } from "better-auth/react";

/** Sign-in from the browser: the same origin as the app. */
export const authClient = createAuthClient();
