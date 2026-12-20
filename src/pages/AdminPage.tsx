import "./AdminPage.css";
import { LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Route, Routes } from "react-router-dom";
import { Toaster, toast } from "sonner";
import { Admin, AdminGate } from "../components/Admin";
import { AdminThemeToggle } from "../components/admin/AdminThemeToggle";
import { AgentsPanel } from "../components/admin/AgentsPanel";
import { AssetLibrary } from "../components/admin/AssetLibrary";
import { BoardsPanel } from "../components/admin/BoardsPanel";
import { BrandKitsPanel } from "../components/admin/BrandKitsPanel";
import { ChangePasswordForm } from "../components/admin/ChangePasswordForm";
import { CollectionsPanel } from "../components/admin/CollectionsPanel";
import { CommentsPanel } from "../components/admin/CommentsPanel";
import { ConfirmProvider } from "../components/admin/ConfirmProvider";
import { FramesInventory } from "../components/admin/FramesInventory";
import { InvoicesPanel } from "../components/admin/InvoicesPanel";
import { LightroomPanel } from "../components/admin/LightroomPanel";
import { ModelsPanel } from "../components/admin/ModelsPanel";
import { NotificationBell } from "../components/admin/NotificationBell";
import { PagesPanel } from "../components/admin/PagesPanel";
import { PeoplePanel } from "../components/admin/PeoplePanel";
import { ProposalsPanel } from "../components/admin/ProposalsPanel";
import { RecipesPanel } from "../components/admin/RecipesPanel";
import { ResumesPanel } from "../components/admin/ResumesPanel";
import { ReviewsPanel } from "../components/admin/ReviewsPanel";
import { ScriptKey } from "../components/admin/ScriptKey";
import { SiteSettingsPanel } from "../components/admin/SiteSettingsPanel";
import { SitesPanel } from "../components/admin/SitesPanel";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { useNewVersion } from "../hooks/useNewVersion";
import posthog from "../lib/posthog";
import { clientAuthApi } from "../services/clientAuthService";
import { neonSignOut } from "../services/neonAuth";
import { authStorage } from "../services/portfolioService";
import { sharingApi, type UserRole } from "../services/sharingService";
import { useSiteSettings } from "../theme/SiteSettingsProvider";

/**
 * Publishes the fixed bar's height as --admin-bar-height, so anything that
 * sticks to the top of the window (a review's screenshot) stops below the
 * bar rather than under it. Measured, not a constant: the bar grows with the
 * notch inset and when its section links wrap.
 */
const measureBar = (bar: HTMLElement | null) => {
  if (!bar) {
    return;
  }
  const root = document.documentElement;
  const publish = () =>
    root.style.setProperty("--admin-bar-height", `${bar.offsetHeight}px`);
  publish();
  const observer = new ResizeObserver(publish);
  observer.observe(bar);
  return () => {
    observer.disconnect();
    root.style.removeProperty("--admin-bar-height");
  };
};

/**
 * The admin's sections, each at its own address.
 *
 * They used to be stacked on one page under the photo library, so organising
 * photographs meant scrolling past the moodboards and the site settings, and
 * the settings form sat permanently open underneath the work. Separate routes
 * mean each section is a place you go deliberately, and a link you can keep.
 */
const SECTIONS = [
  { end: true, label: "Photos", to: "/admin" },
  { end: false, label: "Library", to: "/admin/library" },
  { end: false, label: "Agents", to: "/admin/agents" },
  { end: false, label: "Canvas", to: "/admin/boards" },
  { end: false, label: "Recipes", to: "/admin/recipes" },
  { end: false, label: "Frames", to: "/admin/frames" },
  { end: false, label: "Collections", to: "/admin/collections" },
  { end: false, label: "Brand kits", to: "/admin/brand-kits" },
  { end: false, label: "Lightroom", to: "/admin/lightroom" },
  { end: false, label: "Pages", to: "/admin/pages" },
  { end: false, label: "Proposals", to: "/admin/proposals" },
  { end: false, label: "Resumes", to: "/admin/resumes" },
  { end: false, label: "Reviews", to: "/admin/reviews" },
  { end: false, label: "Comments", to: "/admin/comments" },
  { end: false, label: "Invoices", to: "/admin/invoices" },
  { end: false, label: "Models", to: "/admin/models" },
  { end: false, label: "People", to: "/admin/people" },
  { end: false, label: "Settings", to: "/admin/settings" },
];

const sectionClass = ({ isActive }: { isActive: boolean }) =>
  isActive
    ? "admin-page__section admin-page__section--current"
    : "admin-page__section";

