import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import { useNavigate, useParams } from "@/lib/nextRouterCompat";
import { useTrainingWatch } from "../../boards/hooks/useTrainingWatch";
import { BoardEditor } from "../../components/admin/BoardEditor";
import { ConfirmProvider } from "../../components/admin/ConfirmProvider";
import { useNewVersion } from "../../hooks/useNewVersion";
import { authStorage } from "../../services/portfolioService";

/**
 * A board on its own route, so the work survives a reload.
 *
 * The editor autosaves, but a board held only in the admin's local state would
 * still be lost on refresh — and worse, the browser's back button would leave
 * the whole admin rather than the board. A URL fixes both, and makes a board
 * something you can bookmark and come back to.
 */
export function BoardPage() {
  useNewVersion();
  const { boardId } = useParams<{ boardId: string }>();
  const navigate = useNavigate();
  const [isAuthenticated] = useState(() => Boolean(authStorage.getToken()));

  /*
   * Collects a training that finished while this board was open.
   *
   * This is the screen a training is started from, so it is the screen most
   * likely to be open when one lands. It used to be the Models panel's job
   * alone, which meant the ordinary path — train from a board, stay on the
   * board — never collected anything at all.
   */
  useTrainingWatch(isAuthenticated);

  useEffect(() => {
    // Signing in happens on the admin route; there is no board to show without
    // it, and the API would refuse the request anyway.
    if (!isAuthenticated) {
      navigate("/admin", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  if (!(isAuthenticated && boardId)) {
    return null;
  }

  return (
    <ConfirmProvider>
      <Toaster position="top-center" theme="dark" />
      {/* Keyed, so jumping to another board starts it fresh. */}
      <BoardEditor
        boardId={boardId}
        key={boardId}
        onClose={() => navigate("/admin")}
      />
    </ConfirmProvider>
  );
}
