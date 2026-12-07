import { useEffect, useState } from 'react';
import type { GameState } from './engine/types';
import { loadGame, saveGame } from './storage';
import { SetupScreen } from './ui/SetupScreen';
import { WorldScreen } from './ui/WorldScreen';
import { GameOverScreen } from './ui/GameOverScreen';

export default function App() {
  const [game, setGame] = useState<GameState | null>(() => loadGame());

  useEffect(() => saveGame(game), [game]);

  const restart = () => {
    if (game?.status === 'playing' && !confirm('Abandon this game and start over?')) return;
    setGame(null);
  };

  return (
    <main className="app">
      {!game && <SetupScreen onStart={setGame} />}
      {game?.status === 'playing' && <WorldScreen game={game} setGame={setGame} onRestart={restart} />}
      {game?.status === 'gameover' && <GameOverScreen game={game} onRestart={restart} />}
    </main>
  );
}
