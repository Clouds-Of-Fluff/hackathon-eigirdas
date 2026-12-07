import { useCallback, useEffect, useMemo, useState } from 'react';
import { QUESTION_BANK } from './content';
import { pickDailySet, todayKey } from './engine/daily';
import { flightAsDay, flightPath, PLANETS, TOP_LEVEL } from './engine/flight';
import { DODGE_POINTS } from './engine/games';
import { nextUnplayed } from './engine/progress';
import type { DayProgress, FlightRun, GameId } from './engine/types';
import { loadDay, loadFlight, saveDay, saveFlight } from './storage';
import { FlightIntake } from './ui/FlightIntake';
import { FlightScreen } from './ui/FlightScreen';
import { GameScreen } from './ui/GameScreen';
import { HomeScreen } from './ui/HomeScreen';
import { HowToPlay } from './ui/HowToPlay';
import { ResultsScreen } from './ui/ResultsScreen';
import { VentureCheck } from './ui/VentureCheck';

type DailyId = Exclude<GameId, 'flight'>;

type Screen =
  | { name: 'home' }
  | { name: 'how' }
  | { name: 'game'; game: DailyId }
  | { name: 'results'; game: DailyId }
  | { name: 'intake' }
  | { name: 'flight' }
  | { name: 'flightResults' };

export default function App() {
  const [dateKey, setDateKey] = useState(() => todayKey());
  const [day, setDay] = useState<DayProgress>(() => loadDay(dateKey));
  const [flight, setFlight] = useState<FlightRun | null>(() => loadFlight());
  const [notice, setNotice] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const set = useMemo(() => pickDailySet(QUESTION_BANK, dateKey), [dateKey]);

  useEffect(() => {
    saveDay(day);
  }, [day]);
  useEffect(() => {
    saveFlight(flight);
  }, [flight]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);
  // The notice sits over the answers on a phone, so it goes away by itself.
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(t);
  }, [notice]);

  const newDay = useCallback(() => {
    const key = todayKey();
    if (key === dateKey) return;
    setDateKey(key);
    setDay(loadDay(key));
    setScreen({ name: 'home' });
  }, [dateKey]);

  const open = (game: GameId) => {
    if (game === 'flight') return openFlight();
    setScreen(day.games[game]?.finished ? { name: 'results', game } : { name: 'game', game });
  };
  const openFlight = () => {
    if (!flight) return setScreen({ name: 'intake' });
    setScreen(flight.progress.finished ? { name: 'flightResults' } : { name: 'flight' });
  };
  const newFlight = () => {
    setFlight(null);
    setScreen({ name: 'intake' });
  };
  const home = () => setScreen({ name: 'home' });

  return (
    <main className="app">
      {notice && (
        <div className="notice" role="status">
          {notice}
          <button className="link" onClick={() => setNotice(null)} aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}
      {screen.name === 'home' && (
        <HomeScreen
          day={day}
          flight={flight}
          onOpen={open}
          onHowTo={() => setScreen({ name: 'how' })}
          onNewDay={newDay}
        />
      )}
      {screen.name === 'how' && <HowToPlay onBack={home} />}
      {screen.name === 'game' && (
        <GameScreen
          key={screen.game}
          game={screen.game}
          questions={set[screen.game]}
          day={day}
          setDay={setDay}
          onExit={home}
          onFinish={() => setScreen({ name: 'results', game: screen.game })}
        />
      )}
      {screen.name === 'results' && (
        <ResultsScreen
          game={screen.game}
          questions={set[screen.game]}
          day={day}
          dateKey={dateKey}
          upNext={nextUnplayed(day, screen.game)}
          onHome={home}
          onOpen={open}
        />
      )}
      {screen.name === 'intake' && (
        <FlightIntake
          onBack={home}
          onReady={(run, why) => {
            setFlight(run);
            setNotice(why ?? null);
            setScreen({ name: 'flight' });
          }}
        />
      )}
      {screen.name === 'flight' && flight && (
        <FlightScreen
          key={flight.id}
          run={flight}
          setRun={setFlight}
          onExit={home}
          onFinish={() => setScreen({ name: 'flightResults' })}
        />
      )}
      {screen.name === 'flightResults' && flight && (
        <ResultsScreen
          game="flight"
          questions={flight.questions}
          day={flightAsDay(flight)}
          dateKey={dateKey}
          upNext={nextUnplayed(day)}
          onHome={home}
          onOpen={open}
          headline={<FlightHeadline run={flight} />}
          actions={
            <button className="primary" onClick={newFlight}>
              New flight 🚀
            </button>
          }
        />
      )}
    </main>
  );
}

function FlightHeadline({ run }: { run: FlightRun }) {
  const path = flightPath(run.progress.attempts.map((a) => a.points));
  const end = PLANETS[path.level];
  const far = PLANETS[path.best];
  const dodged = run.progress.attempts.filter((a) => a.points >= DODGE_POINTS).length;
  return (
    <>
      <p className="lead">
        {run.startupName || 'You'} ended at{' '}
        <strong>
          {end.icon} {end.name}
        </strong>
        {path.best > path.level && (
          <>
            {' '}
            · got as far as {far.icon} {far.name}
          </>
        )}{' '}
        · dodged {dodged} of 7 comets
        {run.origin === 'builtin' && <span className="small muted"> (standard questions)</span>}
      </p>
      <p className="planets-found">
        {PLANETS.slice(1).map((p, i) => (
          <span key={p.id} className={i < path.best ? 'found' : 'unfound'} title={i < path.best ? p.name : 'Not found yet'}>
            {i < path.best ? p.icon : '?'}
          </span>
        ))}
        <span className="small muted">
          {' '}
          {path.best} of {TOP_LEVEL} planets found
        </span>
      </p>
      <VentureCheck run={run} />
    </>
  );
}
