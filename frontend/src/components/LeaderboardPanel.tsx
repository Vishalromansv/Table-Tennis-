"use client";

import React from "react";
import { motion } from "framer-motion";
import { Trophy, Calendar, Globe, Medal } from "lucide-react";
import type { LeaderboardEntry } from "@/lib/types";
import { PlayerAvatar } from "./PlayerAvatar";

interface LeaderboardPanelProps {
  scope: "daily" | "overall";
  onScopeChange: (scope: "daily" | "overall") => void;
  entries: LeaderboardEntry[];
  sessionDate?: string | null;
  loading?: boolean;
}

export function LeaderboardPanel({
  scope,
  onScopeChange,
  entries,
  sessionDate,
  loading = false,
}: LeaderboardPanelProps) {
  return (
    <div className="clay-card p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-2xl bg-[#E9C46A]/35 text-[#7A5708]">
            <Trophy className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#1E2E22]">
              {scope === "daily" ? "Daily Leaderboard" : "Overall League Standings"}
            </h2>
            <p className="text-xs sm:text-sm text-[#5C6F60]">
              {scope === "daily"
                ? `Statistics for ${sessionDate || "today"} only`
                : "Lifetime accumulated points across all days"}
            </p>
          </div>
        </div>

        <div className="clay-inset p-1.5 inline-flex gap-1.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onScopeChange("daily")}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              scope === "daily"
                ? "clay-btn-primary"
                : "text-[#5C6F60] hover:text-[#1E2E22]"
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Daily
          </button>
          <button
            type="button"
            onClick={() => onScopeChange("overall")}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              scope === "overall"
                ? "clay-btn-primary"
                : "text-[#5C6F60] hover:text-[#1E2E22]"
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Overall
          </button>
        </div>
      </div>

      {loading ? (
        <div className="clay-inset p-8 text-center text-sm text-[#5C6F60]">
          Loading standings...
        </div>
      ) : entries.length === 0 ? (
        <div className="clay-inset p-8 text-center text-sm text-[#5C6F60]">
          {scope === "daily"
            ? "No matches or players recorded for today yet."
            : "No players in the league yet."}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-separate border-spacing-y-2.5">
              <thead>
                <tr className="text-xs font-extrabold uppercase tracking-wider text-[#5C6F60]">
                  <th className="px-4 py-2">Rank</th>
                  <th className="px-4 py-2">Player</th>
                  <th className="px-4 py-2 text-center">Matches</th>
                  <th className="px-4 py-2 text-center">Wins</th>
                  <th className="px-4 py-2 text-center">Losses</th>
                  <th className="px-4 py-2 text-center">Points</th>
                  <th className="px-4 py-2 text-right">Win %</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry, idx) => {
                  const rankBadge =
                    entry.rank === 1
                      ? "bg-[#E9C46A] text-[#3B2A04]"
                      : entry.rank === 2
                      ? "bg-[#9BB89E] text-[#142917]"
                      : entry.rank === 3
                      ? "bg-[#F4A261] text-[#3A1A04]"
                      : "bg-[#EFE9DC] text-[#5C6F60]";

                  return (
                    <motion.tr
                      key={entry.player_id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.03 }}
                      className="clay-card-sm"
                    >
                      <td className="px-4 py-3 rounded-l-2xl">
                        <span
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-black ${rankBadge}`}
                        >
                          {entry.rank <= 3 ? (
                            <Medal className="w-4 h-4" />
                          ) : (
                            `#${entry.rank}`
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <PlayerAvatar
                            name={entry.player_name}
                            color={entry.avatar_color}
                            size="sm"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-[#1E2E22]">
                                {entry.player_name}
                              </span>
                              {!entry.is_active && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EFE9DC] text-[#5C6F60]">
                                  Inactive
                                </span>
                              )}
                            </div>
                            {entry.nickname && (
                              <span className="text-xs text-[#5C6F60]">
                                &ldquo;{entry.nickname}&rdquo;
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center text-sm font-semibold text-[#1E2E22]">
                        {entry.matches_played}
                      </td>
                      <td className="px-4 py-3 text-center text-sm font-bold text-[#2F5233]">
                        {entry.wins}
                      </td>
                      <td className="px-4 py-3 text-center text-sm font-semibold text-[#9C4E12]">
                        {entry.losses}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-extrabold ${
                            entry.total_points > 0
                              ? "bg-[#7A9E7E]/25 text-[#1E3A24]"
                              : entry.total_points < 0
                              ? "bg-[#F4A261]/25 text-[#7C3A0B]"
                              : "bg-[#EFE9DC] text-[#5C6F60]"
                          }`}
                        >
                          {entry.total_points > 0
                            ? `+${entry.total_points}`
                            : entry.total_points}
                        </span>
                      </td>
                      <td className="px-4 py-3 rounded-r-2xl text-right text-sm font-bold text-[#1E2E22]">
                        {entry.win_percentage.toFixed(1)}%
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Cards */}
          <div className="md:hidden space-y-3">
            {entries.map((entry, idx) => (
              <motion.div
                key={entry.player_id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03 }}
                className="clay-card-sm p-3.5"
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-[#EFE9DC] text-[#2F5233] text-xs font-black flex items-center justify-center shrink-0">
                      #{entry.rank}
                    </span>
                    <PlayerAvatar
                      name={entry.player_name}
                      color={entry.avatar_color}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1E2E22] truncate">
                        {entry.player_name}
                      </p>
                      {!entry.is_active && (
                        <span className="text-[10px] font-semibold text-[#5C6F60]">
                          Inactive (History preserved)
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 ${
                      entry.total_points > 0
                        ? "bg-[#7A9E7E]/25 text-[#1E3A24]"
                        : entry.total_points < 0
                        ? "bg-[#F4A261]/25 text-[#7C3A0B]"
                        : "bg-[#EFE9DC] text-[#5C6F60]"
                    }`}
                  >
                    {entry.total_points > 0
                      ? `+${entry.total_points}`
                      : entry.total_points}{" "}
                    pts
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center clay-inset p-2 rounded-xl text-xs">
                  <div>
                    <div className="text-[#5C6F60] text-[10px]">Played</div>
                    <div className="font-bold">{entry.matches_played}</div>
                  </div>
                  <div>
                    <div className="text-[#5C6F60] text-[10px]">Wins</div>
                    <div className="font-bold text-[#2F5233]">{entry.wins}</div>
                  </div>
                  <div>
                    <div className="text-[#5C6F60] text-[10px]">Losses</div>
                    <div className="font-bold text-[#9C4E12]">{entry.losses}</div>
                  </div>
                  <div>
                    <div className="text-[#5C6F60] text-[10px]">Win %</div>
                    <div className="font-bold">{entry.win_percentage.toFixed(0)}%</div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
