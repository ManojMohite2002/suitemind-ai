import React, { useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  Bookmark,
  GraduationCap,
  Sparkles,
  Circle,
  CheckCircle2,
} from "lucide-react";
import lessons from "./lessons.json";
import { tracks, trackOf, updateList } from "./learn.mjs";
export default function Learn({ progress, change, ask, busy, back }) {
  const { done, stars, quiz } = progress;
  const next = lessons.find((l) => !done.includes(l.week));
  const [current, choose] = useState(trackOf(next?.week || "01")),
    [saved, filter] = useState(false),
    [answer, set] = useState(null);
  const toggle = (key, id) =>
    change({ ...progress, [key]: updateList(progress[key], id) });
  const [title, , question, answers, correct, why] = tracks[current];
  const list = lessons.filter((l) =>
    saved ? stars.includes(l.week) : trackOf(l.week) === current,
  );
  return (
    <div className="learning">
      <div className="learnInner">
        <div className="learnTitle">
          <div>
            <small>YOUR LEARNING DASHBOARD</small>
            <h1>NetSuite learning path</h1>
          </div>
          <button onClick={back}>Back to chat</button>
        </div>
        <div className="next">
          <div>
            <small>
              {next ? "UP NEXT · WEEK " + next.week : "ALL LESSONS COMPLETE"}
            </small>
            <h2>{next?.title || "Revisit your saved lessons"}</h2>
            <button
              onClick={() => {
                filter(!next);
                if (next) {
                  choose(trackOf(next.week));
                  set(null);
                }
                document
                  .querySelector(".lessonGroup")
                  ?.scrollIntoView({ block: "nearest" });
              }}
            >
              {next ? "Go to lesson" : "View bookmarks"}
              <ArrowRight />
            </button>
          </div>
          <div className="meter">
            <strong>{done.length} / 35 lessons</strong>
            <progress max="35" value={done.length} />
            <div>{quiz.length} of 6 knowledge checks passed</div>
          </div>
        </div>
        <div className="path">
          <div className="tracks">
            <h2>Learning tracks</h2>
            {tracks.map(([name], i) => {
              const all = lessons.filter((l) => trackOf(l.week) === i);
              return (
                <button
                  key={name}
                  aria-pressed={!saved && i === current}
                  onClick={() => {
                    choose(i);
                    filter(false);
                    set(null);
                  }}
                >
                  {name}
                  <small>
                    {all.filter((l) => done.includes(l.week)).length}/
                    {all.length}
                  </small>
                </button>
              );
            })}
            <button aria-pressed={saved} onClick={() => filter(true)}>
              <Bookmark />
              Bookmarks<small>{stars.length}</small>
            </button>
          </div>
          <div className="lessonGroup">
            <h2>{saved ? "Bookmarks" : title}</h2>
            {!list.length && (
              <p>Use the bookmark icon beside a lesson to save it here.</p>
            )}
            {list.map((l) => (
              <div className="step" key={l.week}>
                <button
                  title={
                    done.includes(l.week) ? "Mark incomplete" : "Mark complete"
                  }
                  aria-label={"Complete " + l.title}
                  aria-pressed={done.includes(l.week)}
                  onClick={() => toggle("done", l.week)}
                >
                  {done.includes(l.week) ? <CheckCircle2 /> : <Circle />}
                </button>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    "https://github.com/ManojMohite2002/NetSuite-Learning/blob/main/" +
                    l.path
                  }
                >
                  <div>
                    <small>WEEK {l.week}</small>
                    {l.title}
                  </div>
                  <ArrowUpRight />
                </a>
                <button
                  aria-label={"Bookmark " + l.title}
                  aria-pressed={stars.includes(l.week)}
                  onClick={() => toggle("stars", l.week)}
                >
                  <Bookmark />
                </button>
                <button
                  disabled={busy}
                  onClick={() => ask(l)}
                  title="Prepare a tutorial prompt"
                >
                  <Sparkles />
                  Ask
                </button>
              </div>
            ))}
            {!saved && (
              <div className="quiz">
                <strong>
                  <GraduationCap /> Knowledge check{" "}
                  {quiz.includes(current) && <Check />}
                </strong>
                <p>{question}</p>
                {answers.map((a, i) => (
                  <button
                    key={a}
                    aria-pressed={answer === i}
                    onClick={() => {
                      set(i);
                      if (i === correct && !quiz.includes(current))
                        toggle("quiz", current);
                    }}
                  >
                    {a}
                  </button>
                ))}
                {answer !== null && (
                  <p role="status">
                    {answer === correct
                      ? "Correct. " + why
                      : "Try again. Review the lesson if you need a hint."}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
        <p className="where">
          Progress and bookmarks are saved on this device. Use Cloud history to
          back them up or restore them.
        </p>
      </div>
    </div>
  );
}
