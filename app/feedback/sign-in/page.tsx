import type { Metadata } from "next";
import { FeedbackSignIn } from "../../_routes/clientPages";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Sign in to leave feedback",
};

export default function Page() {
  return <FeedbackSignIn />;
}
