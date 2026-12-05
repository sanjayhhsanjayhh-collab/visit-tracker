import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getLocalHighScore, saveLocalHighScore } from '../../lib/visitorId';

type Point = { x: number; y: number };
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type GameStatus = 'IDLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

const GRID_SIZE = 18;
const CANVAS_PX = 360;
const CELL_PX = CANVAS_PX / GRID_SIZE;
const INITIAL_SPEED_MS = 145;
const MIN_SPEED_MS = 72;

const INITIAL_SNAKE: Point[] = [
  { x: 9, y: 9 },
  { x: 8, y: 9 },
  { x: 7, y: 9 },
];

const OPPOSITE: Record<Direction, Direction> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

function spawnFood(snake: Point[]): Point {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  const available: Point[] = [];
  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      if (!occupied.has(`${x},${y}`)) {
        available.push({ x, y });
      }
    }
  }
  if (available.length === 0) return { x: 0, y: 0 };
  return available[Math.floor(Math.random() * available.length)];
}

interface SnakeGameProps {
  onGameStart?: () => void;
  onScoreChange?: (score: number, isGameOver: boolean) => void;
}

export function SnakeGame({ onGameStart, onScoreChange }: SnakeGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [status, setStatus] = useState<GameStatus>('IDLE');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState<number>(() => getLocalHighScore());

  const snakeRef = useRef<Point[]>(INITIAL_SNAKE);
  const foodRef = useRef<Point>({ x: 13, y: 9 });
  const dirRef = useRef<Direction>('RIGHT');
  const nextDirRef = useRef<Direction>('RIGHT');
  const scoreRef = useRef(0);
  const statusRef = useRef<GameStatus>('IDLE');

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#0D0D14';
    ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);

    // Subtle grid dots
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    for (let x = 0; x < GRID_SIZE; x++) {
      for (let y = 0; y < GRID_SIZE; y++) {
        ctx.beginPath();
        ctx.arc(
          x * CELL_PX + CELL_PX / 2,
          y * CELL_PX + CELL_PX / 2,
          1,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }

    // Food ball with soft glow
    const food = foodRef.current;
    const fx = food.x * CELL_PX + CELL_PX / 2;
    const fy = food.y * CELL_PX + CELL_PX / 2;

    const glow = ctx.createRadialGradient(fx, fy, 2, fx, fy, CELL_PX * 0.9);
    glow.addColorStop(0, 'rgba(52, 211, 153, 0.95)');
    glow.addColorStop(0.5, 'rgba(16, 185, 129, 0.35)');
    glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(fx, fy, CELL_PX * 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#34D399';
    ctx.beginPath();
    ctx.arc(fx, fy, CELL_PX * 0.34, 0, Math.PI * 2);
    ctx.fill();

    // Snake segments
    const snake = snakeRef.current;
    snake.forEach((seg, index) => {
      const isHead = index === 0;
      const pad = isHead ? 1.5 : 2.5;
      const rx = seg.x * CELL_PX + pad;
      const ry = seg.y * CELL_PX + pad;
      const size = CELL_PX - pad * 2;
      const radius = isHead ? 6 : 5;

      const t = index / Math.max(1, snake.length - 1);
      ctx.fillStyle = isHead
        ? '#A78BFA'
        : `rgba(${Math.round(139 - t * 40)}, ${Math.round(92 + t * 10)}, 246, ${Math.max(
            0.45,
            1 - t * 0.45
          )})`;

      ctx.beginPath();
      ctx.roundRect(rx, ry, size, size, radius);
      ctx.fill();

      if (isHead) {
        // Subtle eyes
        ctx.fillStyle = '#0B0B0F';
        const eyeSize = 2;
        const cx = seg.x * CELL_PX + CELL_PX / 2;
        const cy = seg.y * CELL_PX + CELL_PX / 2;
        if (dirRef.current === 'LEFT' || dirRef.current === 'RIGHT') {
          const ox = dirRef.current === 'RIGHT' ? 3 : -3;
          ctx.beginPath();
          ctx.arc(cx + ox, cy - 3.5, eyeSize, 0, Math.PI * 2);
          ctx.arc(cx + ox, cy + 3.5, eyeSize, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const oy = dirRef.current === 'DOWN' ? 3 : -3;
          ctx.beginPath();
          ctx.arc(cx - 3.5, cy + oy, eyeSize, 0, Math.PI * 2);
          ctx.arc(cx + 3.5, cy + oy, eyeSize, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }, []);

  const resetState = useCallback(() => {
    snakeRef.current = [...INITIAL_SNAKE];
    foodRef.current = spawnFood(INITIAL_SNAKE);
    dirRef.current = 'RIGHT';
    nextDirRef.current = 'RIGHT';
    scoreRef.current = 0;
    setScore(0);
    drawBoard();
  }, [drawBoard]);

  const startGame = useCallback(() => {
    if (statusRef.current === 'GAME_OVER' || statusRef.current === 'IDLE') {
      resetState();
    }
    setStatus('PLAYING');
    onGameStart?.();
  }, [onGameStart, resetState]);

  const restartGame = useCallback(() => {
    resetState();
    setStatus('PLAYING');
    onGameStart?.();
  }, [onGameStart, resetState]);

  const togglePause = useCallback(() => {
    setStatus((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  const changeDirection = useCallback((newDir: Direction) => {
    if (statusRef.current === 'IDLE') {
      resetState();
      setStatus('PLAYING');
      onGameStart?.();
    }
    if (statusRef.current !== 'PLAYING') return;
    if (OPPOSITE[dirRef.current] !== newDir) {
      nextDirRef.current = newDir;
    }
  }, [onGameStart, resetState]);

  // Initial render
  useEffect(() => {
    drawBoard();
  }, [drawBoard]);

  // Game loop
  useEffect(() => {
    if (status !== 'PLAYING') return;

    const speed = Math.max(MIN_SPEED_MS, INITIAL_SPEED_MS - Math.floor(score / 20) * 6);
    const timer = window.setInterval(() => {
      const currentSnake = snakeRef.current;
      const direction = nextDirRef.current;
      dirRef.current = direction;

      const head = currentSnake[0];
      const nextHead: Point = {
        x: head.x + (direction === 'RIGHT' ? 1 : direction === 'LEFT' ? -1 : 0),
        y: head.y + (direction === 'DOWN' ? 1 : direction === 'UP' ? -1 : 0),
      };

      const hitWall =
        nextHead.x < 0 ||
        nextHead.x >= GRID_SIZE ||
        nextHead.y < 0 ||
        nextHead.y >= GRID_SIZE;

      const ateFood =
        nextHead.x === foodRef.current.x && nextHead.y === foodRef.current.y;

      const bodyToCheck = ateFood ? currentSnake : currentSnake.slice(0, -1);
      const hitSelf = bodyToCheck.some(
        (seg) => seg.x === nextHead.x && seg.y === nextHead.y
      );

      if (hitWall || hitSelf) {
        setStatus('GAME_OVER');
        const best = saveLocalHighScore(scoreRef.current);
        setHighScore(best);
        onScoreChange?.(scoreRef.current, true);
        return;
      }

      const nextSnake = ateFood
        ? [nextHead, ...currentSnake]
        : [nextHead, ...currentSnake.slice(0, -1)];
      snakeRef.current = nextSnake;

      if (ateFood) {
        const nextScore = scoreRef.current + 10;
        scoreRef.current = nextScore;
        setScore(nextScore);
        const best = saveLocalHighScore(nextScore);
        setHighScore(best);
        foodRef.current = spawnFood(nextSnake);
        onScoreChange?.(nextScore, false);
      }

      drawBoard();
    }, speed);

    return () => window.clearInterval(timer);
  }, [status, score, drawBoard, onScoreChange]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea') return;

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault();
          changeDirection('UP');
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault();
          changeDirection('DOWN');
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          changeDirection('LEFT');
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          changeDirection('RIGHT');
          break;
        case ' ':
          if (statusRef.current === 'PLAYING' || statusRef.current === 'PAUSED') {
            e.preventDefault();
            togglePause();
          }
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [changeDirection, togglePause]);

  return (
    <div className="glass-card rounded-3xl p-4 sm:p-6">
      {/* Top Score Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-4">
          <div className="rounded-2xl bg-[#0B0B0F] border border-white/[0.07] px-4 py-2">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
              Score
            </span>
            <span className="text-xl font-bold font-mono text-white" data-testid="snake-score">
              {score}
            </span>
          </div>
          <div className="rounded-2xl bg-[#0B0B0F] border border-white/[0.07] px-4 py-2 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" />
            <div>
              <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                Best
              </span>
              <span className="text-xl font-bold font-mono text-amber-300">{highScore}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {status === 'IDLE' || status === 'GAME_OVER' ? (
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-1.5 rounded-xl accent-gradient px-4 py-2 text-sm font-semibold text-white shadow-glow hover:opacity-95 transition"
            >
              <Play className="h-4 w-4" />
              <span>{status === 'GAME_OVER' ? 'Play Again' : 'Start'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white hover:bg-white/[0.1] transition"
            >
              {status === 'PAUSED' ? (
                <>
                  <Play className="h-4 w-4" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4" />
                  <span>Pause</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={restartGame}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white transition"
            aria-label="Restart game"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="hidden sm:inline">Restart</span>
          </button>
        </div>
      </div>

      {/* Canvas Container */}
      <div
        className="relative mx-auto w-full max-w-[360px] aspect-square rounded-2xl overflow-hidden border border-white/10 bg-[#0D0D14] touch-none select-none"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          if (!touchStartRef.current) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchStartRef.current.x;
          const dy = t.clientY - touchStartRef.current.y;
          touchStartRef.current = null;
          if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            changeDirection(dx > 0 ? 'RIGHT' : 'LEFT');
          } else {
            changeDirection(dy > 0 ? 'DOWN' : 'UP');
          }
        }}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_PX}
          height={CANVAS_PX}
          className="h-full w-full block"
        />

        {status === 'IDLE' && (
          <div className="absolute inset-0 bg-[#0B0B0F]/75 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <div className="h-12 w-12 rounded-2xl accent-gradient flex items-center justify-center mb-3 shadow-glow">
              <Play className="h-6 w-6 text-white ml-0.5" />
            </div>
            <h3 className="text-lg font-bold text-white">Snake &amp; Ball</h3>
            <p className="mt-1 text-xs text-slate-300 max-w-[230px]">
              Collect glowing orbs to grow your snake. Use Arrow keys, WASD, or swipe/tap below.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 rounded-xl accent-gradient px-5 py-2.5 text-sm font-semibold text-white shadow-glow hover:opacity-95 transition"
            >
              Start Game
            </button>
          </div>
        )}

        {status === 'PAUSED' && (
          <div className="absolute inset-0 bg-[#0B0B0F]/75 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <h3 className="text-lg font-bold text-white">Game Paused</h3>
            <button
              type="button"
              onClick={togglePause}
              className="mt-4 rounded-xl accent-gradient px-5 py-2.5 text-sm font-semibold text-white shadow-glow"
            >
              Resume
            </button>
          </div>
        )}

        {status === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#0B0B0F]/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <span className="text-xs uppercase tracking-widest text-rose-400 font-semibold">
              Game Over
            </span>
            <p className="mt-2 text-3xl font-extrabold text-white font-mono">{score}</p>
            <p className="text-xs text-slate-400 mt-1">Local High Score: {highScore}</p>
            <button
              type="button"
              onClick={restartGame}
              className="mt-5 inline-flex items-center gap-2 rounded-xl accent-gradient px-5 py-2.5 text-sm font-semibold text-white shadow-glow hover:opacity-95 transition"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Play Again</span>
            </button>
          </div>
        )}
      </div>

      {/* Mobile Touch D-Pad */}
      <div className="mt-5 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => changeDirection('UP')}
          className="h-12 w-14 rounded-xl border border-white/10 bg-[#1B1B26] active:bg-[#8B5CF6]/40 flex items-center justify-center text-slate-200 transition"
          aria-label="Move up"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => changeDirection('LEFT')}
            className="h-12 w-14 rounded-xl border border-white/10 bg-[#1B1B26] active:bg-[#8B5CF6]/40 flex items-center justify-center text-slate-200 transition"
            aria-label="Move left"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => changeDirection('DOWN')}
            className="h-12 w-14 rounded-xl border border-white/10 bg-[#1B1B26] active:bg-[#8B5CF6]/40 flex items-center justify-center text-slate-200 transition"
            aria-label="Move down"
          >
            <ArrowDown className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => changeDirection('RIGHT')}
            className="h-12 w-14 rounded-xl border border-white/10 bg-[#1B1B26] active:bg-[#8B5CF6]/40 flex items-center justify-center text-slate-200 transition"
            aria-label="Move right"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
        <p className="text-[11px] text-slate-500 mt-1">
          Keyboard: Arrows / WASD / Space · Mobile: Swipe or D-Pad
        </p>
      </div>
    </div>
  );
}
