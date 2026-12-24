import { dayWord } from "@/lib/relative-time";
import type { PastActivities } from "@/server/activities/service";

/** For the host, afterwards: how the polls went and what people wanted to know (D-083). */
export function AskedInCall({ days, today }: { days: PastActivities[]; today: Date }) {
  if (days.length === 0) return null;
  return (
    <section aria-labelledby="asked-h" className="max-w-2xl">
      <h2 id="asked-h" className="text-lg font-semibold tracking-tight">
        Polls and questions
      </h2>
      {days.map((d, i) => (
        <details key={d.day} open={i === 0} className="mt-2">
          <summary className="min-h-11 cursor-pointer py-2.5 font-medium">
            {dayWord(new Date(`${d.day}T12:00:00Z`), today, "UTC")}
          </summary>
          <div className="space-y-6 pb-3">
            {d.polls.map((p) => (
              <div key={p.id}>
                <h3 className="font-semibold wrap-anywhere">{p.question}</h3>
                <p className="text-sm text-text-2">
                  {p.answered} {p.answered === 1 ? "answer" : "answers"}
                </p>
                <ul className="mt-2 space-y-2">
                  {p.options.map((o, at) => {
                    const n = p.counts?.[at] ?? 0;
                    const share = p.answered ? Math.round((n / p.answered) * 100) : 0;
                    return (
                      <li key={at}>
                        <p className="flex gap-3">
                          <span className="flex-1 wrap-anywhere">
                            {o}
                            {p.correct?.includes(at) ? (
                              <span className="font-medium text-success"> (right)</span>
                            ) : null}
                          </span>
                          <span className="text-text-2 tabular-nums">
                            {n}, {share}%
                          </span>
                        </p>
                        <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-border-subtle">
                          <div
                            className="h-2 rounded-full bg-accent"
                            style={{ width: `${share}%` }}
                          />
                        </div>
                        {p.names?.[at]?.length ? (
                          <p className="mt-1 text-sm wrap-anywhere text-text-2">
                            {p.names[at].join(", ")}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {d.questions.length > 0 ? (
              <ul className="space-y-3">
                {d.questions.map((q) => (
                  <li key={q.id}>
                    <p className="wrap-anywhere">{q.text}</p>
                    <p className="text-sm text-text-2">
                      {q.by}
                      {q.votes ? `, ${q.votes} ${q.votes === 1 ? "vote" : "votes"}` : ""}
                      {q.answered ? ", answered" : ", not answered"}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </details>
      ))}
    </section>
  );
}
