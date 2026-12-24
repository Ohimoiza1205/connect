import { answerText, isRight, rightAnswer, type Answers, type Parts, type Quiz } from "@/lib/quiz";
import type { Rubric } from "@/lib/rubric";

/** A quiz that was answered. With `parts`, also what was right and what it earned (D-081). */
export function QuizResult({
  quiz,
  answers,
  parts,
}: {
  quiz: Quiz;
  answers: Answers;
  parts: Parts | null;
}) {
  return (
    <ol className="space-y-5" aria-label="Your answers">
      {quiz.questions.map((q, i) => {
        const a = answers[q.id];
        const earned = parts?.[q.id];
        const said = answerText(q, a);
        const right = isRight(q, a);
        return (
          <li key={q.id}>
            <div className="flex items-baseline justify-between gap-4">
              <p className="font-medium wrap-anywhere whitespace-pre-wrap">
                {i + 1}. {q.text}
              </p>
              {parts ? (
                <span
                  className={`shrink-0 tabular-nums ${earned === undefined ? "text-text-2" : earned === q.points ? "font-medium text-success" : earned === 0 ? "font-medium text-danger" : "font-medium"}`}
                >
                  {earned === undefined ? "Not marked yet" : `${earned} of ${q.points}`}
                </span>
              ) : null}
            </div>
            <p className={`mt-1 wrap-anywhere whitespace-pre-wrap ${said ? "" : "text-text-2"}`}>
              {said || "No answer"}
            </p>
            {parts && right === false && rightAnswer(q) ? (
              <p className="mt-1 text-text-2">Right answer: {rightAnswer(q)}</p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** What counts for the grade, and, once it is given, which level was reached. */
export function RubricTable({ rubric, parts }: { rubric: Rubric; parts?: Parts | null }) {
  return (
    <section aria-label="What counts" className="space-y-4">
      {rubric.map((row) => (
        <div key={row.id}>
          <h4 className="font-medium wrap-anywhere">{row.title}</h4>
          <ul className="mt-1.5 grid gap-1.5 sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
            {row.levels.map((l, i) => {
              const on = parts?.[row.id] === i;
              return (
                <li
                  key={i}
                  className={`rounded-lg px-3 py-2 text-sm wrap-anywhere ${on ? "bg-accent-subtle font-medium text-accent" : "bg-surface text-text-2"}`}
                >
                  <span className="font-semibold tabular-nums">{l.points}</span> {l.name}
                  {on ? <span className="sr-only"> (yours)</span> : null}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
