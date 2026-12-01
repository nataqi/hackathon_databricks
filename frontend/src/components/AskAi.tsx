import { useEffect, useState, type FormEvent } from "react";

type Query = {
  sql: string;
  description?: string;
  columns?: string[];
  rows?: (string | null)[][];
  limited?: boolean;
  resultUnavailable?: boolean;
  sqlOnly?: boolean;
};
type Answer = { text: string; queries: Query[] };
type Turn = { question: string; answer?: Answer; error?: string };
type GenieResponse = { chatId?: string; status?: string; answer?: Answer; error?: string };

const examples = [
  "How much do I spend on subscriptions?",
  "Which subscriptions have increased in price?",
  "Find alternatives to Netflix in Sweden.",
  "How can I cancel Spotify?",
];

function AnswerText({ text }: { text: string }) {
  // Render citations as React links and leave all other model output as text.
  const parts = text.split(/(\[[^\]\n]+\]\(https:\/\/[^\s)]+\)|https:\/\/[^\s<>()\]]+)/g);
  return <p className="ask-ai-text">{parts.map((part, i) => {
    const citation = /^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/.exec(part);
    const url = citation?.[2] ?? (part.startsWith("https://") ? part.replace(/[.,;!?]+$/, "") : "");
    if (!url) return part.replace(/^#{1,6}\s+/gm, "").replace(/\*\*/g, "");
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) return part;
      return <a key={i} href={parsed.href} target="_blank" rel="noopener noreferrer">{citation?.[1] ?? url}</a>;
    } catch {
      return part;
    }
  })}</p>;
}

function QueryResult({ query }: { query: Query }) {
  return (
    <div>
      {query.description && <p className="ask-ai-text">{query.description}</p>}
      {!query.sqlOnly && (query.rows?.length && query.columns?.length ? (
        <div className="ask-ai-table" tabIndex={0} role="region" aria-label="Query results">
          <table>
            <thead><tr>{query.columns.map((column, i) => <th key={i} scope="col">{column}</th>)}</tr></thead>
            <tbody>{query.rows.map((row, i) => (
              <tr key={i}>{row.map((cell, j) => <td key={j}>{cell ?? "—"}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="panel-note">{query.resultUnavailable ? "Query results are unavailable." : "The query returned no rows."}</p>)}
      {query.limited && <p className="panel-note">Showing a preview of the results.</p>}
      <details className="ask-ai-sql">
        <summary>Generated SQL</summary>
        <pre>{query.sql}</pre>
      </details>
    </div>
  );
}

export function AskAi({ active }: { active: boolean }) {
  const [user, setUser] = useState("");
  const [backend, setBackend] = useState("");
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [chatId, setChatId] = useState<string>();
  const [progress, setProgress] = useState("");

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    fetch("/api/genie", { signal: controller.signal }).then(async (response) => {
      if (response.ok) {
        const identity = await response.json();
        setUser(identity.user);
        setBackend(identity.backend);
      }
    }).catch(() => {});
    return () => controller.abort();
  }, [active]);

  async function ask(input: string) {
    const content = input.trim();
    if (!content || progress) return;
    setTurns([...turns, { question: content }]);
    setQuestion("");
    setProgress("Sending question…");
    const deadline = AbortSignal.timeout(180_000);
    let accepted = false;
    const finish = (result: Pick<Turn, "answer" | "error">) =>
      setTurns([...turns, { question: content, ...result }]);

    try {
      let response = await fetch("/api/genie", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: content, chatId }),
        signal: deadline,
      });
      let data: GenieResponse = await response.json().catch(() => ({}));
      if (!response.ok || !data.chatId) throw new Error(data.error ?? "Genie couldn’t start the question.");
      const currentChat = data.chatId;
      accepted = true;
      setChatId(currentChat);
      setProgress("Analyzing your question…");
      do {
        await new Promise((resolve) => window.setTimeout(resolve, 2200));
        response = await fetch(`/api/genie?chat=${encodeURIComponent(currentChat)}`, { signal: deadline });
        data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error ?? "Genie is temporarily unavailable.");
        if (data.error) {
          finish({ error: data.error });
          return;
        }
        if (data.status === "PENDING_WAREHOUSE") setProgress("Waiting for the SQL warehouse…");
        if (data.status === "EXECUTING_QUERY") setProgress("Querying the Gold tables…");
      } while (response.status === 202);
      finish({ answer: data.answer ?? { text: "", queries: [] } });
    } catch (error) {
      if (deadline.aborted) {
        setChatId(undefined);
        finish({ error: "Genie took too long to answer. Your next question starts a new conversation." });
      } else {
        if (accepted || (error instanceof Error && error.message.includes("expired"))) setChatId(undefined);
        finish({ error: error instanceof Error ? error.message : "Genie is temporarily unavailable." });
      }
    } finally {
      setProgress("");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question);
  }

  return (
    <section className="ask-ai" aria-labelledby="ask-ai-title">
      <div className="ask-ai-heading">
        <h2 id="ask-ai-title">Ask AI</h2>
        {turns.length > 0 && <button type="button" disabled={Boolean(progress)} onClick={() => {
          setTurns([]);
          setChatId(undefined);
          setQuestion("");
        }}>New chat</button>}
      </div>
      <p className="panel-note">{user && <>Signed in as {user}. </>}{backend === "genie-one" ? "Genie One" : "Genie"} uses the app’s service principal. Banking data is synthetic.</p>
      {turns.length === 0 && (
        <div className="ask-ai-examples" aria-label="Example questions">
          {examples.map((example) => <button key={example} type="button" disabled={Boolean(progress)} onClick={() => void ask(example)}>{example}</button>)}
        </div>
      )}
      <div className="ask-ai-turns" aria-label="Conversation">
        {turns.map((turn, i) => (
          <article key={i}>
            <p className="ask-ai-question">{turn.question}</p>
            {turn.error && <p role="alert">{turn.error}</p>}
            {turn.answer && (
              <div className="ask-ai-answer">
                {turn.answer.text && <AnswerText text={turn.answer.text} />}
                {turn.answer.queries.map((query, j) => <QueryResult key={j} query={query} />)}
                {!turn.answer.text && turn.answer.queries.length === 0 &&
                  <p>Genie returned an empty answer. Try rephrasing your question.</p>}
                <p className="panel-note">AI-generated. Verify prices and terms with the cited provider.</p>
              </div>
            )}
          </article>
        ))}
      </div>
      <p className="panel-note" role="status">{progress}</p>
      <form className="ask-ai-form" onSubmit={submit}>
        <label htmlFor="ask-ai-question">Your question</label>
        <div>
          <input id="ask-ai-question" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={1000} />
          <button type="submit" disabled={!question.trim() || Boolean(progress)}>Send</button>
        </div>
      </form>
    </section>
  );
}
