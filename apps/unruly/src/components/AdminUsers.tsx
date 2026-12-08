"use client";
import { type SubmitEvent, useState, useTransition } from "react";
import {
  type AdminResult,
  addPerson,
  removePerson,
  renamePerson,
  sendPasswordLink,
  setBlocked,
  setRole,
} from "@/app/admin-actions";
import "./Pages.css";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";

import { Select } from "@/components/kit/Select";

/**
 * The Admin page: everyone with an account, and what an admin can do to
 * each — rename, admin or not, blocked or not, a password link, deleted.
 * Adding a person here skips the email-domain rule, so an admin can let
 * anyone in; they get an email with a link to set their own password.
 */

export interface Person {
  banned: boolean;
  createdAt: string;
  drafts: number;
  email: string;
  id: string;
  name: string;
  role: "admin" | "user";
}

const joined = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));

function AddPerson({
  run,
}: {
  run: (job: () => Promise<AdminResult>) => void;
}) {
  const [role, setNewRole] = useState<"admin" | "user">("user");
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    run(async () => {
      const result = await addPerson({
        email: String(data.get("email") ?? ""),
        name: String(data.get("name") ?? ""),
        role,
      });
      if (!result.error) {
        form.reset();
      }
      return result;
    });
  };
  return (
    <Card title="Add a person" variant="plain">
      <form
        aria-label="Add a person"
        className="panel admin__add"
        id="add-person"
        onSubmit={submit}
      >
        <p className="hint">
          They get an email with a link to set their own password. The link
          works for 3 days.
        </p>
        <div className="panel__row">
          <label className="field">
            Name
            <input className="input input-primary" name="name" required />
          </label>
          <label className="field">
            Email
            <input
              className="input input-primary"
              name="email"
              required
              type="email"
            />
          </label>
          <div className="field">
            <span>Role</span>
            <Select
              label="Role"
              onChange={(next) =>
                setNewRole(next === "admin" ? "admin" : "user")
              }
              options={[
                { label: "Author", value: "user" },
                { label: "Admin", value: "admin" },
              ]}
              value={role}
            />
          </div>
        </div>
        <div className="actions actions--end">
          <Button type="submit" variant="primary">
            Add and send invite
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** The name, and a box to change it in place. */
function PersonName({
  person,
  run,
}: {
  person: Person;
  run: (job: () => Promise<AdminResult>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(person.name);
  if (!editing) {
    return (
      <Button
        aria-label={`Rename ${person.name}`}
        className="admin__name"
        onClick={() => setEditing(true)}
        size="small"
        variant="ghost"
      >
        {person.name}
      </Button>
    );
  }
  return (
    <form
      className="admin__inline"
      onSubmit={(e) => {
        e.preventDefault();
        setEditing(false);
        run(() => renamePerson(person.id, name));
      }}
    >
      <input
        aria-label={`New name for ${person.name}`}
        className="input input-primary"
        onChange={(e) => setName(e.target.value)}
        required
        value={name}
      />
      <Button size="small" type="submit" variant="primary">
        Save
      </Button>
    </form>
  );
}

function PersonRow({
  me,
  person,
  run,
}: {
  me: boolean;
  person: Person;
  run: (job: () => Promise<AdminResult>) => void;
}) {
  const [linked, setLinked] = useState(false);
  const [deleting, setDeleting] = useState(false);
  return (
    <tr data-blocked={person.banned || undefined}>
      <td>
        <span className="table-primary__stack">
          <span>
            <PersonName person={person} run={run} />
            {me ? <span className="hint"> (you)</span> : null}
          </span>
          <small>{person.email}</small>
        </span>
      </td>
      <td>
        <span className="table-primary__tag">
          {person.role === "admin" ? "Admin" : "Author"}
        </span>
      </td>
      <td>
        {person.banned ? (
          <span className="table-primary__tag">Blocked</span>
        ) : (
          <span className="hint">Active</span>
        )}
      </td>
      <td className="admin__number">{person.drafts}</td>
      <td className="admin__number">{joined(person.createdAt)}</td>
      <td>
        {me ? (
          <span className="hint">Another admin manages your account.</span>
        ) : (
          <div className="actions actions--end">
            <Button
              onClick={() =>
                run(() =>
                  setRole(person.id, person.role === "admin" ? "user" : "admin")
                )
              }
              size="small"
              type="button"
              variant="teritiary"
            >
              {person.role === "admin" ? "Remove admin" : "Make admin"}
            </Button>
            <Button
              onClick={() => run(() => setBlocked(person.id, !person.banned))}
              size="small"
              type="button"
              variant="teritiary"
            >
              {person.banned ? "Unblock" : "Block"}
            </Button>
            <Button
              onClick={() => {
                setLinked(true);
                run(() => sendPasswordLink(person.id));
              }}
              size="small"
              type="button"
              variant="teritiary"
            >
              {linked ? "Link sent" : "Send password link"}
            </Button>
            {deleting ? (
              <>
                <Button
                  onClick={() => run(() => removePerson(person.id))}
                  size="small"
                  type="button"
                  variant="danger"
                >
                  Delete {person.name} and their drafts
                </Button>
                <Button
                  onClick={() => setDeleting(false)}
                  size="small"
                  type="button"
                  variant="teritiary"
                >
                  Keep
                </Button>
              </>
            ) : (
              <Button
                onClick={() => setDeleting(true)}
                size="small"
                type="button"
                variant="teritiary"
              >
                Delete…
              </Button>
            )}
          </div>
        )}
      </td>
    </tr>
  );
}

export function AdminUsers({
  meId,
  people,
}: {
  meId: string;
  people: Person[];
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const run = (job: () => Promise<AdminResult>) =>
    start(async () => {
      const result = await job();
      setError(result.error);
    });
  const admins = people.filter((p) => p.role === "admin").length;
  const [find, setFind] = useState("");
  const shown = find.trim()
    ? people.filter((p) =>
        `${p.name} ${p.email}`.toLowerCase().includes(find.trim().toLowerCase())
      )
    : people;
  return (
    <main className="screen">
      <div className="screen__head">
        <h1 className="title">People</h1>
        <p className="hint">
          {people.length} {people.length === 1 ? "person" : "people"} · {admins}{" "}
          {admins === 1 ? "admin" : "admins"}
          {busy ? " · Saving…" : ""}
        </p>
      </div>
      {error ? <Alert variant="danger">{error}</Alert> : null}
      <input
        aria-label="Find a person"
        className="input input-primary admin__find"
        onChange={(e) => setFind(e.target.value)}
        placeholder="Find by name or email"
        type="search"
        value={find}
      />
      <table className="table-primary admin__people">
        <thead>
          <tr>
            <th scope="col">Person</th>
            <th scope="col">Role</th>
            <th scope="col">Status</th>
            <th scope="col">Drafts</th>
            <th scope="col">Joined</th>
            <th scope="col">
              <span className="sr">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((person) => (
            <PersonRow
              key={person.id}
              me={person.id === meId}
              person={person}
              run={run}
            />
          ))}
        </tbody>
      </table>
      <AddPerson run={run} />
    </main>
  );
}
