import { useCallback, useEffect, useMemo, useState } from 'react';
import { QUESTION_BANK } from './content';
import { pickDailySet, todayKey } from './engine/daily';
import type { DayProgress, GameId } from './engine/types';
import { loadDay, saveDay } from './storage';
import { GameScreen } from './ui/GameScreen';
import { HomeScreen } from './ui/HomeScreen';
import { HowToPlay } from './ui/HowToPlay';
import { ResultsScreen } from './ui/ResultsScreen';

type Screen = { name: 'home' } | { name: 'how' } | { name: 'game'; game: GameId } | { name: 'results'; game: GameId };

export default function App() {
  const [dateKey, setDateKey] = useState(() => todayKey());
  const [day, setDay] = useState<DayProgress>(() => loadDay(dateKey));
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const set = useMemo(() => pickDailySet(QUESTION_BANK, dateKey), [dateKey]);

  useEffect(() => {
    saveDay(day);
  }, [day]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  const newDay = useCallback(() => {
    const key = todayKey();
    if (key === dateKey) return;
    setDateKey(key);
    setDay(loadDay(key));
    setScreen({ name: 'home' });
  }, [dateKey]);

  const open = (game: GameId) =>
    setScreen(day.games[game]?.finished ? { name: 'results', game } : { name: 'game', game });
  const home = () => setScreen({ name: 'home' });

  return (
    <main className="app">
      {screen.name === 'home' && (
        <HomeScreen day={day} onOpen={open} onHowTo={() => setScreen({ name: 'how' })} onNewDay={newDay} />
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
        <ResultsScreen game={screen.game} questions={set[screen.game]} day={day} onHome={home} onOpen={open} />
      )}
    </main>
  );
}
