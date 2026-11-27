"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { UserPlus, Edit2, Archive, RotateCcw, Users } from "lucide-react";
import type { Player } from "@/lib/types";
import { PlayerAvatar } from "./PlayerAvatar";

const AVATAR_COLORS = [
  "#7A9E7E",
  "#2F5233",
  "#F4A261",
  "#E9C46A",
  "#6B8F71",
  "#D98245",
  "#8FA88E",
  "#C49B3B",
];

interface PlayersManagerProps {
  players: Player[];
  isAdmin: boolean;
  onAddPlayer: (data: { name: string; nickname?: string; avatar_color: string }) => Promise<void>;
  onUpdatePlayer: (
    id: string,
    data: { name?: string; nickname?: string; avatar_color?: string; is_active?: boolean }
  ) => Promise<void>;
  onDeactivatePlayer: (id: string) => Promise<void>;
}

export function PlayersManager({
  players,
  isAdmin,
  onAddPlayer,
  onUpdatePlayer,
  onDeactivatePlayer,
}: PlayersManagerProps) {
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [color, setColor] = useState(AVATAR_COLORS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      if (editingId) {
        await onUpdatePlayer(editingId, {
          name: name.trim(),
          nickname: nickname.trim() || undefined,
          avatar_color: color,
        });
        setEditingId(null);
      } else {
        await onAddPlayer({
          name: name.trim(),
          nickname: nickname.trim() || undefined,
          avatar_color: color,
        });
      }
      setName("");
      setNickname("");
      setColor(AVATAR_COLORS[(players.length + 1) % AVATAR_COLORS.length]);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (p: Player) => {
    setEditingId(p.id);
    setName(p.name);
    setNickname(p.nickname || "");
    setColor(p.avatar_color);
  };

  return (
    <div className="space-y-6">
      {isAdmin && (
        <form onSubmit={handleSubmit} className="clay-card p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#7A9E7E]/25 text-[#2F5233]">
              <UserPlus className="w-4 h-4" />
            </span>
            <h2 className="text-lg font-bold text-[#1E2E22]">
              {editingId ? "Edit Player" : "Add League Player"}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <input
              type="text"
              required
              placeholder="Player full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="clay-inset px-4 py-2.5 text-sm font-medium text-[#1E2E22] outline-none placeholder:text-[#5C6F60]/70"
            />
            <input
              type="text"
              placeholder="Nickname (optional)"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="clay-inset px-4 py-2.5 text-sm font-medium text-[#1E2E22] outline-none placeholder:text-[#5C6F60]/70"
            />
            <div className="flex items-center gap-2 clay-inset px-3 py-2">
              <span className="text-xs font-bold text-[#5C6F60] mr-1">Color</span>
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                    color === c ? "scale-125 ring-2 ring-[#2F5233]" : "opacity-80"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex gap-2.5">
            <motion.button
              whileTap={{ scale: 0.97 }}
              disabled={busy}
              type="submit"
              className="clay-btn-primary px-5 py-2.5 text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {editingId ? "Save Changes" : "Add Player"}
            </motion.button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setName("");
                  setNickname("");
                }}
                className="clay-btn-neutral px-4 py-2.5 text-sm font-bold cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      <div className="clay-card p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#E9C46A]/35 text-[#7A5708]">
              <Users className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[#1E2E22]">League Roster</h2>
              <p className="text-xs text-[#5C6F60]">
                Inactive players keep all historical points and match records.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#EFE9DC] text-[#2F5233]">
            {players.filter((p) => p.is_active).length} active
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {players.map((p) => (
            <div
              key={p.id}
              className={`clay-card-sm p-3.5 flex items-center justify-between gap-3 ${
                !p.is_active ? "opacity-60" : ""
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar name={p.name} color={p.avatar_color} size="md" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1E2E22] truncate">{p.name}</p>
                  <p className="text-xs text-[#5C6F60] truncate">
                    {p.nickname ? `"${p.nickname}"` : p.is_active ? "Active" : "Inactive"}
                  </p>
                </div>
              </div>

              {isAdmin && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    title="Edit player"
                    onClick={() => startEdit(p)}
                    className="p-2 rounded-xl hover:bg-[#EFE9DC] text-[#2F5233] cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  {p.is_active ? (
                    <button
                      type="button"
                      title="Deactivate player (preserves history)"
                      onClick={() => onDeactivatePlayer(p.id)}
                      className="p-2 rounded-xl hover:bg-[#FAD4B4]/50 text-[#9C4E12] cursor-pointer"
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      title="Restore player"
                      onClick={() => onUpdatePlayer(p.id, { is_active: true })}
                      className="p-2 rounded-xl hover:bg-[#7A9E7E]/25 text-[#2F5233] cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
