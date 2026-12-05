import { type FormEvent, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createNote, listNotes, logIn, type Note, signUp } from "@/lib/api";

const field = "border-input bg-background w-full rounded-md border px-3 py-2 text-sm";

// Sign up or log in, then read and write your own notes. The backend decides what you can see: the list and
// each note are filtered to their owner on the server, and test/api.test.ts proves it.
export default function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem("token") ?? "");
  const [notes, setNotes] = useState<Note[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    sessionStorage.setItem("token", token);
    listNotes(token).then(setNotes, (e: Error) => setError(e.message));
  }, [token]);

  async function account(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // The button that submitted the form says which: its name="mode" value lands in the form data.
    const form = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    const mode = form.get("mode");
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setError("");
    try {
      const res = mode === "signup" ? await signUp({ name: email.split("@")[0], email, password }) : await logIn({ email, password });
      setToken(res.authToken);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    setError("");
    try {
      const note = await createNote(token, { title: String(form.get("title")), body: String(form.get("body")) });
      setNotes((n) => [note, ...n]);
      formEl.reset();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function logOut() {
    sessionStorage.removeItem("token");
    setToken("");
    setNotes([]);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Notes</h1>
        {token && <Button variant="outline" onClick={logOut}>Log out</Button>}
      </header>
      {error && <p role="alert" className="text-destructive text-sm">{error}</p>}

      {!token ? (
        <Card>
          <CardHeader>
            <CardTitle>Sign up or log in</CardTitle>
            <CardDescription>Passwords need at least 8 characters, with a letter and a digit.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-3" onSubmit={account}>
              <label className="flex flex-col gap-1 text-sm">Email<input className={field} name="email" type="email" required /></label>
              <label className="flex flex-col gap-1 text-sm">Password<input className={field} name="password" type="password" required /></label>
              <div className="flex gap-2">
                <Button type="submit" name="mode" value="login">Log in</Button>
                <Button type="submit" name="mode" value="signup" variant="outline">Sign up</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="pt-6">
              <form className="flex flex-col gap-3" onSubmit={add}>
                <label className="flex flex-col gap-1 text-sm">Title<input className={field} name="title" required /></label>
                <label className="flex flex-col gap-1 text-sm">Note<textarea className={field} name="body" rows={3} /></label>
                <Button type="submit" className="self-start">Add note</Button>
              </form>
            </CardContent>
          </Card>
          {notes.length === 0 ? (
            <p className="text-muted-foreground text-sm">No notes yet. Only you will see the ones you add.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {notes.map((n) => (
                <li key={n.id} className="rounded-md border p-4">
                  <p className="font-medium">{n.title}</p>
                  {n.body && <p className="text-muted-foreground mt-1 text-sm whitespace-pre-wrap">{n.body}</p>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
