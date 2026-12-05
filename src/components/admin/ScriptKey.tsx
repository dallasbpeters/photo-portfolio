import { Download } from "lucide-react";
import { authStorage } from "../../services/portfolioService";
import { Button } from "../ui/button";

/**
 * Your sign-in as a file, for scripts on this computer that act as you (the
 * film project's `npm run publish`, which uploads rendered films to the
 * kit). The script looks for it in Downloads. It lasts as long as this
 * sign-in does, a week; download it again when the script says so.
 */
export function ScriptKey() {
  const download = () => {
    const token = authStorage.getToken();
    if (!token) {
      return;
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([token], { type: "text/plain" }));
    link.download = "publish-token.txt";
    link.click();
    URL.revokeObjectURL(link.href);
  };
  return (
    <div>
      <p className="admin-page__note">
        For scripts on this computer that act as you, like publishing rendered
        films. It works for a week. Keep it private.
      </p>
      <Button onClick={download} size="sm" type="button" variant="outline">
        <Download aria-hidden size={14} /> Download key for scripts
      </Button>
    </div>
  );
}
