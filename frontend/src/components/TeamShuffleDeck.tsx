"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Shuffle, CheckCircle2, Sparkles, Users } from "lucide-react";
import type { Team } from "@/lib/types";
import { PlayerAvatar } from "./PlayerAvatar";

interface TeamShuffleDeckProps {
  teams: Team[];
  isShuffling: boolean;
  isAdmin: boolean;
  sessionStatus: string;
  isRotatingOdd?: boolean;
  busy: boolean;
  onReshuffle: () => void;
  onConfirmSchedule: () => void;
}

const TEAM_ACCENTS = [
  "from-[#9BB89E]/35 to-[#7A9E7E]/15 border-[#7A9E7E]/30",
  "from-[#F7E7B4]/55 to-[#E9C46A]/20 border-[#E9C46A]/40",
  "from-[#FAD4B4]/55 to-[#F4A261]/20 border-[#F4A261]/35",
  "from-[#DCE8DD]/60 to-[#9BB89E]/20 border-[#7A9E7E]/25",
];

export function TeamShuffleDeck({
  teams,
  isShuffling,
  isAdmin,
  sessionStatus,
  isRotatingOdd = false,
  busy,
  onReshuffle,
  onConfirmSchedule,
}: TeamShuffleDeckProps) {
  const canModifyTeams = isAdmin && (sessionStatus === "draft" || sessionStatus === "teams_generated");

  return (
    <div className="clay-card p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#7A9E7E]/20 text-[#2F5233]">
              <Users className="w-4 h-4" />
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-[#1E2E22]">
              Doubles Teams
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#5C6F60] mt-1">
            {isRotatingOdd
              ? "Rotating doubles for odd player count — every player gets 4 equal matches."
              : "Balanced random pairs minimizing repeat teammates."}
          </p>
        </div>

        {canModifyTeams && teams.length >= 2 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              disabled={busy || isShuffling}
              onClick={onReshuffle}
              className="clay-btn-yellow px-4 py-2.5 text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <motion.span
                animate={isShuffling ? { rotate: 360 } : { rotate: 0 }}
                transition={{ repeat: isShuffling ? Infinity : 0, duration: 0.6, ease: "linear" }}
              >
                <Shuffle className="w-4 h-4" />
              </motion.span>
              {isShuffling ? "Shuffling..." : "Reshuffle"}
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              disabled={busy || isShuffling}
              onClick={onConfirmSchedule}
              className="clay-btn-primary px-4 py-2.5 text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              Confirm & Schedule
            </motion.button>
          </div>
        )}
      </div>

      {isShuffling ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 py-4">
          {[0, 1, 2].map((idx) => (
            <motion.div
              key={`shuffling-${idx}`}
              initial={{ opacity: 0, scale: 0.8, rotate: -6 }}
              animate={{
                opacity: [0.6, 1, 0.7, 1],
                scale: [0.95, 1.04, 0.97, 1],
                rotate: [idx % 2 === 0 ? -4 : 4, idx % 2 === 0 ? 4 : -4, 0],
                y: [0, -8, 0],
              }}
              transition={{
                duration: 0.55,
                repeat: Infinity,
                delay: idx * 0.08,
              }}
              className="clay-card-sm p-4 border-2 border-dashed border-[#7A9E7E]/50 flex flex-col items-center justify-center min-h-[120px]"
            >
              <Sparkles className="w-6 h-6 text-[#F4A261] mb-2 animate-pulse" />
              <span className="text-sm font-bold text-[#2F5233]">
                Pairing Doubles...
              </span>
            </motion.div>
          ))}
        </div>
      ) : teams.length === 0 ? (
        <div className="clay-inset p-6 text-center text-sm text-[#5C6F60]">
          No teams generated for today yet. Select available players and tap{" "}
          <span className="font-semibold text-[#2F5233]">Generate Teams</span>.
        </div>
      ) : (
        <AnimatePresence mode="popLayout">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {teams.map((team, index) => (
              <motion.div
                key={team.id}
                layout
                initial={{ opacity: 0, scale: 0.85, y: 18, rotate: index % 2 === 0 ? -3 : 3 }}
                animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{
                  type: "spring",
                  stiffness: 280,
                  damping: 20,
                  delay: index * 0.06,
                }}
                className={`clay-card-sm p-4 bg-gradient-to-br ${
                  TEAM_ACCENTS[index % TEAM_ACCENTS.length]
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/70 text-[#2F5233] shadow-xs">
                    {team.name}
                  </span>
                  <span className="text-xs font-semibold text-[#5C6F60]">
                    Pair #{index + 1}
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5 bg-white/60 rounded-2xl p-2">
                    <PlayerAvatar
                      name={team.player1.name}
                      color={team.player1.avatar_color}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1E2E22] truncate">
                        {team.player1.name}
                      </p>
                      {team.player1.nickname && (
                        <p className="text-[11px] text-[#5C6F60] truncate">
                          &ldquo;{team.player1.nickname}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  {team.player2 && (
                    <div className="flex items-center gap-2.5 bg-white/60 rounded-2xl p-2">
                      <PlayerAvatar
                        name={team.player2.name}
                        color={team.player2.avatar_color}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1E2E22] truncate">
                          {team.player2.name}
                        </p>
                        {team.player2.nickname && (
                          <p className="text-[11px] text-[#5C6F60] truncate">
                            &ldquo;{team.player2.nickname}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </AnimatePresence>
      )}
    </div>
  );
}
