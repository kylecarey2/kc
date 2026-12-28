import { useState } from 'react';
import Terminal, { type TerminalData } from './Terminal';

interface Props {
  name: string;
  data: TerminalData;
}

export default function TerminalDemo({ name, data }: Props) {
  const [replayReady, setReplayReady] = useState(false);
  const [run, setRun] = useState(0);

  return (
    <section
      aria-label={name}
      className="my-4 min-w-0 rounded-xl border-2 border-border bg-bg-secondary p-2 sm:p-3"
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="text-xl text-text [font-family:var(--default-font-family)]">
          {name}
        </div>
        <button
          type="button"
          aria-label={`Replay ${name}`}
          disabled={!replayReady}
          className="flex size-6 shrink-0 items-center justify-center rounded-md text-text enabled:cursor-pointer enabled:hover:bg-hover enabled:hover:text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:text-text-muted transition-colors"
          onClick={() => {
            setReplayReady(false);
            setRun((value) => value + 1);
          }}
        >
          <svg
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="size-5"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
            />
          </svg>
        </button>
      </div>
      <Terminal key={run} data={data} onReplayReadyChange={setReplayReady} />
    </section>
  );
}
