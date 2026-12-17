import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { classify } from "./draft";

type Submission = { revision: number; text: string; key: string };
type Display = { message: string; failed?: Submission };
const empty = { message: "" };

async function dispatch(item: Submission): Promise<Display> {
  const failure = { message: "Submission failed", failed: item };
  try {
    const response = await fetch("/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": item.key },
      body: JSON.stringify({ text: item.text }),
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    if (response.status === 422) return { message: "Validation error" };
    if (response.status !== 200) return failure;
    const body = await response.json();
    if (body?.accepted !== true || Object.keys(body).length !== 1) return failure;
    return { message: "Confirmed: " + item.text };
  } catch {
    return failure;
  }
}

function EntryForm() {
  const [draft, setDraft] = useState("");
  const revision = useRef(0);
  const occupied = useRef(false);
  const [display, setDisplay] = useState<Display>(empty);
  const { count, text, eligible } = classify(draft);
  const pending = display.message === "Pending";
  const retry = display.failed?.revision === revision.current ? display.failed : undefined;

  function edit(value: string) {
    revision.current++;
    setDraft(value);
    if (!occupied.current) setDisplay(empty);
  }

  async function send(previous?: Submission) {
    if (occupied.current || !eligible || (previous && previous !== retry)) return;
    const item = previous ?? { revision: revision.current, key: crypto.randomUUID(), text };
    occupied.current = true;
    setDisplay({ message: "Pending" });
    const result = dispatch(item);
    await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    setDisplay(await result);
    occupied.current = false;
  }

  return (
    <main>
      <div className="mark"><span aria-hidden="true">◆</span> Pocket</div>
      <svg aria-hidden="true" viewBox="0 0 180 120" fill="none">
        <path d="M0 107C67 119 92 53 55 65C14 85 78 124 111 60" stroke="#337460" strokeDasharray="5 5"/>
        <path d="M69 42L164 12L132 88L109 63L95 77L94 56Z" fill="#afe0bd" stroke="#155947" strokeWidth="2" strokeLinejoin="round"/>
        <path d="M94 56L164 12L109 63L95 77Z" fill="#155947"/>
        <path d="M111 64L164 12L132 88Z" fill="#52aa82"/>
      </svg>
      <h1>New entry</h1>
      <p>Use 1–5 Unicode scalars. Spaces at either end are trimmed.</p>
      <form onSubmit={event => { event.preventDefault(); void send(); }}>
        <label htmlFor="draft">Draft <span aria-hidden="true" className={count > 5 ? "over" : ""}>{count} / 5</span></label>
        <input id="draft" autoComplete="off" spellCheck={false} value={draft}
          onChange={event => edit(event.target.value)} aria-invalid={count > 5}/>
        <div className="actions">
          <button type="submit" disabled={pending || !eligible}>Submit</button>
          {retry && <button type="button" onClick={() => void send(retry)}>Retry</button>}
        </div>
      </form>
      <output role="status">{display.message}</output>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<EntryForm />);
