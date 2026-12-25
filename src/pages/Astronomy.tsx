import { useMemo, useState } from 'react';
import { useApp } from '../state';
import { LESSONS, lessonText } from '../lib/lessons';
import { quizFor, type QuizQuestion } from '../lib/quizzes';
import { num } from '../lib/date';
import { useT } from '../lib/useT';
import { PageHeader } from '../components/Common';
import Icon from '../components/Icon';

type Phase = 'pretest' | 'reading' | 'final' | 'passed';

function QuizPanel({
  questions,
  answers,
  onAnswer,
  submitted,
  onSubmit,
  title,
  buttonLabel,
  lang,
  score,
  passing,
  resultLabel,
}: {
  questions: QuizQuestion[];
  answers: Record<number, number>;
  onAnswer: (question: number, option: number) => void;
  submitted: boolean;
  onSubmit: () => void;
  title: string;
  buttonLabel: string;
  lang: 'fa' | 'en';
  score?: number;
  passing?: boolean;
  resultLabel?: string;
}) {
  return (
    <section className="card astro-quiz">
      <div className="astro-quiz-head">
        <span className="astro-step-icon"><Icon name="brain" size={18} /></span>
        <div className="grow">
          <p className="strong">{title}</p>
          <p className="tiny muted">{lang === 'fa' ? 'پاسخ هر سؤال را انتخاب کن؛ انتخابت همان لحظه مشخص می‌شود.' : 'Choose an answer for each question. Your selection is highlighted immediately.'}</p>
        </div>
      </div>
      {questions.map((question, qi) => (
        <div className="quiz-q astro-question" key={qi}>
          <p className="small strong">{num(qi + 1, lang)}. {question.q}</p>
          {question.options.map((option, oi) => {
            const selected = answers[qi] === oi;
            const correct = submitted && oi === question.answer;
            const wrong = submitted && selected && oi !== question.answer;
            const className = ['quiz-opt', selected ? 'selected' : '', correct ? 'picked-right' : '', wrong ? 'picked-wrong' : ''].filter(Boolean).join(' ');
            return (
              <button
                key={oi}
                type="button"
                className={className}
                aria-pressed={selected}
                disabled={submitted}
                onClick={() => onAnswer(qi, oi)}
              >
                <span className="astro-option-mark">{selected ? '●' : '○'}</span>
                <span>{option}</span>
                {correct && <Icon name="check-circle" size={16} />}
                {wrong && <Icon name="x-circle" size={16} />}
              </button>
            );
          })}
        </div>
      ))}
      {!submitted ? (
        <button type="button" className="btn btn-primary btn-block" disabled={questions.some((_, i) => answers[i] === undefined)} onClick={onSubmit}>
          {buttonLabel}
        </button>
      ) : (
        <div className={passing ? 'astro-result passed' : 'astro-result retry'}>
          <strong>{resultLabel}</strong>
          {score !== undefined && <span>{lang === 'fa' ? 'امتیاز: ' : 'Score: '}{num(score, lang)}٪</span>}
        </div>
      )}
    </section>
  );
}

