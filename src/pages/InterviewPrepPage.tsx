import { Bookmark, CheckCircle2, HelpCircle, RotateCcw, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MathBlock } from '@/components/MathBlock';
import { useApp } from '@/context/AppContext';
import { INTERVIEW_QUESTION_BANK } from '@/data/interviewBankData';
import type { BankQuestion, QuestionDifficulty, QuestionKind } from '@/types/engineering';

export function InterviewPrepPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { attempts, submitAttempt, resetProgress, isBookmarked, toggleBookmark } = useApp();

  const [diffFilter, setDiffFilter] = useState<QuestionDifficulty | 'All'>('All');
  const [kindFilter, setKindFilter] = useState<QuestionKind | 'All'>('All');
  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const [selectedOptions, setSelectedOptions] = useState<Record<string, number>>({});
  const [numericInputs, setNumericInputs] = useState<Record<string, string>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [deckIndex, setDeckIndex] = useState(0);
  const [finished, setFinished] = useState(false);

  const subjectsList = useMemo(
    () => Array.from(new Set(INTERVIEW_QUESTION_BANK.map((q) => q.subject))),
    [],
  );

  const qTarget = searchParams.get('q');

  const filteredQuestions = useMemo(() => {
    return INTERVIEW_QUESTION_BANK.filter((q) => {
      if (qTarget) return q.id === qTarget;
      if (diffFilter !== 'All' && q.difficulty !== diffFilter) return false;
      if (kindFilter !== 'All' && q.kind !== kindFilter) return false;
      if (subjectFilter !== 'All' && q.subject !== subjectFilter) return false;
      return true;
    });
  }, [diffFilter, kindFilter, subjectFilter, qTarget]);

  useEffect(() => {
    setDeckIndex(0);
    setFinished(false);
  }, [diffFilter, kindFilter, subjectFilter, qTarget]);

  const attemptMap = useMemo(() => {
    const map = new Map<string, (typeof attempts)[number]>();
    for (const a of attempts) map.set(a.questionId, a);
    return map;
  }, [attempts]);

  const setCorrect = filteredQuestions.filter((q) => attemptMap.get(q.id)?.isCorrect).length;
  const setAttempted = filteredQuestions.filter((q) => attemptMap.has(q.id)).length;

  const gradeMcq = async (q: BankQuestion, optIdx: number) => {
    setSelectedOptions((prev) => ({ ...prev, [q.id]: optIdx }));
    setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
    await submitAttempt({
      questionId: q.id,
      isCorrect: optIdx === q.correctOptionIndex,
      selectedOption: optIdx,
    });
  };

  const gradeNumeric = async (q: BankQuestion) => {
    const val = Number(numericInputs[q.id]);
    if (Number.isNaN(val) || typeof q.numericExpected !== 'number') return;
    const tol = q.numericTolerance ?? 0.1;
    const ok = Math.abs(val - q.numericExpected) <= tol;
    setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
    await submitAttempt({
      questionId: q.id,
      isCorrect: ok,
      userNumericAnswer: val,
    });
  };

  const selfGrade = async (q: BankQuestion, understood: boolean) => {
    setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
    await submitAttempt({
      questionId: q.id,
      isCorrect: understood,
    });
  };

  const q = filteredQuestions[deckIndex];
  const attempt = q ? attemptMap.get(q.id) : undefined;
  const isRevealed = Boolean(q && (revealedIds[q.id] || attempt));
  const saved = q ? isBookmarked(`question:${q.id}`) : false;
  const isLast = deckIndex >= filteredQuestions.length - 1;
  const progress =
    filteredQuestions.length === 0
      ? 0
      : ((deckIndex + (isRevealed ? 1 : 0)) / filteredQuestions.length) * 100;

  const goNext = () => {
    if (isLast) {
      setFinished(true);
      return;
    }
    setDeckIndex((value) => value + 1);
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Technical interview practice</p>
          <h1 className="text-[28px] font-semibold text-[var(--st-on)]">Interview questions</h1>
          <p className="muted mt-1 text-[16px]">
            One question at a time. Answer it, read the note, then move to the next.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelectedOptions({});
            setNumericInputs({});
            setRevealedIds({});
            setDeckIndex(0);
            setFinished(false);
            resetProgress();
          }}
          className="btn py-1.5!"
        >
          <RotateCcw className="size-3.5" />
          Reset score
        </button>
      </header>

      <div className="glass flex flex-wrap items-center gap-3 p-4">
        <div className="seg">
          {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDiffFilter(d)}
              className={diffFilter === d ? 'on' : ''}
            >
              {d}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setDiffFilter(diffFilter === 'Industry-Oriented' ? 'All' : 'Industry-Oriented')
          }
          className={`btn py-1.5! ${diffFilter === 'Industry-Oriented' ? 'primary' : ''}`}
        >
          Industry
        </button>
        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as QuestionKind | 'All')}
          className="h-[39px] w-44 cursor-pointer rounded-xl border border-[color-mix(in_srgb,var(--st-on)_18%,transparent)] bg-[var(--st-1)] px-3.5 text-[14px] text-[var(--st-on)] outline-none transition hover:border-[color-mix(in_srgb,var(--st-on)_40%,transparent)] focus:border-[var(--st-accent)]"
          aria-label="Filter by question format"
        >
          <option value="All">All formats</option>
          <option value="MCQ">MCQ</option>
          <option value="Numerical">Numerical</option>
          <option value="Conceptual">Conceptual</option>
          <option value="Practical">Practical</option>
          <option value="Scenario">Scenario</option>
          <option value="Troubleshooting">Troubleshooting</option>
        </select>
        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="h-[39px] min-w-44 cursor-pointer rounded-xl border border-[color-mix(in_srgb,var(--st-on)_18%,transparent)] bg-[var(--st-1)] px-3.5 text-[14px] text-[var(--st-on)] outline-none transition hover:border-[color-mix(in_srgb,var(--st-on)_40%,transparent)] focus:border-[var(--st-accent)]"
          aria-label="Filter by engineering subject"
        >
          <option value="All">All subjects</option>
          {subjectsList.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {qTarget && (
          <button type="button" onClick={() => setSearchParams({})} className="btn primary py-1.5!">
            Show all questions
          </button>
        )}
      </div>

      {finished ? (
        <section className="glass space-y-4 p-6">
          <p className="eyebrow">This set</p>
          <h1>
            {setCorrect} of {filteredQuestions.length} marked correct
          </h1>
          <p className="text-[16px] text-[var(--st-on-var)]">
            {setAttempted} answered in this filter
            {filteredQuestions.length > 0
              ? ` · ${Math.round((setCorrect / filteredQuestions.length) * 100)}% of the set`
              : ''}
            .
          </p>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              setDeckIndex(0);
              setFinished(false);
            }}
          >
            Start this set again
          </button>
        </section>
      ) : filteredQuestions.length === 0 || !q ? (
        <p className="glass px-5 py-6 text-[15px] text-[var(--st-on-var)]">No questions in this filter.</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[14px] font-semibold text-[var(--st-on)]">
              Question {deckIndex + 1} of {filteredQuestions.length}
            </p>
            <p className="text-[14px] text-[var(--st-on-var)]">
              {setCorrect} correct · {setAttempted} answered
            </p>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-[var(--st-3)]">
            <div
              className="h-full bg-[var(--st-accent)] transition-[width] duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>

          <section className="glass space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[14px] text-[var(--st-outline)]">
                {q.kind} · {q.difficulty} · {q.subject}
              </p>
              <button
                type="button"
                onClick={() =>
                  toggleBookmark({
                    id: `question:${q.id}`,
                    itemType: 'question',
                    title: q.question,
                    subtitle: `${q.difficulty} · ${q.subject}`,
                    route: `/interview?q=${q.id}`,
                  })
                }
                className={`icon-btn size-8! ${saved ? 'border-[var(--st-accent)]! text-[var(--st-accent-text)]!' : ''}`}
                aria-label="Bookmark question"
              >
                <Bookmark className="size-3.5" />
              </button>
            </div>

            <h2 className="text-[17px] font-semibold leading-relaxed text-[var(--st-on)]">{q.question}</h2>

            {q.kind === 'MCQ' && q.options && (
              <div className="space-y-2" role="group" aria-label="Answer choices">
                {q.options.map((opt, optIdx) => {
                  const chosen = (selectedOptions[q.id] ?? attempt?.selectedOption) === optIdx;
                  const isRight = optIdx === q.correctOptionIndex;
                  let style = 'border-[var(--st-line)] bg-[var(--st-1)] hover:bg-[var(--st-2)]';
                  if (isRevealed) {
                    if (isRight) {
                      style = 'border-[var(--st-accent)] bg-[color-mix(in_srgb,var(--st-accent)_12%,transparent)]';
                    } else if (chosen) {
                      style = 'border-[var(--st-crimson)] bg-[color-mix(in_srgb,var(--st-crimson)_12%,transparent)]';
                    } else {
                      style = 'border-[var(--st-line)] bg-[var(--st-1)]';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={isRevealed}
                      onClick={() => gradeMcq(q, optIdx)}
                      className={`flex w-full cursor-pointer items-start gap-2 rounded-xl border px-3.5 py-3 text-left text-[15px] transition disabled:cursor-default ${style}`}
                    >
                      <span className="mt-0.5 shrink-0 font-semibold text-[var(--st-outline)]">
                        {String.fromCharCode(65 + optIdx)}.
                      </span>
                      <span className="text-[var(--st-on)]">{opt}</span>
                      {isRevealed && isRight && (
                        <CheckCircle2 className="ml-auto size-4 shrink-0 text-[var(--st-accent)]" />
                      )}
                      {isRevealed && chosen && !isRight && (
                        <XCircle className="ml-auto size-4 shrink-0 text-[var(--st-crimson)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {q.kind === 'Numerical' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  step="any"
                  value={numericInputs[q.id] ?? attempt?.userNumericAnswer ?? ''}
                  onChange={(e) => setNumericInputs((p) => ({ ...p, [q.id]: e.target.value }))}
                  placeholder={`Enter value in ${q.numericUnit ?? 'units'}`}
                  className="field-rect w-56!"
                  disabled={isRevealed}
                />
                <span className="text-[14px] text-[var(--st-on-var)]">{q.numericUnit}</span>
                {!isRevealed && (
                  <button type="button" onClick={() => gradeNumeric(q)} className="btn primary py-1.5!">
                    Check answer
                  </button>
                )}
              </div>
            )}

            {q.kind !== 'MCQ' && q.kind !== 'Numerical' && !isRevealed && (
              <button
                type="button"
                onClick={() => setRevealedIds((p) => ({ ...p, [q.id]: true }))}
                className="btn"
              >
                <HelpCircle className="size-3.5" />
                Show answer
              </button>
            )}

            {isRevealed && (
              <div role="status" className="space-y-2 rounded-xl border border-[var(--st-line)] bg-[var(--st-1)] p-3.5">
                {attempt && (
                  <p
                    className={`flex items-center gap-1.5 text-[15px] font-semibold ${
                      attempt.isCorrect ? 'text-[var(--st-accent-text)]' : 'text-[var(--st-crimson)]'
                    }`}
                  >
                    {attempt.isCorrect ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
                    {attempt.isCorrect ? 'That matches.' : 'Worth another look.'}
                  </p>
                )}
                <p className="text-[15px] leading-relaxed text-[var(--st-on)]">
                  <strong className="text-[var(--st-accent-text)]">Answer. </strong>
                  {q.modelAnswer}
                </p>
                <p className="text-[15px] leading-relaxed text-[var(--st-on)]">
                  <strong className="text-[var(--st-accent-text)]">Why. </strong>
                  {q.engineeringPrinciple}
                </p>
                {q.formulaLatex && (
                  <div className="overflow-x-auto rounded-xl bg-[var(--st-void)] p-2.5 text-center">
                    <MathBlock latex={q.formulaLatex} />
                  </div>
                )}
                {q.sourceTag && <p className="text-[14px] text-[var(--st-outline)]">{q.sourceTag}</p>}
                {q.kind !== 'MCQ' && q.kind !== 'Numerical' && !attempt && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button type="button" onClick={() => selfGrade(q, true)} className="btn primary py-1.5!">
                      <CheckCircle2 className="size-3.5" />
                      Got it
                    </button>
                    <button type="button" onClick={() => selfGrade(q, false)} className="btn danger py-1.5!">
                      <XCircle className="size-3.5" />
                      Needs revision
                    </button>
                  </div>
                )}
              </div>
            )}

            {isRevealed && (
              <button type="button" className="btn primary" onClick={goNext}>
                {isLast ? 'See result' : 'Next question'}
              </button>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
