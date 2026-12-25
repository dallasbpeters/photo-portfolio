import type { Metadata } from "next";
import Link from "next/link";
import { RouteNotice } from "../components/route/RouteNotice";
import "./not-found.css";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <RouteNotice
      actions={
        <Link className="not-found__home" href="/">
          Back to the gallery
        </Link>
      }
      text="This page may have been moved, renamed, or not published yet."
      title="Page not found"
    />
  );
}
