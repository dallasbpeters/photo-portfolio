"use client";

import dynamic from "next/dynamic";

const AdminExperience = dynamic(
  () => import("../../_components/AdminExperience"),
  { ssr: false }
);

export const dynamicParams = true;

export default function AdminRoute() {
  return <AdminExperience />;
}