export function AdminPage() {
  useNewVersion();
  const { settings } = useSiteSettings();
  // A token in storage is only a guess until the server confirms it. Until that
  // check lands, an unchecked token means "checking" rather than "signed in" —
  // otherwise a stale or forged value skips the login screen and leaves a page
  // that 401s on every call.
  const [authState, setAuthState] = useState<"checking" | "signedIn" | "out">(
    () => (authStorage.getToken() ? "checking" : "out")
  );
  const isAuthenticated = authState === "signedIn";
  // A member reaches only the boards shared with them, not the admin.
  const [role, setRole] = useState<UserRole>("admin");
  const isMember = isAuthenticated && role === "member";

  useEffect(() => {
    if (authState !== "checking") {
      return;
    }
    let cancelled = false;
    void sharingApi
      .me()
      .then((user) => {
        if (cancelled) {
          return;
        }
        posthog.identify(user.id, { email: user.email });
        setRole(user.role);
        setAuthState("signedIn");
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        // The stored token is no good — throw it away and ask for a real one.
        authStorage.setToken(null);
        setAuthState("out");
      });
    return () => {
      cancelled = true;
    };
  }, [authState]);

  const handleLogin = () => {
    const user = authStorage.getUser();
    if (user) {
      posthog.identify(user.id, { email: user.email });
      posthog.capture("admin_login_succeeded");
    }
    // Checked again, so a member lands on their boards, not the admin.
    setAuthState("checking");
  };

  const handleLogout = () => {
    posthog.capture("admin_logged_out");
    posthog.reset();
    authStorage.setToken(null);
    void neonSignOut();
    void clientAuthApi.signOut();
    setAuthState("out");
    toast.message("Signed out");
  };

  const showRail = isAuthenticated && !isMember;
  // Marked on the root: editors that open full screen, outside this page's
  // own markup, sit beside the rail rather than over it (AdminPage.css).
  useEffect(() => {
    document.documentElement.classList.toggle("admin-rail", showRail);
    return () => document.documentElement.classList.remove("admin-rail");
  }, [showRail]);

  if (authState === "checking") {
    return (
      <div className="page admin-page__checking">
        <p className="admin-page__checking-note">
          Something is taking a long time. Hunting for what that might be...
        </p>
      </div>
    );
  }

  return (
    <div
      className={
        showRail ? "page admin-page admin-page--rail" : "page admin-page"
      }
    >
      <Toaster position="top-center" theme="dark" />
      <nav className="hairline admin-page__bar" ref={measureBar}>
        <div className="row admin-page__bar-inner row--between">
          <h1 className="admin-page__title">{settings.shortName} Admin</h1>
          <div className="row admin-page__bar-actions">
            <Link className="quiet-link admin-page__back" to="/">
              Back to site
            </Link>
            <AdminThemeToggle />
            {isAuthenticated ? <NotificationBell /> : null}
            {isAuthenticated ? (
              <Button onClick={handleLogout} type="button" variant="ghost">
                <LogOut aria-hidden size={16} />
                Sign out
              </Button>
            ) : null}
          </div>
        </div>
      </nav>

      {/* Hidden until signed in: section links behind a login screen are an
          invitation to a page that will only bounce you back here. A rail
          down the left on a wide screen, a scrolling row on a narrow one. */}
      {showRail ? (
        <nav aria-label="Admin sections" className="admin-page__rail">
          {SECTIONS.map((section) => (
            <NavLink
              className={sectionClass}
              end={section.end}
              key={section.to}
              to={section.to}
            >
              {section.label}
            </NavLink>
          ))}
        </nav>
      ) : null}

      <main className="admin-page__main">
        <ConfirmProvider>
          <AdminGate isAuthenticated={isAuthenticated} onLogin={handleLogin}>
            {/* A client's place is their own page, never the admin. */}
            {isMember ? (
              <Navigate replace to="/shared" />
            ) : (
              <Routes>
                <Route element={<Admin />} index />
                <Route element={<BoardsPanel />} path="boards" />
                <Route element={<AssetLibrary />} path="library" />
                <Route element={<AgentsPanel />} path="agents" />
                <Route element={<RecipesPanel />} path="recipes" />
                <Route element={<FramesInventory />} path="frames" />
                <Route element={<CollectionsPanel />} path="collections" />
                <Route element={<BrandKitsPanel />} path="brand-kits" />
                <Route element={<LightroomPanel />} path="lightroom" />
                <Route element={<PagesPanel />} path="pages" />
                <Route element={<ModelsPanel />} path="models" />
                {/* Same component: it reads the slug and opens that page, so the
                  editor has an address you can link to and come back to. */}
                <Route element={<PagesPanel />} path="pages/:slug" />
                <Route element={<ProposalsPanel />} path="proposals" />
                <Route element={<ProposalsPanel />} path="proposals/:slug" />
                <Route element={<ResumesPanel />} path="resumes" />
                <Route element={<ResumesPanel />} path="resumes/:slug" />
                <Route element={<ReviewsPanel />} path="reviews" />
                <Route element={<CommentsPanel />} path="comments" />
                <Route element={<ReviewsPanel />} path="reviews/:slug" />
                <Route element={<InvoicesPanel />} path="invoices" />
                <Route
                  element={
                    <div className="admin-page__settings">
                      <div className="admin-page__settings-grid">
                        <SiteSettingsPanel />
                        <div className="stack stack--loose">
                          <Card>
                            <CardHeader>
                              <CardTitle>Password</CardTitle>
                            </CardHeader>
                            <CardContent>
                              <ChangePasswordForm />
                            </CardContent>
                          </Card>
                          <Card>
                            <CardHeader>
                              <CardTitle>Key for scripts</CardTitle>
                            </CardHeader>
                            <CardContent>
                              <ScriptKey />
                            </CardContent>
                          </Card>
                          <SitesPanel />
                        </div>
                      </div>
                    </div>
                  }
                  path="settings"
                />
                <Route element={<PeoplePanel />} path="people" />
              </Routes>
            )}
          </AdminGate>
        </ConfirmProvider>
      </main>
    </div>
  );
}
