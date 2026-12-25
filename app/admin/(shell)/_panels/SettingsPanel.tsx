import { ChangePasswordForm } from "@/components/admin/ChangePasswordForm";
import { ScriptKey } from "@/components/admin/ScriptKey";
import { SiteSettingsPanel } from "@/components/admin/SiteSettingsPanel";
import { SitesPanel } from "@/components/admin/SitesPanel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** The site's settings, the password, the key for scripts, and the sites. */
export function SettingsPanel() {
  return (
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
  );
}
