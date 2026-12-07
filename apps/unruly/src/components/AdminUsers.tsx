"use client";
import { type FormEvent, useState, useTransition } from "react";
import {
  type AdminResult,
  addPerson,
  removePerson,
  setBlocked,
  setPassword,
  setRole,
} from "@/app/admin-actions";
import "./Pages.css";

/**
 * The Admin page: everyone with an account, and what an admin can do to
 * each — admin or not, blocked or not, a new password, deleted. Adding a
 * person here skips the email-domain rule, so an admin can let anyone in.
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
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    run(async () => {
      const result = await addPerson({
        email: String(data.get("email") ?? ""),
        name: String(data.get("name") ?? ""),
        password: String(data.get("password") ?? ""),
        role,
      });
      if (!result.error) {
        form.reset();
      }
      return result;
    });
  };
  return (
    <form
      aria-label="Add a person"
      className="panel admin__add"
      onSubmit={submit}
    >
      <h2 className="heading">Add a person</h2>
      <p className="hint">
        They sign in with this email and password. Give them the password
        yourself; they can't change it here yet.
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
        <label className="field">
          Password
          <input
            autoComplete="new-password"
            className="input input-primary"
            minLength={10}
            name="password"
            required
            type="password"
          />
        </label>
        <label className="field">
          Role
          <select
            className="input input-primary"
            onChange={(e) =>
              setNewRole(e.target.value === "admin" ? "admin" : "user")
            }
            value={role}
          >
            <option value="user">Author</option>
            <option value="admin">Admin</option>
          </select>
        </label>
      </div>
      <div className="actions actions--end">
        <button className="button button-primary" type="submit">
          Add person
        </button>
      </div>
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
  const [resetting, setResetting] = useState(false);
  const [password, setNewPassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  return (
    <tr data-blocked={person.banned || undefined}>
      <td>
        <strong>{person.name}</strong>
        {me ? <span className="hint"> (you)</span> : null}
        <div className="hint">{person.email}</div>
      </td>
      <td>
        <span
          className={`stamp ${person.role === "admin" ? "stamp--good" : ""}`}
        >
          {person.role === "admin" ? "Admin" : "Author"}
        </span>
        {person.banned ? (
          <span className="stamp stamp--warn admin__blocked">Blocked</span>
        ) : null}
      </td>
      <td className="table__date">{person.drafts}</td>
      <td className="table__date">{joined(person.createdAt)}</td>
      <td>
        {me ? (
          <span className="hint">Another admin manages your account.</span>
        ) : (
          <div className="actions actions--end">
            <button
              className="button button-teritiary button--small"
              onClick={() =>
                run(() =>
                  setRole(person.id, person.role === "admin" ? "user" : "admin")
                )
              }
              type="button"
            >
              {person.role === "admin" ? "Remove admin" : "Make admin"}
            </button>
            <button
              className="button button-teritiary button--small"
              onClick={() => run(() => setBlocked(person.id, !person.banned))}
              type="button"
            >
              {person.banned ? "Unblock" : "Block"}
            </button>
            {resetting ? (
              <form
                className="admin__inline"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    const result = await setPassword(person.id, password);
                    if (!result.error) {
                      setResetting(false);
                      setNewPassword("");
                    }
                    return result;
                  });
                }}
              >
                <input
                  aria-label={`New password for ${person.name}`}
                  autoComplete="new-password"
                  className="input input-primary"
                  minLength={10}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  required
                  type="password"
                  value={password}
                />
                <button
                  className="button button-primary button--small"
                  type="submit"
                >
                  Set
                </button>
              </form>
            ) : (
              <button
                className="button button-teritiary button--small"
                onClick={() => setResetting(true)}
                type="button"
              >
                New password
              </button>
            )}
            {deleting ? (
              <>
                <button
                  className="button button-danger button--small"
                  onClick={() => run(() => removePerson(person.id))}
                  type="button"
                >
                  Delete {person.name} and their drafts
                </button>
                <button
                  className="button button-teritiary button--small"
                  onClick={() => setDeleting(false)}
                  type="button"
                >
                  Keep
                </button>
              </>
            ) : (
              <button
                className="button button-teritiary button--small"
                onClick={() => setDeleting(true)}
                type="button"
              >
                Delete…
              </button>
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
  return (
    <main className="screen">
      <div className="screen__head">
        <h1 className="title">Admin</h1>
        <p className="hint">
          {people.length} {people.length === 1 ? "person" : "people"} · {admins}{" "}
          {admins === 1 ? "admin" : "admins"}
          {busy ? " · Saving…" : ""}
        </p>
      </div>
      {error ? (
        <p className="notice admin__error" role="alert">
          {error}
        </p>
      ) : null}
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Person</th>
            <th scope="col">Role</th>
            <th scope="col">Drafts</th>
            <th scope="col">Joined</th>
            <th scope="col">
              <span className="sr">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {people.map((person) => (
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
