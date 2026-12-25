import { useState } from 'react';
import { useApp } from '../state';
import { LESSONS, lessonText } from '../lib/lessons';
import { quizFor } from '../lib/quizzes';
import { num } from '../lib/date';
import { useT } from '../lib/useT';
import { PageHeader } from '../components/Common';
import Icon from '../components/Icon';

export default function Astronomy({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const [openId, setOpenId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});

  const lesson = LESSONS.find((l) => l.id === openId) ?? null;
  const read = new Set(app.data.planet.lessonsRead);

  if (lesson) {
    const text = lessonText(lesson, lang);
    const quiz = quizFor(lesson.id, lang);
    const isSubmitted = submitted[lesson.id] === true;
    const correctCount = quiz.filter((q, i) => answers[`${lesson.id}:${i}`] === q.answer).length;
    return (
      <div className="page">
        <PageHeader
          title={text.title}
          sub={t('ast.subRead', {
            m: num(lesson.minutes, lang),
            status: read.has(lesson.id) ? t('ast.readStatus') : t('ast.unreadStatus'),
          })}
          onBack={() => setOpenId(null)}
        />

        <section className="card lesson-body">
          <div className="lesson-figure" aria-hidden="true">
            <span className="lesson-orbit" />
            <Icon name={lesson.iconName} size={52} color="var(--accent)" strokeWidth={1.4} />
          </div>
          {text.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          <div className="fact-box" style={{ marginTop: 10 }}>
            <span className="strong">{t('ast.fact')}</span>
            {text.fact}
          </div>
        </section>

        {quiz.length > 0 && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p className="strong small">{t('ast.quizTitle')}</p>
            {quiz.map((q, qi) => {
              const key = `${lesson.id}:${qi}`;
              const picked = answers[key];
              return (
                <div key={qi} className="quiz-q">
                  <p className="small strong">{num(qi + 1, lang)}. {q.q}</p>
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
                  app.notify(t('ast.notifyResult', { c: num(correctCount, lang), t: num(quiz.length, lang) }));
                }}
              >
                {t('ast.showResult')}
              </button>
            ) : (
              <p className="small" style={{ color: correctCount === quiz.length ? 'var(--good)' : 'var(--warn)' }}>
                {t('ast.correct', { c: num(correctCount, lang), t: num(quiz.length, lang) })}
                {correctCount === quiz.length ? t('ast.perfect') : t('ast.retry')}
              </p>
            )}
          </section>
        )}

        {!read.has(lesson.id) && (
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => {
              app.completeLesson(lesson.id, text.title);
              app.notify(t('ast.marked'));
            }}
          >
            {t('ast.markRead')}
          </button>
        )}
        {read.has(lesson.id) && (
          <p className="tiny dim center">
            {t('ast.done', { n: num(app.data.planet.quizScores[lesson.id] ?? 0, lang) })}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader title={t('ast.title')} sub={t('ast.sub', { n: num(read.size, lang), total: num(LESSONS.length, lang) })} onBack={onBack} />
      <p className="tiny muted">{t('ast.hint')}</p>
      {LESSONS.map((l) => {
        const lt = lessonText(l, lang);
        const done = read.has(l.id);
        const score = app.data.planet.quizScores[l.id];
        return (
          <button key={l.id} type="button" className="lesson-row" onClick={() => setOpenId(l.id)}>
            <span className="act-icon">
              <Icon name={l.iconName} size={20} color="var(--accent)" />
            </span>
            <span className="grow">
              <span className="strong" style={{ fontSize: 13.5, display: 'block' }}>{lt.title}</span>
              <span className="tiny muted">{lt.summary}</span>
              <span className="tiny dim" style={{ display: 'block', marginTop: 3 }}>
                {t('ast.minutes', { m: num(l.minutes, lang) })}
                {score !== undefined ? t('ast.quizScore', { n: num(score, lang) }) : ''}
              </span>
            </span>
            <span className={done ? 'badge' : 'badge badge-local'}>{done ? t('ast.read') : t('ast.start')}</span>
          </button>
        );
      })}
    </div>
  );
}
