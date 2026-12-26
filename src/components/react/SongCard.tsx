import { useState, useEffect, useCallback, useRef } from 'react';
import ProgressBar from './ProgressBar';

interface SpotifyData {
  SongName: string;
  SongArtists: string[];
  Album: string;
  AlbumArt: string;
  Progress: number;
  Duration: number;
  Playing: boolean;
}

export default function SongCard() {
  const [currentSong, setCurrentSong] = useState<SpotifyData>();
  const [lastSyncedAt, setLastSyncedAt] = useState(0);
  const [infoOpen, setInfoOpen] = useState(false);
  const requestInFlight = useRef(false);

  const getSong = useCallback(async () => {
    if (requestInFlight.current) return;

    requestInFlight.current = true;

    try {
      const response = await fetch('https://api.kygle.xyz/api/song');
      const data: SpotifyData = await response.json();
      // console.log(data);

      setCurrentSong(data);
      setLastSyncedAt(Date.now());
    } catch (e) {
      // fallback to something like kyle is an idiot
      const data: SpotifyData = {
        SongName: 'Kyle is an Idiot',
        SongArtists: ['Kyle Carey'],
        Album: 'Uh Oh',
        AlbumArt: '/images/uh-oh.png',
        Progress: 0,
        Duration: 0,
        Playing: false,
      };
      setCurrentSong(data);
      setLastSyncedAt(Date.now());
      console.error(e);
    } finally {
      requestInFlight.current = false;
    }
  }, []);

  useEffect(() => {
    getSong();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        getSong();
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);

    return () =>
      window.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [getSong]);

  useEffect(() => {
    if (!currentSong || !lastSyncedAt) return;

    const timeRemaining = currentSong.Playing
      ? Math.max(currentSong.Duration - currentSong.Progress + 500, 5000)
      : 60000;

    const timeout = setTimeout(() => {
      getSong();
    }, timeRemaining);

    return () => clearTimeout(timeout);
  }, [currentSong?.Playing, currentSong?.Duration, lastSyncedAt, getSong]);

  useEffect(() => {
    if (!currentSong?.Playing) return;

    const interval = setInterval(() => {
      setCurrentSong((prev) => {
        if (!prev) return prev;

        if (prev.Progress >= prev.Duration) return prev;

        return {
          ...prev,
          Progress: Math.min(prev.Progress + 100, prev.Duration),
        };
      });
    }, 100);

    return () => clearInterval(interval);
  }, [currentSong?.Playing]);

  const artistText = currentSong?.SongArtists.join(', ');

  const handleInfoClick = () => {
    if (!window.matchMedia('(max-width: 639px)').matches) return;

    setInfoOpen((open) => !open);
  };

  return (
    <div className="@container relative max-w-full overflow-hidden rounded-2xl border-2 border-border bg-bg-secondary p-4 text-text">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 @md:flex @md:gap-4">
        <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-bg @md:size-28 @md:rounded-2xl @md:bg-transparent">
          {currentSong?.AlbumArt && (
            <img
              src={currentSong.AlbumArt}
              alt={currentSong.Album}
              loading="lazy"
              className="size-full select-none object-cover @md:object-fill"
            />
          )}
        </div>
        <div className="contents @md:block @md:min-w-0 @md:flex-1">
          <div className="min-w-0 @md:mb-2">
            <div className="flex min-w-0 items-start gap-2">
              <div className="relative min-w-0 flex-1">
                <h1 className="no-scrollbar overflow-x-auto pr-4 text-lg whitespace-nowrap @md:pr-10 @md:text-2xl">
                  {currentSong?.SongName}
                </h1>
                <div className="pointer-events-none absolute inset-y-0 right-0 w-4 bg-linear-to-l from-bg-secondary to-transparent @md:w-10 @md:from-50%" />
              </div>
              <div className="group relative z-20 mt-1 shrink-0 hover:bg-bg/50 rounded-sm">
                <button
                  type="button"
                  aria-label="Currently listening to"
                  aria-expanded={infoOpen}
                  onClick={handleInfoClick}
                  className="flex size-6 items-center justify-center"
                >
                  <img
                    src="/spotify.svg"
                    alt=""
                    loading="lazy"
                    className="size-5 object-contain"
                  />
                </button>
                <div
                  className={`pointer-events-none absolute right-0 top-full mt-2 whitespace-nowrap rounded bg-bg p-2 font-sans text-xs text-text-secondary shadow-lg transition-opacity sm:opacity-0 sm:group-hover:opacity-100 ${
                    infoOpen ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  What I'm listening to on Spotify
                </div>
              </div>
            </div>
            <div className="relative min-w-0">
              <p className="no-scrollbar overflow-x-auto pr-4 font-sans text-sm whitespace-nowrap text-text-secondary @md:pr-10 @md:text-lg">
                {artistText}
              </p>
              <div className="pointer-events-none absolute inset-y-0 right-0 w-4 bg-linear-to-l from-bg-secondary to-transparent @md:w-10 @md:from-50%" />
            </div>
          </div>
          <div className="col-span-2">
            <ProgressBar
              progress={currentSong?.Progress ?? 0}
              duration={currentSong?.Duration ?? 0}
              playing={currentSong?.Playing ?? false}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
