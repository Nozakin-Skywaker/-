import React, { useState } from 'react';
import { ShiftConfig } from './types';
import GameCanvas from './components/GameCanvas';
import GameUI from './components/GameUI';
import { sound } from './utils/sound';
import { Sparkles, Volume2, VolumeX, Store, ArrowRight, EyeOff, ClipboardList, Flame, RefreshCw } from 'lucide-react';

const SHIFTS_DATA: ShiftConfig[] = [
  {
    day: 1,
    title: '深夜の静けさ (操作練習)',
    shiftDuration: 60, // 60s
    quotaItems: 3,
    quotaCleaning: 3,
    basePayment: 8500, // base pay
    managerSpeed: 1.4,
    managerCount: 1,
    mutterChance: 0.05,
    customerCount: 0,
    camerasEnabled: false,
  },
  {
    day: 2,
    title: '忙しいフライデー (店長あせる)',
    shiftDuration: 75,
    quotaItems: 5,
    quotaCleaning: 4,
    basePayment: 10000,
    managerSpeed: 1.9,
    managerCount: 1,
    mutterChance: 0.07,
    customerCount: 0,
    camerasEnabled: false,
  },
  {
    day: 3,
    title: '雨の深夜シフト (足跡に注意！)',
    shiftDuration: 90,
    quotaItems: 5,
    quotaCleaning: 7, // lots of damp puddles
    basePayment: 12000,
    managerSpeed: 1.7,
    managerCount: 1,
    mutterChance: 0.08,
    customerCount: 1, // customer walks around bumping you
    camerasEnabled: false,
  },
  {
    day: 4,
    title: '自動監視システム導入 (監視カメラ)',
    shiftDuration: 90,
    quotaItems: 6,
    quotaCleaning: 6,
    basePayment: 13500,
    managerSpeed: 2.1,
    managerCount: 1,
    mutterChance: 0.1,
    customerCount: 1,
    camerasEnabled: true, // triggers alarm on movement
  },
  {
    day: 5,
    title: '透明人間の極致 (深夜のダブル管理職)',
    shiftDuration: 100,
    quotaItems: 7,
    quotaCleaning: 7,
    basePayment: 16000,
    managerSpeed: 2.3, // blazing fast scan
    managerCount: 2, // 2 supervisors!
    mutterChance: 0.12,
    customerCount: 2, // busy customer crowd
    camerasEnabled: true,
  }
];

export default function App() {
  const [dayIndex, setDayIndex] = useState(0);
  const [gameStatus, setGameStatus] = useState<'intro' | 'playing' | 'day_clear' | 'day_failed' | 'victory'>('intro');
  const [currentDaySalary, setCurrentDaySalary] = useState(0);
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [dayScore, setDayScore] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  const currentShift = SHIFTS_DATA[dayIndex];

  const handleStartGame = () => {
    sound.init();
    if (!isMuted) {
      sound.startBGM();
    }
    setGameStatus('playing');
  };

  const handleDayCompleted = (earnedSalary: number, finalScore: number) => {
    setCurrentDaySalary(earnedSalary);
    setTotalEarnings(prev => prev + earnedSalary);
    setDayScore(finalScore);
    setGameStatus('day_clear');
  };

  const handleDayFailed = () => {
    setGameStatus('day_failed');
  };

  const handleNextDay = () => {
    if (dayIndex < SHIFTS_DATA.length - 1) {
      setDayIndex(prev => prev + 1);
      setGameStatus('intro');
    } else {
      setGameStatus('victory');
    }
  };

  const handleRetryDay = () => {
    setGameStatus('playing');
  };

  const handleRestartAll = () => {
    setDayIndex(0);
    setTotalEarnings(0);
    setGameStatus('intro');
  };

  const handleToggleMute = () => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  };

  return (
    <div className="h-screen h-[100dvh] overflow-hidden bg-slate-950 text-slate-100 flex flex-col items-center justify-between p-2 sm:p-4 font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
      
      {/* Top Header Navigation Navigation layout */}
      <header className="w-full max-w-4xl flex items-center justify-between mb-2 md:mb-4 bg-slate-900/60 backdrop-blur-md px-4 py-2 rounded-xl border border-slate-800 shadow-xl">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-gradient-to-tr from-cyan-500 to-emerald-400 flex items-center justify-center shadow-lg relative shrink-0">
            <EyeOff className="w-4 sm:w-5.5 h-4 sm:h-5.5 text-slate-900 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-sm sm:text-lg font-black tracking-tight text-white flex items-center gap-1.5 leading-none">
              透明人間のバイト
              <span className="bg-cyan-950/70 border border-cyan-500/50 text-[9px] sm:text-[10px] text-cyan-400 px-1.5 sm:px-2 py-0.5 rounded-full font-mono uppercase font-black">
                Day {dayIndex + 1}
              </span>
            </h1>
            <p className="text-[8px] sm:text-[10px] text-slate-400 mt-1 font-medium">
              ステルス・深夜コンビニ業務シミュレーター
            </p>
          </div>
        </div>

        {/* Global Toolbar buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={handleToggleMute}
            className={`cursor-pointer p-1.5 sm:p-2 rounded-lg sm:rounded-xl border transition-all duration-150 flex items-center justify-center ${
              isMuted 
                ? 'bg-rose-950/50 border-rose-800 text-rose-400 hover:bg-rose-900/50' 
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title={isMuted ? 'ミュート解除' : 'ミュート'}
          >
            {isMuted ? <VolumeX className="w-3.5 sm:w-4.5 h-3.5 sm:h-4.5" /> : <Volume2 className="w-3.5 sm:w-4.5 h-3.5 sm:h-4.5" />}
          </button>
          
          <div className="hidden sm:flex flex-col items-end px-3 py-1 bg-slate-950 rounded-xl border border-slate-800 text-[10px] font-bold">
            <span className="text-slate-500 leading-none uppercase">貯蓄額 SAVINGS</span>
            <span className="text-yellow-400 text-xs font-black font-mono mt-0.5">
              ¥{totalEarnings.toLocaleString()}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Stage container */}
      <main className="w-full max-w-4xl flex flex-col items-center justify-center flex-grow overflow-hidden relative">
        {gameStatus === 'playing' ? (
          <GameCanvas
            shift={currentShift}
            gameStatus={gameStatus}
            onDayCompleted={handleDayCompleted}
            onDayFailed={handleDayFailed}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
            dayScore={dayScore}
            setDayScore={setDayScore}
          />
        ) : (
          <GameUI
            shift={currentShift}
            gameStatus={gameStatus}
            onStartGame={handleStartGame}
            onNextDay={handleNextDay}
            onRetryDay={handleRetryDay}
            onRestartAll={handleRestartAll}
            earnedSalary={currentDaySalary}
            totalEarnings={totalEarnings}
            caughtAmt={0}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
          />
        )}
      </main>

      {/* Footer information section - Hide during active shift gameplay to save vertical screen space */}
      {gameStatus !== 'playing' && (
        <footer className="w-full max-w-4xl mt-2 pt-1.5 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-1 text-[9px] sm:text-[11px] text-slate-500 font-medium shrink-0">
          <div className="flex items-center gap-1">
            <Store className="w-3 sm:w-4 h-3 sm:h-4 text-cyan-600" />
            <span>深夜コンビニエンスストア「CLOAK-MART」夜勤シフト</span>
          </div>
          <p className="font-mono">
            &copy; 2026 透明人間労働組合. All rights reserved.
          </p>
        </footer>
      )}
    </div>
  );
}