export default function Astronomy({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const [openId, setOpenId] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('pretest');
  const [pageIndex, setPageIndex] = useState(0);
  const [preAnswers, setPreAnswers] = useState<Record<number, number>>({});
  const [finalAnswers, setFinalAnswers] = useState<Record<number, number>>({});
  const [preSubmitted, setPreSubmitted] = useState(false);
  const [finalSubmitted, setFinalSubmitted] = useState(false);
  const [finalScore, setFinalScore] = useState<number | null>(null);

  const read = useMemo(() => new Set(app.data.planet.lessonsRead), [app.data.planet.lessonsRead]);
  const lessonIndex = LESSONS.findIndex((item) => item.id === openId);
  const lesson = lessonIndex >= 0 ? LESSONS[lessonIndex] : null;
    const unlocked = (itemIndex: number) => {
    if (itemIndex === 0) return true;
    const prior = LESSONS[itemIndex - 1];
    return read.has(prior.id) && (app.data.planet.quizScores[prior.id] ?? 0) >= 70;
  };
  const passed = lesson ? read.has(lesson.id) && (app.data.planet.quizScores[lesson.id] ?? 0) >= 70 : false;

  const openLesson = (id: string) => {
    setOpenId(id);
    setPageIndex(0);
    setPreAnswers({});
    setFinalAnswers({});
    setPreSubmitted(false);
    setFinalSubmitted(false);
    setFinalScore(null);
    setPhase(read.has(id) && (app.data.planet.quizScores[id] ?? 0) >= 70 ? 'reading' : 'pretest');
  };

  if (lesson) {
    const text = lessonText(lesson, lang);
    const questions = quizFor(lesson.id, lang);
    const pageCount = text.paragraphs.length + 1;
    const pageText = pageIndex < text.paragraphs.length ? text.paragraphs[pageIndex] : text.fact;
    const isFactPage = pageIndex === text.paragraphs.length;
    const scoreAnswers = (answers: Record<number, number>) =>
      questions.filter((question, index) => answers[index] === question.answer).length;
    const preScore = scoreAnswers(preAnswers);
    const finalCorrect = scoreAnswers(finalAnswers);
    const finalPct = questions.length ? Math.round((finalCorrect / questions.length) * 100) : 0;

    const backToCourse = () => setOpenId(null);
    const completeFinal = () => {
      setFinalSubmitted(true);
      setFinalScore(finalPct);
      app.saveQuizScore(lesson.id, finalPct);
      if (finalPct >= 70) {
        app.completeLesson(lesson.id, text.title);
        setPhase('passed');
        app.notify(lang === 'fa' ? 'آفرین! این درس را با موفقیت گذراندی.' : 'Great work! Lesson completed.');
      } else {
        setPhase('final');
        app.notify(lang === 'fa' ? 'هنوز به حدنصاب نرسیدی؛ درس را دوباره مرور کن.' : 'Not quite there yet. Review the lesson and try again.');
      }
    };

    return (
      <div className="page astro-course">
        <PageHeader
          title={text.title}
          sub={lang === 'fa' ? `درس ${num(lessonIndex + 1, lang)} از ${num(LESSONS.length, lang)}` : `Lesson ${lessonIndex + 1} of ${LESSONS.length}`}
          onBack={backToCourse}
        />
        <div className="astro-progress">
          <div className="row between tiny muted">
            <span>{phase === 'pretest' ? (lang === 'fa' ? 'آزمون آغازین' : 'Entry check') : phase === 'final' ? (lang === 'fa' ? 'آزمون پایانی' : 'Final exam') : phase === 'passed' ? (lang === 'fa' ? 'درس با موفقیت گذرانده شد' : 'Lesson passed') : (lang === 'fa' ? 'مطالعهٔ درس' : 'Lesson reading')}</span>
            <span>{phase === 'reading' ? `${num(pageIndex + 1, lang)} / ${num(pageCount, lang)}` : passed ? (lang === 'fa' ? 'قبول‌شده' : 'Passed') : ''}</span>
          </div>
          <div className="bar"><span style={{ width: `${phase === 'reading' ? ((pageIndex + 1) / pageCount) * 100 : phase === 'passed' ? 100 : 0}%` }} /></div>
        </div>

        {phase === 'pretest' && (
          <>
            <section className="card astro-intro">
              <span className="astro-kicker">{lang === 'fa' ? 'قبل از شروع یادگیری' : 'BEFORE YOU LEARN'}</span>
              <h2>{lang === 'fa' ? 'ببینیم از این موضوع چه می‌دانی' : 'Let’s see what you already know'}</h2>
              <p>{lang === 'fa' ? 'این آزمون برای سنجش اولیه است و نمره‌اش مانع یادگیری تو نمی‌شود. بعد از آموزش، آزمون پایانی تعیین می‌کند که درس را گذرانده‌ای یا نه.' : 'This is a diagnostic check, not a gate. After the lesson, the final exam decides whether you pass.'}</p>
            </section>
            <QuizPanel
              questions={questions}
              answers={preAnswers}
              onAnswer={(q, a) => setPreAnswers((current) => ({ ...current, [q]: a }))}
              submitted={preSubmitted}
              onSubmit={() => setPreSubmitted(true)}
              title={lang === 'fa' ? 'آزمون آغازین' : 'Entry check'}
              buttonLabel={lang === 'fa' ? 'ثبت پاسخ‌ها و شروع آموزش' : 'Submit and start learning'}
              lang={lang}
              score={preSubmitted ? Math.round((preScore / Math.max(1, questions.length)) * 100) : undefined}
              passing={true}
              resultLabel={lang === 'fa' ? 'آزمون آغازین ثبت شد؛ حالا آموزش را شروع کن.' : 'Entry check saved. You can start learning now.'}
            />
            {preSubmitted && <button className="btn btn-primary btn-block" type="button" onClick={() => { setPhase('reading'); setPageIndex(0); }}>{lang === 'fa' ? 'شروع درس' : 'Start lesson'}</button>}
          </>
        )}

        {phase === 'reading' && (
          <>
            <section className="card astro-reading">
              <div className="astro-reading-top">
                <span className="astro-kicker">{isFactPage ? (lang === 'fa' ? 'نکتهٔ تکمیلی' : 'A useful fact') : (lang === 'fa' ? `بخش ${num(pageIndex + 1, lang)}` : `Part ${pageIndex + 1}`)}</span>
                <span className="tiny muted">{lang === 'fa' ? `صفحهٔ ${num(pageIndex + 1, lang)} از ${num(pageCount, lang)}` : `Page ${pageIndex + 1} of ${pageCount}`}</span>
              </div>
              <div className="lesson-figure" aria-hidden="true">
                <span className="lesson-orbit" />
                <Icon name={lesson.iconName} size={48} color="var(--accent)" strokeWidth={1.4} />
              </div>
              <h2 className="astro-reading-title">{isFactPage ? (lang === 'fa' ? 'این را هم به خاطر بسپار' : 'Remember this') : text.title}</h2>
              <p className="astro-reading-text">{pageText}</p>
              {!isFactPage && <p className="astro-teacher-note">{lang === 'fa' ? 'با دقت بخوان و سعی کن مفهوم را با زبان خودت توضیح بدهی. وقتی آماده بودی، به صفحهٔ بعد برو.' : 'Read carefully and try to explain the idea in your own words. Continue when you are ready.'}</p>}
            </section>
            <div className="row">
              <button type="button" className="btn btn-ghost grow" disabled={pageIndex === 0} onClick={() => setPageIndex((v) => Math.max(0, v - 1))}>{lang === 'fa' ? 'صفحهٔ قبل' : 'Previous'}</button>
              {pageIndex < pageCount - 1 ? (
                <button type="button" className="btn btn-primary grow" onClick={() => setPageIndex((v) => Math.min(pageCount - 1, v + 1))}>{lang === 'fa' ? 'صفحهٔ بعد' : 'Next page'}</button>
              ) : (
                <button type="button" className="btn btn-primary grow" onClick={() => { setPhase('final'); setFinalAnswers({}); setFinalSubmitted(false); setFinalScore(null); }}>{lang === 'fa' ? 'شروع آزمون پایانی' : 'Start final exam'}</button>
              )}
            </div>
          </>
        )}

        {phase === 'final' && (
          <>
            <section className="card astro-intro">
              <span className="astro-kicker">{lang === 'fa' ? 'پایان آموزش' : 'END OF LESSON'}</span>
              <h2>{lang === 'fa' ? 'حالا دانسته‌هایت را امتحان کن' : 'Now test what you learned'}</h2>
              <p>{lang === 'fa' ? 'برای قبولی باید دست‌کم ۷۰٪ پاسخ‌ها درست باشد. اگر قبول نشوی، دوباره درس را مرور می‌کنی و آزمون را تکرار می‌کنی.' : 'You need at least 70% to pass. If you do not pass, review the lesson and try the exam again.'}</p>
            </section>
            <QuizPanel
              questions={questions}
              answers={finalAnswers}
              onAnswer={(q, a) => setFinalAnswers((current) => ({ ...current, [q]: a }))}
              submitted={finalSubmitted}
              onSubmit={completeFinal}
              title={lang === 'fa' ? 'آزمون پایانی' : 'Final exam'}
              buttonLabel={lang === 'fa' ? 'ثبت آزمون' : 'Submit exam'}
              lang={lang}
              score={finalScore ?? undefined}
              passing={finalScore !== null && finalScore >= 70}
              resultLabel={finalScore === null ? undefined : finalScore >= 70 ? (lang === 'fa' ? 'قبول شدی! درس بعدی باز شد.' : 'Passed! The next lesson is unlocked.') : (lang === 'fa' ? 'قبول نشدی؛ ابتدا درس را دوباره بخوان.' : 'Not passed. Review the lesson before retrying.')}
            />
            {finalSubmitted && finalScore !== null && finalScore < 70 && <button type="button" className="btn btn-primary btn-block" onClick={() => { setPhase('reading'); setPageIndex(0); setFinalAnswers({}); setFinalSubmitted(false); setFinalScore(null); }}>{lang === 'fa' ? 'مرور دوبارهٔ درس' : 'Review lesson again'}</button>}
            {finalSubmitted && finalScore !== null && finalScore >= 70 && <button type="button" className="btn btn-primary btn-block" onClick={backToCourse}>{lang === 'fa' ? 'بازگشت به مسیر یادگیری' : 'Back to learning path'}</button>}
          </>
        )}

        {phase === 'passed' && (
          <section className="card astro-success">
            <Icon name="trophy" size={34} color="var(--good)" />
            <h2>{lang === 'fa' ? 'عالی بود! این درس را گذراندی.' : 'Excellent! You passed this lesson.'}</h2>
            <p>{lang === 'fa' ? 'می‌توانی این درس را هر زمان خواستی مرور کنی. پیشرفتت حفظ می‌شود.' : 'You can review this lesson whenever you like. Your progress is saved.'}</p>
            <button type="button" className="btn btn-primary btn-block" onClick={backToCourse}>{lang === 'fa' ? 'ادامهٔ مسیر' : 'Continue path'}</button>
          </section>
        )}

        {passed && phase === 'reading' && (
          <p className="tiny dim center">{lang === 'fa' ? 'حالت مرور؛ پیشرفت قبلی تو حفظ شده است.' : 'Review mode. Your previous progress is preserved.'}</p>
        )}
      </div>
    );
  }

  return (
    <div className="page astro-course">
      <PageHeader title={t('ast.title')} sub={t('ast.sub', { n: num(read.size, lang), total: num(LESSONS.length, lang) })} onBack={onBack} />
      <section className="card astro-path-intro">
        <h2>{lang === 'fa' ? 'مسیر یادگیری نجوم' : 'Astronomy learning path'}</h2>
        <p>{lang === 'fa' ? 'درس‌ها به‌ترتیب باز می‌شوند. برای رفتن به درس بعدی، باید آموزش را کامل کنی و در آزمون پایانی حداقل ۷۰٪ بگیری.' : 'Lessons unlock in order. Complete each lesson and score at least 70% on its final exam to continue.'}</p>
      </section>
      <div className="astro-path">
        {LESSONS.map((item, index) => {
          const itemText = lessonText(item, lang);
          const isUnlocked = unlocked(index);
          const isDone = read.has(item.id) && (app.data.planet.quizScores[item.id] ?? 0) >= 70;
          const best = app.data.planet.quizScores[item.id];
          return (
            <button key={item.id} type="button" className={['astro-lesson-row', isUnlocked ? '' : 'locked', isDone ? 'completed' : ''].filter(Boolean).join(' ')} disabled={!isUnlocked} onClick={() => openLesson(item.id)}>
              <span className="astro-lesson-number">{isDone ? <Icon name="check" size={17} /> : isUnlocked ? num(index + 1, lang) : <Icon name="lock" size={16} />}</span>
              <span className="grow astro-lesson-copy">
                <strong>{itemText.title}</strong>
                <span>{itemText.summary}</span>
                <small>{lang === 'fa' ? `${num(item.minutes, lang)} دقیقه مطالعه` : `${item.minutes} min read`}{best !== undefined ? ` · ${lang === 'fa' ? 'بهترین نمره' : 'Best score'}: ${num(best, lang)}٪` : ''}</small>
              </span>
              <span className="astro-lesson-status">{isDone ? (lang === 'fa' ? 'مرور' : 'Review') : isUnlocked ? (lang === 'fa' ? 'شروع' : 'Start') : (lang === 'fa' ? 'قفل' : 'Locked')}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
