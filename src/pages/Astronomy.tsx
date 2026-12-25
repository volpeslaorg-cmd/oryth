import { useState } from 'react';
import { useApp } from '../state';
import { LESSONS } from '../lib/lessons';
import { QUIZZES } from '../lib/quizzes';
import { faNum } from '../lib/date';
import { PageHeader } from '../components/Common';

export default function Astronomy({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const [openId, setOpenId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});

  const lesson = LESSONS.find((l) => l.id === openId) ?? null;
  const read = new Set(app.data.planet.lessonsRead);

  if (lesson) {
    const quiz = QUIZZES[lesson.id] ?? [];
    const isSubmitted = submitted[lesson.id] === true;
    const correctCount = quiz.filter((q, i) => answers[`${lesson.id}:${i}`] === q.answer).length;
    return (
      <div className="page">
        <PageHeader title={lesson.title} sub={`${faNum(lesson.minutes)} دقیقه مطالعه · ${read.has(lesson.id) ? 'خوانده‌شده' : 'خوانده‌نشده'}`} onBack={() => setOpenId(null)} />

        <section className="card lesson-body">
          {lesson.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          <div className="fact-box" style={{ marginTop: 10 }}>
            <span className="strong">نکتهٔ جالب: </span>
            {lesson.fact}
          </div>
        </section>

        {quiz.length > 0 && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p className="strong small">آزمون کوتاه</p>
            {quiz.map((q, qi) => {
              const key = `${lesson.id}:${qi}`;
              const picked = answers[key];
              return (
                <div key={qi} className="quiz-q">
                  <p className="small strong">{faNum(qi + 1)}. {q.q}</p>
                  {q.options.map((opt, oi) => {
                    let cls = 'quiz-opt';
                    if (isSubmitted && oi === q.answer) cls += ' picked-right';
                    else if (isSubmitted && picked === oi && oi !== q.answer) cls += ' picked-wrong';
                    return (
                      <button
                        key={oi}
                        type="button"
                        className={cls}
                        disabled={isSubmitted}
                        onClick={() => setAnswers((a) => ({ ...a, [key]: oi }))}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              );
            })}
            {!isSubmitted ? (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={quiz.some((_, i) => answers[`${lesson.id}:${i}`] === undefined)}
                onClick={() => {
                  const score = Math.round((correctCount / quiz.length) * 100);
                  app.saveQuizScore(lesson.id, score);
                  setSubmitted((s) => ({ ...s, [lesson.id]: true }));
                  app.notify(`نتیجه: ${faNum(correctCount)} از ${faNum(quiz.length)}`);
                }}
              >
                دیدن نتیجه
              </button>
            ) : (
              <p className="small" style={{ color: correctCount === quiz.length ? 'var(--good)' : 'var(--warn)' }}>
                {faNum(correctCount)} پاسخ درست از {faNum(quiz.length)}
                {correctCount === quiz.length ? ' — عالی!' : ' — می‌توانی درس را دوباره بخوانی.'}
              </p>
            )}
          </section>
        )}

        {!read.has(lesson.id) && (
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => {
              app.completeLesson(lesson.id, lesson.title);
              app.notify('درس کامل شد! +۱۵ XP و ۳ دانش');
            }}
          >
            این درس را خواندم (+۱۵ XP)
          </button>
        )}
        {read.has(lesson.id) && <p className="tiny dim center">این درس کامل شده است. بهترین نتیجهٔ آزمون: {faNum(app.data.planet.quizScores[lesson.id] ?? 0)}٪</p>}
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader title="آموزش نجوم" sub={`${faNum(read.size)} از ${faNum(LESSONS.length)} درس خوانده‌شده`} onBack={onBack} />
      <p className="tiny muted">
        این بخش اختیاری است و به مأموریت‌های روزانه وابسته نیست. خواندن هر درس پاداش کوچکی به دانش سیاره می‌دهد.
      </p>
      {LESSONS.map((l) => {
        const done = read.has(l.id);
        const score = app.data.planet.quizScores[l.id];
        return (
          <button key={l.id} type="button" className="lesson-row" onClick={() => setOpenId(l.id)}>
            <span className="act-icon">{l.icon}</span>
            <span className="grow">
              <span className="strong" style={{ fontSize: 13.5, display: 'block' }}>{l.title}</span>
              <span className="tiny muted">{l.summary}</span>
              <span className="tiny dim" style={{ display: 'block', marginTop: 3 }}>
                {faNum(l.minutes)} دقیقه
                {score !== undefined ? ` · آزمون ${faNum(score)}٪` : ''}
              </span>
            </span>
            <span className={done ? 'badge' : 'badge badge-local'}>{done ? 'خوانده شد' : 'شروع'}</span>
          </button>
        );
      })}
    </div>
  );
}
