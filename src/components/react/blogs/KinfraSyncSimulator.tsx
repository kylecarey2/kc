import { useCallback, useEffect, useRef, useState } from 'react';
import Terminal from '../Terminal';
import {
  applyCompletedDeployments,
  createSyncSession,
  emptySession,
  initialApps,
  randomCommit,
} from './kinfraSync';

const syncIntervalSeconds = 15;

const initialState = {
  apps: initialApps,
  session: emptySession,
  completed: 0,
  run: 0,
  timerPaused: false,
  secondsUntilSync: syncIntervalSeconds,
};

type SimulatorState = typeof initialState;

const buttonClass =
  'inline-flex shrink-0 items-center rounded-lg bg-primary px-3 py-2 text-sm font-medium tracking-tight whitespace-nowrap text-bg transition-colors select-none enabled:cursor-pointer enabled:hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60 motion-reduce:transition-none';

function isRunning(state: SimulatorState) {
  return state.completed < state.session.events.length;
}

function startSync(state: SimulatorState): SimulatorState {
  if (isRunning(state)) return state; // block

  return {
    ...state,
    session: createSyncSession(state.apps),
    completed: 0,
    run: state.run + 1,
    secondsUntilSync: syncIntervalSeconds,
  };
}

function tickTimer(state: SimulatorState): SimulatorState {
  if (state.timerPaused || isRunning(state)) return state;

  return state.secondsUntilSync === 1
    ? startSync(state)
    : { ...state, secondsUntilSync: state.secondsUntilSync - 1 };
}

export default function KinfraSyncSimulator() {
  const bottomEdge = useRef<HTMLSpanElement>(null);
  const [bottomVisible, setBottomVisible] = useState(false);
  const [state, setState] = useState(initialState);
  const { apps, session, completed, run, timerPaused, secondsUntilSync } =
    state;
  const running = isRunning(state);
  const activeApp = session.events[completed]?.app;

  // pause timer if component is not visible (buffered a little bit for small screens since it's big)
  useEffect(() => {
    const edge = bottomEdge.current;
    if (!edge) return;

    const observer = new IntersectionObserver(
      (entries) => setBottomVisible(entries.at(-1)?.isIntersecting ?? false),
      { rootMargin: '0px 0px 96px 0px' },
    );
    observer.observe(edge);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!bottomVisible || running || timerPaused) return;

    // count from the end of the previous sync like the systemd timer
    const timer = window.setInterval(() => setState(tickTimer), 1_000);
    return () => window.clearInterval(timer);
  }, [bottomVisible, running, timerPaused]);

  // update state of commit
  function pushCommit(name: string) {
    const sha = randomCommit();
    setState((previous) =>
      isRunning(previous)
        ? previous
        : {
            ...previous,
            apps: previous.apps.map((app) =>
              app.name === name ? { ...app, remoteSha: sha } : app,
            ),
          },
    );
  }

  const onProgress = useCallback((count: number) => {
    setState((previous) => {
      if (count <= previous.completed) return previous;

      return {
        ...previous,
        completed: count,
        apps: applyCompletedDeployments(
          previous.apps,
          previous.session.events.slice(previous.completed, count),
        ),
      };
    });
  }, []);

  return (
    <section
      aria-label="Kinfra sync simulator"
      className="relative my-6 grid min-w-0 gap-2 rounded-xl border-2 border-border bg-bg-secondary p-2 font-sans text-text-secondary sm:p-3"
    >
      {apps.map((app) => (
        <div
          key={app.name}
          aria-current={activeApp === app.name ? 'step' : undefined}
          className={`grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border bg-bg px-2 py-1.5 sm:px-3 ${activeApp === app.name ? 'border-secondary' : 'border-border'}`}
        >
          <div className="grid min-w-0 gap-x-3 sm:grid-cols-[minmax(4.5rem,1fr)_minmax(0,3fr)] sm:items-center">
            <span className="truncate text-sm font-semibold text-text">
              {app.name}
            </span>
            <dl className="grid grid-cols-2 gap-x-2 text-xs">
              <div className="sm:flex sm:items-baseline sm:gap-2">
                <dt className="text-text-muted">GitHub</dt>
                <dd
                  className={`font-mono ${app.remoteSha !== app.deployedSha ? 'text-secondary' : ''}`}
                >
                  {app.remoteSha.slice(0, 7)}
                </dd>
              </div>
              <div className="sm:flex sm:items-baseline sm:gap-2">
                <dt className="text-text-muted">Deployed</dt>
                <dd className="font-mono">{app.deployedSha.slice(0, 7)}</dd>
              </div>
            </dl>
          </div>
          <button
            type="button"
            aria-label={`Push commit to ${app.name}`}
            disabled={running}
            onClick={() => pushCommit(app.name)}
            className={buttonClass}
          >
            Push commit
          </button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={running}
          onClick={() => setState(startSync)}
          className={buttonClass}
        >
          Run Sync
        </button>
        <button
          type="button"
          aria-label={timerPaused ? 'Resume sync timer' : 'Pause sync timer'}
          onClick={() =>
            setState((previous) => ({
              ...previous,
              timerPaused: !previous.timerPaused,
            }))
          }
          className={`${buttonClass} justify-center`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="currentColor"
            className="size-5"
          >
            <path
              d={
                timerPaused
                  ? 'M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z'
                  : 'M6.75 5.25a.75.75 0 0 1 .75-.75H9a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H7.5a.75.75 0 0 1-.75-.75V5.25Zm7.5 0A.75.75 0 0 1 15 4.5h1.5a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H15a.75.75 0 0 1-.75-.75V5.25Z'
              }
            />
          </svg>
        </button>
        <span className="text-sm tabular-nums">
          {running ? 'Sync running...' : `Sync runs in: ${secondsUntilSync}s`}
        </span>
      </div>
      <span role="status" className="sr-only">
        {running ? 'Running sync' : run > 0 ? 'Sync finished' : ''}
      </span>
      <Terminal key={run} data={session} live onProgress={onProgress} />
      <span
        ref={bottomEdge}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
      />
    </section>
  );
}
