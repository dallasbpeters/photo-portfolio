import { type FormEvent, useEffect, useRef, useState } from "react";
import { authClient } from "../auth";
import { Avatar } from "../kit/Avatar";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Input } from "../kit/Input";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { ProfilePictureField } from "./ProfilePictureField";
import { initialsOf } from "./profilePicture";
import "./Account.css";

/**
 * Account settings and Team & roles, both reached from the avatar menu
 * (Vin #48): the account tools live in one place, under the person's name.
 */
export function Account({ section }: { section: string }) {
  const { data, refetch } = authClient.useSession();
  const user = data?.user;
  const { toast } = useToast();
  const [name, setName] = useState(user?.name ?? "");
  const [image, setImage] = useState(user?.image ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const teamRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setName(user?.name ?? "");
    setImage(user?.image ?? "");
  }, [user?.name, user?.image]);

  useEffect(() => {
    if (section === "team") {
      teamRef.current?.scrollIntoView({ block: "start" });
    }
  }, [section]);

  if (!user) {
    return null;
  }
  const changed = name.trim() !== user.name || image !== (user.image ?? "");

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setProblem("Enter your full name.");
      return;
    }
    setBusy(true);
    setProblem("");
    try {
      const result = await authClient.updateUser({
        image: image || null,
        name: name.trim(),
      });
      if (result.error) {
        setProblem(result.error.message || "Couldn’t save your details.");
      } else {
        await refetch();
        toast("Your details are saved.");
      }
    } catch {
      setProblem("Couldn’t reach Pretext. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="account">
      <Text as="h1" variant="h1">
        Account settings
      </Text>
      <section aria-labelledby="account-profile" className="account__section">
        <Text as="h2" id="account-profile" variant="h4">
          Profile
        </Text>
        <form className="account__form" noValidate onSubmit={save}>
          <Input
            autoComplete="name"
            description="Shown in the header and to people on your projects."
            error={problem || undefined}
            label="Full name"
            onValueChange={setName}
            showLabel
            value={name}
            variant="text-field"
          />
          <Input
            description="Your sign-in email can’t be changed here."
            disabled
            label="Email Address"
            showLabel
            value={user.email}
            variant="email"
          />
          <ProfilePictureField image={image} name={name} onChange={setImage} />
          <div>
            <Button disabled={busy || !changed} type="submit">
              {busy ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </section>
      <section
        aria-labelledby="account-team"
        className="account__section"
        ref={teamRef}
      >
        <Text as="h2" id="account-team" variant="h4">
          Team &amp; roles
        </Text>
        <Text>
          People you add to a project appear here with their role. Owners manage
          members and can archive or delete a project, Editors work on every
          stage, and Viewers can read and comment.
        </Text>
        <Card>
          <div className="account__member">
            <Avatar
              alt={user.name}
              initials={initialsOf(user.name)}
              src={user.image || undefined}
            />
            <div className="account__member-name">
              <Text variant="body">{user.name} (you)</Text>
              <Text variant="small">{user.email}</Text>
            </div>
            <Badge icon={null} variant="info">
              Owner
            </Badge>
          </div>
        </Card>
      </section>
    </main>
  );
}
