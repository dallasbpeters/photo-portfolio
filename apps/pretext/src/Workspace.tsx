import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowLeft01Icon";
import { useDevMode } from "@rolemodel/dev-overlay/activation";
import {
  type ComponentType,
  lazy,
  type ReactElement,
  Suspense,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { authClient } from "./auth";
import { AccountPanel, Dashboard, Login } from "./EntryScreens";
import { Button } from "./kit/Button";
import { Skeleton } from "./kit/Skeleton";
import { Text } from "./kit/Text";
import { useToast } from "./kit/Toast";
import {
  createProjectStore,
  go,
  ProjectContext,
  projectPath,
  stages,
  useProjects,
  useRoute,
} from "./navigation";
import posthog from "./posthog";
import { Study } from "./Study";
import { Account } from "./shell/Account";
import { AppHeader } from "./shell/AppHeader";
import { AppIcon } from "./shell/AppIcon";
import { Manual } from "./shell/Manual";
import { SetupAssistant } from "./shell/SetupAssistant";
import { SetupDock } from "./shell/setup/SetupDock";

const Inspector = lazy(() =>
  import("@rolemodel/dev-overlay/react").then(({ DevOverlay }) => ({
    default: DevOverlay,
  }))
);

const KitPage = lazy(() =>
  import("./gallery/KitPage").then(({ KitPage: Page }) => ({ default: Page }))
);

/**
 * The sign-in animation on its own, filling the window: the docs site frames
 * it (components.dallaspeters.com, allowed by vercel.json's frame-ancestors).
 * It is the same animation the sign-in page shows to anyone, so it needs no
 * sign-in either.
 */
const ProcessSequence = lazy(() =>
  import("./kit/ProcessSequence").then(({ ProcessSequence: Sequence }) => ({
    default: Sequence,
  }))
);

/** The folder story (mess to manuscript), framed by the docs site the same way. */
const ManuscriptFolder = lazy(() =>
  import("./kit/ManuscriptFolder").then(({ ManuscriptFolder: Folder }) => ({
    default: Folder,
  }))
);

/** The sign-in animation shown on the sign-in page, framed the same way. */
const ManuscriptLines = lazy(() =>
  import("./kit/ManuscriptLines").then(({ ManuscriptLines: Lines }) => ({
    default: Lines,
  }))
);

/** Pages that are one animation filling the window, no sign-in needed. */
const EMBEDS: Record<string, ComponentType> = {
  "manuscript-folder": ManuscriptFolder,
  "manuscript-lines": ManuscriptLines,
  process: ProcessSequence,
};

/**
 * The sign-in and request-access cards on their own, for the brand guide to
 * frame: no session check, so they look the same signed in or not.
 */
const SCREEN_EMBEDS: Record<string, string> = {
  "login-screen": "/login",
  "signup-screen": "/signup",
};

/** A page that is one frameable piece (a card or an animation), if any. */
function embedFor(area: string): ReactElement | null {
  const screen = SCREEN_EMBEDS[area];
  if (screen) {
    return <AccountPanel page={screen} />;
  }
  const Embed = EMBEDS[area];
  if (!Embed) {
    return null;
  }
  return (
    <main className="process-embed">
      <Suspense fallback={null}>
        <Embed />
      </Suspense>
    </main>
  );
}

const ENTRY_AREAS = ["login", "signed-out", "signup", "reset", "contact"];

/** Entry pages that send someone already signed in to the dashboard. */
const SIGN_IN_AREAS = new Set(["login", "signed-out"]);

/**
 * The error page. It names what happened, the likely cause, that work is
 * safe, and the way back, so a stale link is never a dead end.
 */
function NotFound({ cause, title }: { cause: string; title: string }) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} – Pretext`;
    return () => {
      document.title = previous;
    };
  }, [title]);
  return (
    <main className="shell-page shell-page--error">
      <Text variant="h1">{title}</Text>
      <Text variant="body">{cause}</Text>
      <Text variant="body">Your projects and drafts are saved.</Text>
      <div className="shell-page__actions">
        <Button onClick={() => go("/dashboard")}>Back to your projects</Button>
        {window.history.length > 1 ? (
          <Button
            leadingIcon={<AppIcon icon={ArrowLeft01Icon} />}
            onClick={() => window.history.back()}
            variant="ghost"
          >
            Go back
          </Button>
        ) : null}
      </div>
    </main>
  );
}

/** Screens that need nothing from the route but their name. */
const PAGES: Record<string, (() => ReactElement) | undefined> = {
  dashboard: () => <Dashboard />,
  setup: () => <SetupAssistant />,
};

export function Workspace() {
  const session = authClient.useSession();
  const accountId = session.data?.user.id ?? "";
  const store = useMemo(() => createProjectStore(accountId), [accountId]);
  return (
    <ProjectContext.Provider value={store}>
      <WorkspaceContent sessionState={session} />
    </ProjectContext.Provider>
  );
}

function decodeProjectId(encoded: string) {
  try {
    return decodeURIComponent(encoded);
  } catch {
    return encoded;
  }
}

async function signOut(toast: (message: string) => void) {
  try {
    const result = await authClient.signOut();
    if (result.error) {
      toast("Couldn’t sign out. Try again.");
      return;
    }
  } catch {
    toast("Couldn’t reach Pretext. Try signing out again.");
    return;
  }
  posthog.reset();
  go("/signed-out");
  toast("You have signed out.");
}

function WorkspaceContent({
  sessionState,
}: {
  sessionState: ReturnType<typeof authClient.useSession>;
}) {
  const { enabled: inspectorEnabled } = useDevMode();
  const route = useRoute();
  const { projects } = useProjects();
  const { toast } = useToast();
  const { data: session, isPending, refetch } = sessionState;
  const identifiedUserId = useRef<string | undefined>(undefined);
  const user = session?.user;

  useEffect(() => {
    if (!user?.id) {
      return;
    }

    if (identifiedUserId.current && identifiedUserId.current !== user.id) {
      posthog.reset();
    }

    posthog.identify(user.id, {
      email: user.email,
      name: user.name,
    });
    identifiedUserId.current = user.id;
  }, [user?.email, user?.id, user?.name]);

  const signed = Boolean(user);
  const [, requestedArea = "", encoded = "", step = ""] = route.split("/");
  const area =
    signed && SIGN_IN_AREAS.has(requestedArea) ? "dashboard" : requestedArea;
  const routeId = decodeProjectId(encoded);
  const project =
    area === "project" ? projects.find((p) => p.id === routeId) : undefined;
  const stage = stages.findIndex((s) => s[2] === step);

  const enter = () => {
    void refetch();
    go(
      project && stage >= 0
        ? projectPath(project.id, stages[stage][2])
        : "/dashboard"
    );
    toast("You’re signed in.");
  };

  const isKit = area === "kit";
  const entryPage = ENTRY_AREAS.includes(area) ? `/${area}` : null;
  // The kit shows Pretext's components, which are under NDA: signed in only.
  const isEntry = !signed || entryPage;

  const embed = embedFor(area);
  if (embed) {
    return embed;
  }

  if (isPending && !entryPage) {
    return (
      <main aria-busy="true" className="shell-page">
        <Skeleton height={32} width="40%" />
      </main>
    );
  }

  let content = (
    <NotFound
      cause="The address may be mistyped, or the page may have moved."
      title="Page not found"
    />
  );
  const page = PAGES[area];
  if (page) {
    content = page();
  } else if (area === "account") {
    content = <Account key={encoded} section={encoded} />;
  } else if (area === "help") {
    content = <Manual chapter={encoded} key={encoded} />;
  } else if (isKit) {
    content = (
      <Suspense
        fallback={
          <main className="shell-page">
            <Skeleton height={32} width="40%" />
            <Skeleton height={16} />
            <Skeleton height={16} width="80%" />
          </main>
        }
      >
        <KitPage />
      </Suspense>
    );
  } else if (area === "project" && !project) {
    content = (
      <NotFound
        cause={`There is no project called “${routeId}” that you can open. It may have been deleted, or you may not have access to it.`}
        title="Project not available"
      />
    );
  } else if (project) {
    content = (
      <div className="app-shell__workspace">
        <Study
          key={project.id}
          project={project.id}
          stage={Math.max(stage, 0)}
        />
      </div>
    );
  }

  return (
    <>
      {isEntry ? (
        <Login enter={enter} key={area} page={entryPage ?? "/login"} />
      ) : (
        <div
          className={project ? "app-shell app-shell--workspace" : "app-shell"}
          key={session?.user.id}
        >
          <AppHeader
            area={area}
            onSignOut={() => void signOut(toast)}
            project={project}
            user={session?.user}
          />
          {content}
          <SetupDock />
        </div>
      )}
      {inspectorEnabled ? (
        <Suspense fallback={null}>
          <Inspector />
        </Suspense>
      ) : null}
    </>
  );
}
