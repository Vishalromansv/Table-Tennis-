"use client";

import React from "react";
import { motion } from "framer-motion";
import { Check, Shuffle, Sparkles } from "lucide-react";
import type { Player } from "@/lib/types";
import { PlayerAvatar } from "./PlayerAvatar";

interface PlayerSelectorProps {
  players: Player[];
  selectedIds: string[];
  isAdmin: boolean;
  sessionStatus: string;
  busy: boolean;
  onToggle: (id: string) => void;
  onSelectAll: () => void;
  onClear: () => void;
  onGenerateTeams: () => void;
}

export function PlayerSelector({
  players,
  selectedIds,
  isAdmin,
  sessionStatus,
  busy,
  onToggle,
  onSelectAll,
  onClear,
  onGenerateTeams,
}: PlayerSelectorProps) {
  const activePlayers = players.filter((p) => p.is_active);
  const canEditSelection =
    isAdmin && (sessionStatus === "draft" || sessionStatus === "teams_generated");
  const isValidDoublesCount = selectedIds.length >= 4;
  const isOddCount = selectedIds.length >= 5 && selectedIds.length % 2 === 1;

  return (
    <div className="clay-card p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#1E2E22]">
            1. Today&apos;s Available Players
          </h2>
          <p className="text-xs sm:text-sm text-[#5C6F60] mt-0.5">
            {selectedIds.length} selected{" "}
            {selectedIds.length > 0 && !isValidDoublesCount && (
              <span className="text-[#9C4E12] font-semibold">
                • Select at least 4 players for doubles
              </span>
            )}
            {isOddCount && (
              <span className="text-[#2F5233] font-semibold">
                • Odd count: Rotating doubles (equal 4 matches each)
              </span>
            )}
          </p>
        </div>

        {canEditSelection && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSelectAll}
              className="clay-btn-neutral px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={onClear}
              className="clay-btn-neutral px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              Clear
            </button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              disabled={busy || !isValidDoublesCount}
              onClick={onGenerateTeams}
              className="clay-btn-primary px-4 py-2 text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-45"
            >
              <Shuffle className="w-4 h-4" />
              Generate Teams
            </motion.button>
          </div>
        )}
      </div>

      {activePlayers.length === 0 ? (
        <div className="clay-inset p-6 text-center text-sm text-[#5C6F60]">
          No active players found. Add players in the <span className="font-bold">Players</span> tab first.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {activePlayers.map((player) => {
            const isSelected = selectedIds.includes(player.id);
            return (
              <motion.button
                key={player.id}
                type="button"
                whileTap={canEditSelection ? { scale: 0.97 } : undefined}
                disabled={!canEditSelection}
                onClick={() => onToggle(player.id)}
                className={`p-3 rounded-2xl flex items-center gap-2.5 text-left transition-all ${
                  canEditSelection ? "cursor-pointer" : "cursor-default"
                } ${
                  isSelected
                    ? "clay-card-sm ring-2 ring-[#2F5233] bg-[#9BB89E]/20"
                    : "clay-inset opacity-75 hover:opacity-100"
                }`}
              >
                <PlayerAvatar
                  name={player.name}
                  color={player.avatar_color}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-sm font-bold text-[#1E2E22] truncate">
                    {player.name}
                  </p>
                  {player.nickname && (
                    <p className="text-[11px] text-[#5C6F60] truncate">
                      {player.nickname}
                    </p>
                  )}
                </div>
                {isSelected && (
                  <span className="w-5 h-5 rounded-full bg-[#2F5233] text-white flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      )}

      {!isAdmin && (
        <div className="mt-4 flex items-center gap-2 text-xs text-[#5C6F60]">
          <Sparkles className="w-3.5 h-3.5 text-[#7A9E7E]" />
          Read-only player view. Sign in as Admin to modify daily players or scores.
        </div>
      )}
    </div>
  );
}
