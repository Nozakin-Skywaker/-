import React from 'react';
import { ShiftConfig } from '../types';
import { sound } from '../utils/sound';
import { Sparkles, Play, ShieldAlert, BadgeInfo, Star, ArrowRight, Award } from 'lucide-react';

interface GameUIProps {
  shift: ShiftConfig;
  gameStatus: 'intro' | 'playing' | 'day_clear' | 'day_failed' | 'victory';
  onStartGame: () => void;
  onNextDay: () => void;
  onRetryDay: () => void;
  onRestartAll: () => void;
  earnedSalary: number;
  totalEarnings: number;
  caughtAmt: number;
  isMuted: boolean;
  onToggleMute: () => void;
}

export default function GameUI({
  shift,
  gameStatus,
  onStartGame,
  onNextDay,
  onRetryDay,
  onRestartAll,
  earnedSalary,
  totalEarnings,
  isMuted,
  onToggleMute,
}: GameUIProps) {

  // Generate ranks rating
  const getDailyRank = (earned: number) => {
    if (earned >= shift.basePayment + 6000) return { title: '👑 神の領域 (S+ Rank)', color: 'text-amber-400' };
    if (earned >= shift.basePayment + 3000) return { title: '⭐ 一流社員 (A Rank)', color: 'text-emerald-400' };
    if (earned >= shift.basePayment) return { title: '👍 平均的透明人間 (B Rank)', color: 'text-blue-400' };
    return { title: '⚠️ 給与泥棒 (C/D Rank)', color: 'text-rose-400' };
  };

  const currentRank = getDailyRank(earnedSalary);

  if (gameStatus === 'intro') {
    return (
      <div className="flex flex-col items-center justify-center p-3 bg-slate-900/95 border border-slate-800 rounded-xl shadow-2xl text-slate-100 max-w-sm w-full text-center select-none shrink-0 mx-auto">
        {/* Animated invisibility hoodie/glasses icon */}
        <div className="relative w-10 h-10 mb-1 flex items-center justify-center bg-slate-950 rounded-full border border-dashed border-cyan-500/80 p-0.5 shrink-0">
          <div className="w-5 h-2 border border-slate-300 rounded-full relative flex items-center justify-between px-0.5 opacity-80 z-10">
            <span className="w-1.5 h-1.5 bg-slate-100 rounded-full border border-slate-800" />
            <span className="w-1.5 h-0.5 bg-slate-300" />
            <span className="w-1.5 h-1.5 bg-slate-100 rounded-full border border-slate-800" />
          </div>
        </div>

        <h1 className="text-sm sm:text-base font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-sky-300 tracking-tight mb-0.5 font-sans">
          透明人間のバイト
        </h1>
        <p className="text-[8px] sm:text-[9px] text-slate-400 mb-1 pb-0.5 border-b border-slate-800/80 w-full tracking-wide uppercase font-mono">
          - Stealth Action Part-time Job Simulator -
        </p>

        {/* Narrative background block */}
        <div className="bg-slate-950/40 p-2.5 rounded-lg border border-slate-800/60 text-left mb-1.5 text-[9.5px] leading-relaxed text-slate-300 w-full">
          <p className="mb-0.5 text-cyan-400 font-bold flex items-center gap-1 text-[8.5px]">
            <Sparkles className="w-2.5 h-2.5" /> ストーリー:
          </p>
          <p>
            生計を立てるためにコンビニの深夜バイトを始めたあなた。
            しかし、あなたは生まれきっての<span className="text-cyan-300 font-bold">「透明人間」</span>。
            動き回ると空気が乱れて<span className="text-amber-400 font-bold">うっすら見えてしまいます。</span>
            静止して気配を消し、店長に見つからずに商品を補充し、床をそうじしましょう！
          </p>
        </div>

        {/* Shift detail stats card */}
        <div className="w-full bg-slate-950/75 p-2 rounded-lg border border-slate-800/80 mb-2.5 text-left">
          <h3 className="text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-1">
            <BadgeInfo className="w-2.5 h-2.5 text-cyan-500" /> シフト勤務要件
          </h3>
          <div className="grid grid-cols-2 gap-1 text-[9px]">
            <div className="bg-slate-900/95 px-1.5 py-0.5 rounded border border-slate-800/85">
              <span className="text-slate-400 block text-[7.5px] leading-none mb-0.5">勤務シフト:</span>
              <span className="font-bold text-slate-200">{shift.title}</span>
            </div>
            <div className="bg-slate-900/95 px-1.5 py-0.5 rounded border border-slate-800/85">
              <span className="text-slate-400 block text-[7.5px] leading-none mb-0.5">基本日給:</span>
              <span className="font-bold text-yellow-500">¥{shift.basePayment.toLocaleString()}</span>
            </div>
            <div className="bg-slate-900/95 px-1.5 py-0.5 rounded border border-slate-800/85">
              <span className="text-slate-400 block text-[7.5px] leading-none mb-0.5">陳列目標:</span>
              <span className="font-bold text-cyan-400">{shift.quotaItems} 箱陳列</span>
            </div>
            <div className="bg-slate-900/95 px-1.5 py-0.5 rounded border border-slate-800/85">
              <span className="text-slate-400 block text-[7.5px] leading-none mb-0.5">そうじ目標:</span>
              <span className="font-bold text-cyan-400">{shift.quotaCleaning} 箇所掃除</span>
            </div>
          </div>
        </div>

        {/* Action button row */}
        <div className="flex w-full shrink-0">
          <button
            onClick={() => {
              sound.playSFX('dayStart');
              onStartGame();
            }}
            className="w-full bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 active:scale-95 text-white font-bold py-1.5 px-3 rounded-lg shadow-xl flex items-center justify-center gap-1 cursor-pointer transition-all border border-cyan-400/30 text-[10px] sm:text-[11px]"
          >
            <Play className="w-2.5 h-2.5 fill-current" />
            深夜勤務をはじめる (START)
          </button>
        </div>
      </div>
    );
  }

  if (gameStatus === 'day_clear') {
    return (
      <div className="flex flex-col items-center justify-center p-3 bg-slate-900/95 border border-slate-800 rounded-xl shadow-2xl text-slate-100 max-w-sm w-full text-center select-none shrink-0 mx-auto">
        <div className="relative w-8 h-8 mb-1 bg-emerald-950/80 text-emerald-400 rounded-full border border-emerald-500/50 flex items-center justify-center shrink-0 animate-bounce">
          <Award className="w-4 h-4" />
        </div>

        <h2 className="text-xs sm:text-sm font-black text-emerald-400 mb-0.5 font-sans">
          勤務完了！ (SHIFT CLEAR)
        </h2>
        <p className="text-[10px] text-slate-400 mb-1.5">
          深夜シフトの業務が無事終了しました！
        </p>

        {/* Salary sheet calculator layout */}
        <div className="w-full bg-slate-950/80 p-2 rounded-lg border border-slate-800 mb-2 w-full text-left">
          <h3 className="text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 border-b border-slate-800 pb-1 w-full font-mono">
            🧾 給与支払明細書 (SALARY INVOICE)
          </h3>
          <div className="space-y-0.5 text-[10px] sm:text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-400">基本技能給 (基給):</span>
              <span className="font-mono text-slate-200">¥{shift.basePayment.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">陳列＆清掃手当 (歩合):</span>
              <span className="font-mono text-emerald-400">+¥{(earnedSalary - shift.basePayment >= 0 ? earnedSalary - shift.basePayment : 0).toLocaleString()}</span>
            </div>
            {earnedSalary - shift.basePayment < 0 && (
              <div className="flex justify-between text-rose-400 text-[9px]">
                <span>見つかったペナルティ (過失控除):</span>
                <span className="font-mono">¥{(earnedSalary - shift.basePayment).toLocaleString()}</span>
              </div>
            )}
            <div className="border-t border-slate-800 my-0.5 pt-0.5 flex justify-between font-bold">
              <span className="text-slate-200">差引支給実額:</span>
              <span className="font-mono text-yellow-400">¥{earnedSalary.toLocaleString()}</span>
            </div>
            
            <div className="border-t border-slate-800 mt-1 pt-1 flex justify-between items-center text-[9px] sm:text-[10px]">
              <span className="text-slate-400">店長からの評価 (RATING):</span>
              <span className={`font-bold font-sans ${currentRank.color}`}>{currentRank.title}</span>
            </div>
          </div>
        </div>

        {/* Navigation flows */}
        <div className="flex flex-col gap-1.5 w-full shrink-0">
          <button
            onClick={() => {
              sound.playSFX('dayStart');
              onNextDay();
            }}
            className="w-full bg-cyan-600 hover:bg-cyan-500 active:scale-95 text-white font-bold py-1.5 px-3 rounded-lg shadow-md flex items-center justify-center gap-1 cursor-pointer transition-all border border-cyan-400 text-[10px] sm:text-[11px]"
          >
            次のシフトへ進む (NEXT DAY)
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  }

  if (gameStatus === 'day_failed') {
    return (
      <div className="flex flex-col items-center justify-center p-3 bg-slate-900/95 border border-slate-800 rounded-xl shadow-2xl text-slate-100 max-w-sm w-full text-center select-none shrink-0 mx-auto">
        <div className="relative w-8 h-8 mb-1 bg-rose-955/85 text-rose-400 rounded-full border border-rose-500/50 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-4 h-4 animate-bounce" />
        </div>

        <h2 className="text-xs sm:text-sm font-black text-rose-500 mb-0.5">
          業務ノルマ未達！ (SHIFT FAILED)
        </h2>
        <p className="text-[10px] text-slate-400 mb-1.5">
          制限時間内に業務ノルマを達成できませんでした。
        </p>

        {/* Failed items log check */}
        <div className="w-full bg-slate-950/80 p-2 rounded-lg border border-slate-800 mb-2 text-left text-[10px] space-y-1">
          <h4 className="text-slate-400 font-extrabold uppercase mb-0.5 text-[8.5px]">未達成の業務要件</h4>
          <p className="flex justify-between items-center text-[9px] sm:text-[10px]">
            <span>● 倉庫の段ボール陳列:</span>
            <span className="text-amber-500 font-mono">（目標: {shift.quotaItems}箱）</span>
          </p>
          <p className="flex justify-between items-center text-[9px] sm:text-[10px]">
            <span>● 店内の汚水＆ホコリ掃除:</span>
            <span className="text-cyan-500 font-mono">（目標: {shift.quotaCleaning}箇所）</span>
          </p>
        </div>

        <div className="flex w-full shrink-0">
          <button
            onClick={() => {
              sound.playSFX('dayStart');
              onRetryDay();
            }}
            className="w-full bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-bold py-1.5 text-[10px] sm:text-[11px] px-3 rounded-lg transition-all cursor-pointer border border-slate-705"
          >
            この日をやり直す (RETRY)
          </button>
        </div>
      </div>
    );
  }

  if (gameStatus === 'victory') {
    return (
      <div className="flex flex-col items-center justify-center p-3 bg-slate-900/95 border border-slate-800 rounded-xl shadow-2xl text-slate-100 max-w-sm w-full text-center select-none shrink-0 mx-auto">
        <div className="relative w-10 h-10 mb-1 flex items-center justify-center bg-yellow-950/70 rounded-full border border-yellow-500/80 p-1 animate-pulse shrink-0">
          <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
        </div>

        <h2 className="text-xs sm:text-sm font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-amber-300 mb-0.5 leading-tight">
          伝説の透明バイトリーダー！
        </h2>
        <p className="text-[8px] sm:text-[9px] text-slate-400 tracking-widest uppercase font-mono mb-1.5">
          - PRO INVISIBLE EMPLOYEE OF THE YEAR -
        </p>

        <div className="bg-slate-950/80 p-2.5 rounded-lg border border-slate-800 text-left mb-2.5 text-[10px] sm:text-[11px] w-full space-y-1">
          <p className="text-amber-400 font-bold flex items-center gap-1 text-[9px]">
            <Award className="w-3 h-3" /> 最終業績報告
          </p>
          <p className="text-slate-300 leading-relaxed text-[9.5px]">
            あなたは5日間の厳しい見回りを完全に回避し、すべての陳列と掃除業務を遂行しました！
          </p>
          <div className="border-t border-slate-800 my-0.5 pt-1.5 flex justify-between font-black">
            <span className="text-slate-100">累計貯蓄給料 (SAVINGS):</span>
            <span className="font-mono text-yellow-400">¥{totalEarnings.toLocaleString()}</span>
          </div>
        </div>

        <button
          onClick={() => {
            sound.playSFX('dayStart');
            onRestartAll();
          }}
          className="w-full bg-gradient-to-r from-purple-600 to-indigo-500 hover:from-purple-500 hover:to-indigo-400 active:scale-95 text-white font-bold py-1.5 px-3 rounded-lg shadow-lg cursor-pointer transition-all border border-indigo-500/30 text-[10px] sm:text-[11px] shrink-0"
        >
          最初のシフトからもう一度遊ぶ
        </button>
      </div>
    );
  }

  return null;
}
