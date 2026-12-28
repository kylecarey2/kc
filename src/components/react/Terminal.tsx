import { memo, useEffect, useMemo, useRef, useState } from 'react';

export interface TerminalData {
  user: string;
  machine: string;
  events: {
    // wait advances playback without adding a transcript line
    type: string;
    text: string;
    // delay before this event in milliseconds
    time?: number;
  }[];
}

interface Props {
  data: TerminalData;
  // live sessions begin immediately and do not animate command typing
  live?: boolean;
  onProgress?: (completedEvents: number) => void;
  onReplayReadyChange?: (ready: boolean) => void;
}

const WPM = 107;
const keyDelay = 60_000 / (WPM * 5);
const ansiColors = [
  'text-gray-500',
  'text-red-400',
  'text-primary',
  'text-yellow-400',
  'text-blue-400',
  'text-purple-400',
  'text-secondary',
  'text-text-secondary',
  'text-text-muted',
  'text-red-300',
  'text-green-300',
  'text-yellow-300',
  'text-blue-300',
  'text-purple-300',
  'text-cyan-300',
  'text-text',
];
const ansiCsi = /\x1b\[([0-?]*)([ -/]*)([@-~])/g;

function renderOutput(text: string) {
  const chunks = [];
  let start = 0;
  let color: string | undefined;

  for (const match of text.matchAll(ansiCsi)) {
    const [sequence, parameters, intermediate, final] = match;
    const { index } = match;
    if (index > start) {
      chunks.push(
        <span key={start} className={color}>
          {text.slice(start, index)}
        </span>,
      );
    }
    start = index + sequence.length;
    if (final !== 'm' || intermediate) continue;

    const codes = parameters.split(';').map(Number);
    for (let i = 0; i < codes.length; i++) {
      const code = codes[i];
      if (code === 0 || code === 39) color = undefined;
      else if (code >= 30 && code <= 37) color = ansiColors[code - 30];
      else if (code >= 90 && code <= 97) color = ansiColors[code - 90 + 8];
      else if (code === 38 || code === 48 || code === 58) {
        // skip extended color values so they are not read as separate codes
        if (codes[i + 1] === 5) i += 2;
        else if (codes[i + 1] === 2) i += 4;
      }
    }
  }

  if (start === 0) return text;
  if (start < text.length) {
    chunks.push(
      <span key={start} className={color}>
        {text.slice(start)}
      </span>,
    );
  }
  return chunks;
}

function Terminal({
  data,
  live = false,
  onProgress,
  onReplayReadyChange,
}: Props) {
  const { user, machine, events } = data;
  const transcript = useMemo(
    () =>
      events.map(({ type, text }) =>
        type === 'command' ? text : renderOutput(text),
      ),
    [events],
  );
  const terminal = useRef<HTMLDivElement>(null);
  const followOutput = useRef(true);
  const [inView, setInView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);
  const [{ index, typed }, setProgress] = useState({ index: 0, typed: 0 });
  const event = events[index];
  const completedEvents = reducedMotion ? events.length : index;
  const replayReady = !event && !reducedMotion && events.length > 0;
  const prompt = (
    <span className="text-primary">{`${user}@${machine}:~$ `}</span>
  );

  useEffect(() => {
    const panel = terminal.current;
    if (!panel || live) return;

    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting);
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [live]);

  useEffect(() => {
    setReducedMotion(
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
  }, []);

  useEffect(() => {
    if ((!live && !inView) || reducedMotion !== false || !event) return;

    const delay =
      typed === 0
        ? (event.time ?? 300)
        : keyDelay * (0.4 + Math.random() * 0.8);
    const timer = window.setTimeout(() => {
      if (!live && event.type === 'command' && typed < event.text.length) {
        // advance by a full unicode code point
        const next =
          typed + ((event.text.codePointAt(typed) ?? 0) > 0xffff ? 2 : 1);
        if (next < event.text.length) {
          setProgress({ index, typed: next });
          return;
        }
      }
      setProgress({ index: index + 1, typed: 0 });
    }, delay);

    return () => window.clearTimeout(timer);
  }, [event, index, inView, live, reducedMotion, typed]);

  useEffect(() => {
    const panel = terminal.current;
    if (panel && followOutput.current && !reducedMotion) {
      panel.scrollTop = panel.scrollHeight;
    }
  }, [index, reducedMotion, typed]);

  useEffect(() => {
    onProgress?.(completedEvents);
  }, [completedEvents, onProgress]);

  useEffect(() => {
    onReplayReadyChange?.(replayReady);
  }, [onReplayReadyChange, replayReady]);

  return (
    <div
      ref={terminal}
      role="region"
      aria-label="Terminal transcript"
      tabIndex={0}
      className="h-48 overflow-y-auto rounded-lg border border-border bg-bg p-3 font-mono text-xs leading-relaxed wrap-anywhere whitespace-pre-wrap text-text-secondary scrollbar-thin [scrollbar-color:var(--color-text-muted)_transparent] focus-visible:outline-2 focus-visible:outline-primary sm:h-56 sm:text-sm"
      onScroll={({ currentTarget: panel }) => {
        followOutput.current =
          panel.scrollHeight - panel.clientHeight - panel.scrollTop < 2;
      }}
    >
      {events.slice(0, completedEvents).map((line, i) =>
        line.type === 'wait' ? null : (
          <div key={i} className="min-h-lh">
            {line.type === 'command' && prompt}
            {transcript[i]}
          </div>
        ),
      )}
      {!live && !reducedMotion && event?.type === 'command' && (
        <div>
          {prompt}
          {event.text.slice(0, typed)}
        </div>
      )}
    </div>
  );
}

export default memo(Terminal);
