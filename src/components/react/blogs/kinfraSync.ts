import type { TerminalData } from '../Terminal';

interface SyncApp {
  name: string;
  remoteSha: string;
  deployedSha: string;
  hasProxy: boolean;
  startupMs: number;
}

type SyncEvent = TerminalData['events'][number] & {
  app?: string;
  deployedSha?: string;
};

interface SyncSession extends TerminalData {
  events: SyncEvent[];
}

// mapping
function registeredApp(
  name: string,
  sha: string,
  hasProxy: boolean,
  startupMs: number,
): SyncApp {
  return { name, remoteSha: sha, deployedSha: sha, hasProxy, startupMs };
}

export const initialApps = [
  registeredApp(
    'kygle',
    '53ad1c842dfc309bf8c512a047c7e097b611e526',
    true,
    6_000,
  ),
  registeredApp(
    'kc-api',
    '8a27df6e2c9b14053dbe7c16cf79b2e8a11856c4',
    true,
    3_000,
  ),
  registeredApp(
    'crawler',
    'b6d345e19e1b0c42ad8c73824faef52d0c8b3a61',
    false,
    2_000,
  ),
];

export const emptySession: SyncSession = {
  user: 'demo',
  machine: 'kinfra',
  events: [],
};

export function randomCommit() {
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join(''); // random sha
}

function log(text: string, success = false) {
  return `${success ? '\x1b[32m[S]' : '\x1b[34m[!]'}\x1b[0m ${text}`;
}

export function createSyncSession(apps: readonly SyncApp[]): SyncSession {
  // generate the simulated commands/events of a kinfra sync
  const events: SyncEvent[] = [
    { type: 'command', text: 'kinfra sync', time: 0 },
  ];
  let deployed = 0;

  for (const { name, remoteSha, deployedSha, hasProxy, startupMs } of apps) {
    // this funciton will add the messages in the steps with specified data
    function step(time: number, text = '', commit?: string) {
      events.push({
        type: text ? 'output' : 'wait',
        text,
        time,
        app: name,
        deployedSha: commit,
      });
    }

    // branch checks and configuration validation are silent at normal log levels
    step(100);
    if (remoteSha === deployedSha) continue;

    // first part of the log based on real kinfra output
    const shortSha = remoteSha.slice(0, 7);
    step(0, log(`${name}: Deploying commit ${shortSha}`));
    step(340, log(`${name}: Checked out commit ${shortSha}`, true));
    step(730);

    // if it's networked app then show that output
    if (hasProxy)
      step(0, log(`${name}: Preparing Compose networking override`));
    step(75, log(`${name}: Starting containers and waiting for startup`));
    step(startupMs, log(`${name}: Deployed containers`, true));
    // kinfra reloads a running caddy even when the app has no proxy routes
    step(75, log(`${name}: Updating Caddy proxy configuration`));
    step(
      250,
      [
        log('Reloading Caddy proxy configuration'),
        log('Reloaded Caddy proxy configuration', true),
        log(`${name}: Updated Caddy proxy configuration`, true),
      ].join('\n'),
    );
    step(150, log(`${name}: Deployment complete`, true), remoteSha);
    deployed++;
  }

  // final summary log based on real kinfra output
  events.push({
    type: 'output',
    text: log(
      `Sync finished: ${deployed} deployed, ${apps.length - deployed} unchanged, 0 paused, 0 cooling down, 0 failed`,
    ),
    time: 10,
  });

  return { ...emptySession, events };
}

export function applyCompletedDeployments(apps: SyncApp[], steps: SyncEvent[]) {
  for (const { app, deployedSha } of steps) {
    if (deployedSha) {
      apps = apps.map((entry) =>
        entry.name === app ? { ...entry, deployedSha } : entry,
      );
    }
  }
  return apps;
}
