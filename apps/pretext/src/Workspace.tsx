import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowLeft01Icon";
import { lazy, Suspense, useState } from "react";
import { Dashboard, Login } from "./EntryScreens";
import { Button } from "./kit/Button";
import { Card } from "./kit/Card";
import { Skeleton } from "./kit/Skeleton";
import { Text } from "./kit/Text";
import { useToast } from "./kit/Toast";
import { go, projectPath, stages, useProjects, useRoute } from "./navigation";
import { Study } from "./Study";
import { AppHeader } from "./shell/AppHeader";
import { AppIcon } from "./shell/AppIcon";
import { Manual } from "./shell/Manual";

const Inspector = import.meta.env.DEV
  ? lazy(() =>
      import("@rolemodel/dev-overlay/react").then(({ DevOverlay }) => ({
        default: DevOverlay,
      }))
    )
  : null;

const KitPage = lazy(() =>
  import("./gallery/KitPage").then(({ KitPage: Page }) => ({ default: Page }))
);

const SESSION_KEY = "pretext-demo-session";
const ENTRY_AREAS = ["login", "signup", "reset"];

function readSession() {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === "open";
  } catch {
    return false;
  }
}

function writeSession(open: boolean) {
  try {
    if (open) {
      window.sessionStorage.setItem(SESSION_KEY, "open");
    } else {
      window.sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // The session lives in memory when storage is blocked.
  }
}

function NotFound({ message }: { message: string }) {
  return (
    <main className="shell-page">
      <Card title="Page not found" variant="border-left-warning">
        <Text variant="body">{message}</Text>
        <div className="shell-page__actions">
          <Button
            leadingIcon={<AppIcon icon={ArrowLeft01Icon} />}
            onClick={() => go("/dashboard")}
          >
            Back to projects
          </Button>
        </div>
      </Card>
    </main>
  );
}

export function Workspace() {
  const route = useRoute();
  const { projects } = useProjects();
  const { toast } = useToast();
  const [signed, setSigned] = useState(readSession);
  const [, area = "", encoded = "", step = ""] = route.split("/");
  const routeId = (() => {
    try {
      return decodeURIComponent(encoded);
    } catch {
      return encoded;
    }
  })();
  const project =
    area === "project" ? projects.find((p) => p.id === routeId) : undefined;
  const stage = stages.findIndex((s) => s[2] === step);

  const enter = () => {
    writeSession(true);
    setSigned(true);
    go(
      project && stage >= 0
        ? projectPath(project.id, stages[stage][2])
        : "/dashboard"
    );
    toast("Signed in as reviewer@example.test.");
  };

  const signOut = () => {
    writeSession(false);
    setSigned(false);
    go("/login");
    toast("You have signed out.");
  };

  const isKit = area === "kit";
  const isEntry = !(signed || isKit) || ENTRY_AREAS.includes(area);

  let content = (
    <NotFound message="That address doesn't match a screen in this demo." />
  );
  if (area === "dashboard") {
    content = <Dashboard />;
  } else if (area === "help") {
    content = <Manual />;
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
        message={`There is no project called “${routeId}”. It may have been deleted.`}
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
        <Login
          enter={enter}
          key={area}
          page={area === "signup" || area === "reset" ? `/${area}` : "/login"}
        />
      ) : (
        <div
          className={project ? "app-shell app-shell--workspace" : "app-shell"}
        >
          <AppHeader
            area={area}
            onSignOut={signOut}
            project={project ?? undefined}
            signedIn={signed}
          />
          {content}
        </div>
      )}
      {Inspector ? (
        <Suspense fallback={null}>
          <Inspector />
        </Suspense>
      ) : null}
    </>
  );
}
