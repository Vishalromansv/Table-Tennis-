"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Trophy, Edit3, Check, Swords, Clock } from "lucide-react";
import type { Match, Team } from "@/lib/types";
import { PlayerAvatar } from "./PlayerAvatar";

interface MatchesBoardProps {
  matches: Match[];
  isAdmin: boolean;
  busyMatchId: string | null;
  onSubmitResult: (matchId: string, winnerTeamId: string, isCorrection: boolean) => Promise<void>;
}

function TeamDisplay({
  team,
  isWinner,
  isLoser,
}: {
  team: Team;
  isWinner: boolean;
  isLoser: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-3 transition-all ${
        isWinner
          ? "bg-[#7A9E7E]/25 ring-2 ring-[#2F5233]"
          : isLoser
          ? "bg-[#EFE9DC]/70 opacity-75"
          : "bg-white/65"
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#2F5233]">
          {team.name}
        </span>
        {isWinner && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#2F5233] text-[#FAF7F0]">
            <Trophy className="w-3 h-3 text-[#E9C46A]" />
            +1 pt
          </span>
        )}
        {isLoser && (
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F4A261]/30 text-[#7C3A0B]">
            -1 pt
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <PlayerAvatar name={team.player1.name} color={team.player1.avatar_color} size="sm" />
          <span className="text-sm font-semibold text-[#1E2E22] truncate">
            {team.player1.name}
          </span>
        </div>
        {team.player2 && (
          <div className="flex items-center gap-2">
            <PlayerAvatar name={team.player2.name} color={team.player2.avatar_color} size="sm" />
            <span className="text-sm font-semibold text-[#1E2E22] truncate">
              {team.player2.name}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function MatchesBoard({
  matches,
  isAdmin,
  busyMatchId,
  onSubmitResult,
}: MatchesBoardProps) {
  const [correctingId, setCorrectingId] = useState<string | null>(null);

  if (matches.length === 0) {
    return (
      <div className="clay-card p-6 text-center">
        <Swords className="w-8 h-8 text-[#7A9E7E] mx-auto mb-2" />
        <h3 className="text-lg font-bold text-[#1E2E22]">No Matches Scheduled Yet</h3>
        <p className="text-sm text-[#5C6F60] mt-1">
          Confirm the generated doubles teams to automatically create today&apos;s balanced match schedule.
        </p>
      </div>
    );
  }

  const completedCount = matches.filter((m) => m.status === "completed").length;

  return (
    <div className="clay-card p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#F4A261]/25 text-[#9C4E12]">
            <Swords className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#1E2E22]">
              Match Schedule
            </h2>
            <p className="text-xs sm:text-sm text-[#5C6F60]">
              {completedCount} of {matches.length} matches completed
            </p>
          </div>
        </div>

        <div className="clay-inset px-3.5 py-1.5 text-xs font-bold text-[#2F5233] self-start sm:self-auto">
          Winners +1 pt • Losers -1 pt
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {matches.map((match, idx) => {
          const isCompleted = match.status === "completed";
          const isCorrecting = correctingId === match.id;
          const isBusy = busyMatchId === match.id;

          return (
            <motion.div
              key={match.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className="clay-card-sm p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#EFE9DC] text-[#2F5233]">
                    Match #{match.match_number}
                  </span>
                  <span className="text-xs font-semibold text-[#5C6F60]">
                    Round {match.round_number}
                  </span>
                </div>

                {isCompleted ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2F5233]">
                      <Check className="w-3.5 h-3.5" />
                      Completed
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          setCorrectingId(isCorrecting ? null : match.id)
                        }
                        className="text-xs font-semibold text-[#9C4E12] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        {isCorrecting ? "Cancel" : "Correct"}
                      </button>
                    )}
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9C4E12]">
                    <Clock className="w-3.5 h-3.5" />
                    Scheduled
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2.5">
                <TeamDisplay
                  team={match.team1}
                  isWinner={isCompleted && match.winner_team_id === match.team1.id}
                  isLoser={isCompleted && match.winner_team_id === match.team2.id}
                />

                <div className="text-center text-xs font-black text-[#7A9E7E] uppercase tracking-widest py-1">
                  VS
                </div>

                <TeamDisplay
                  team={match.team2}
                  isWinner={isCompleted && match.winner_team_id === match.team2.id}
                  isLoser={isCompleted && match.winner_team_id === match.team1.id}
                />
              </div>

              {isAdmin && (!isCompleted || isCorrecting) && (
                <div className="pt-2 border-t border-[#E2D9C8] flex flex-col sm:flex-row gap-2">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    disabled={isBusy}
                    onClick={async () => {
                      await onSubmitResult(match.id, match.team1.id, isCorrecting);
                      setCorrectingId(null);
                    }}
                    className="flex-1 clay-btn-sage py-2 px-3 text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isCorrecting ? "Set Winner: " : "Winner: "}
                    {match.team1.name}
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    disabled={isBusy}
                    onClick={async () => {
                      await onSubmitResult(match.id, match.team2.id, isCorrecting);
                      setCorrectingId(null);
                    }}
                    className="flex-1 clay-btn-orange py-2 px-3 text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isCorrecting ? "Set Winner: " : "Winner: "}
                    {match.team2.name}
                  </motion.button>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
