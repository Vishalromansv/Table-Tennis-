"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Swords,
  Trophy,
  Users,
  ShieldCheck,
  LogOut,
  CalendarDays,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import type {
  AuthStatus,
  DailySession,
  LeaderboardEntry,
  Player,
} from "@/lib/types";
import { PlayerSelector } from "@/components/PlayerSelector";
import { TeamShuffleDeck } from "@/components/TeamShuffleDeck";
import { MatchesBoard } from "@/components/MatchesBoard";
import { LeaderboardPanel } from "@/components/LeaderboardPanel";
import { PlayersManager } from "@/components/PlayersManager";
import { AdminAuthModal } from "@/components/AdminAuthModal";

type NavTab = "session" | "matches" | "leaderboard" | "players";

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<NavTab>("session");
  const [sessionDate, setSessionDate] = useState<string>(getTodayIso);
  const [auth, setAuth] = useState<AuthStatus>({
    authenticated: false,
    is_admin: false,
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [players, setPlayers] = useState<Player[]>([]);
  const [session, setSession] = useState<DailySession | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [lbScope, setLbScope] = useState<"daily" | "overall">("daily");
  const [lbEntries, setLbEntries] = useState<LeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);

  const [isShuffling, setIsShuffling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyMatchId, setBusyMatchId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setBannerError(null);
      const [authRes, playersRes, sessionRes] = await Promise.all([
        api.getAuthStatus(),
        api.listPlayers(true),
        api.getCurrentSession(sessionDate),
      ]);
      setAuth(authRes);
      setPlayers(playersRes);
      setSession(sessionRes);
      if (sessionRes) {
        setSelectedIds(sessionRes.selected_players.map((p) => p.id));
      } else {
        setSelectedIds([]);
      }
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to connect to league server."
      );
    }
  }, [sessionDate]);

  const loadLeaderboard = useCallback(async () => {
    setLbLoading(true);
    try {
      const res =
        lbScope === "daily"
          ? await api.getDailyLeaderboard(sessionDate)
          : await api.getOverallLeaderboard();
      setLbEntries(res.entries);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to load leaderboard."
      );
    } finally {
      setLbLoading(false);
    }
  }, [lbScope, sessionDate]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    await loadAll();
  };

  const handleTogglePlayer = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleGenerateTeams = async () => {
    setBusy(true);
    setIsShuffling(true);
    setBannerError(null);
    try {
      // Let the attractive shuffle animation play smoothly
      const [updated] = await Promise.all([
        api.generateTeams(selectedIds, sessionDate),
        new Promise((resolve) => setTimeout(resolve, 900)),
      ]);
      setSession(updated);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to generate teams."
      );
    } finally {
      setIsShuffling(false);
      setBusy(false);
    }
  };

  const handleConfirmSchedule = async () => {
    setBusy(true);
    setBannerError(null);
    try {
      const updated = await api.confirmSchedule(sessionDate);
      setSession(updated);
      setActiveTab("matches");
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to confirm schedule."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitResult = async (
    matchId: string,
    winnerTeamId: string,
    isCorrection: boolean
  ) => {
    setBusyMatchId(matchId);
    setBannerError(null);
    try {
      await api.submitMatchResult(matchId, winnerTeamId, isCorrection);
      await Promise.all([loadAll(), loadLeaderboard()]);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to submit match result."
      );
    } finally {
      setBusyMatchId(null);
    }
  };

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: "session", label: "Today", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "matches", label: "Matches", icon: <Swords className="w-4 h-4" /> },
    { id: "leaderboard", label: "Standings", icon: <Trophy className="w-4 h-4" /> },
    { id: "players", label: "Players", icon: <Users className="w-4 h-4" /> },
  ];

  const sessionStatus = session?.status || "draft";

  return (
    <div className="min-h-screen flex flex-col md:flex-row pb-24 md:pb-8">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-72 md:flex-col md:fixed md:inset-y-0 p-5">
        <div className="clay-card h-full p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="w-11 h-11 rounded-2xl bg-[#2F5233] text-[#FAF7F0] flex items-center justify-center font-black text-lg shadow-md">
                VTT
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-[#1E2E22] leading-tight">
                  Volvo Table Tennis Championship
                </h1>
                <p className="text-xs font-semibold text-[#5C6F60]">
                  Daily Doubles League
                </p>
              </div>
            </div>

            <nav className="space-y-2.5">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full px-4 py-3 rounded-2xl flex items-center gap-3 text-sm font-bold transition-all cursor-pointer ${
                      active
                        ? "clay-btn-primary"
                        : "text-[#5C6F60] hover:bg-[#EFE9DC]/60 hover:text-[#1E2E22]"
                    }`}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3">
            <div className="clay-inset p-3.5 space-y-2">
              <label className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5C6F60]">
                <CalendarDays className="w-3.5 h-3.5" />
                Session Date
              </label>
              <input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="w-full bg-white/75 rounded-xl px-3 py-1.5 text-xs font-bold text-[#1E2E22] outline-none"
              />
            </div>

            {auth.is_admin ? (
              <div className="clay-card-sm p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#2F5233]">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    Admin Active
                  </div>
                  <p className="text-[11px] text-[#5C6F60] truncate">
                    {auth.email || "Authenticated"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign out"
                  className="p-2 rounded-xl hover:bg-[#EFE9DC] text-[#9C4E12] cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="w-full clay-btn-sage py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                Admin Sign In
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:pl-72">
        <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
          {/* Mobile Header */}
          <div className="flex md:hidden items-center justify-between gap-2 clay-card-sm p-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#2F5233] text-[#FAF7F0] flex items-center justify-center font-black text-sm">
                TT
              </div>
              <div>
                <h1 className="text-sm font-extrabold text-[#1E2E22]">RallyClub</h1>
                <input
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="text-[11px] font-bold text-[#5C6F60] bg-transparent outline-none"
                />
              </div>
            </div>

            {auth.is_admin ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="clay-btn-neutral px-3 py-1.5 text-xs font-bold flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#2F5233]" />
                Admin
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="clay-btn-sage px-3 py-1.5 text-xs font-bold flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin
              </button>
            )}
          </div>

          {/* Top Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#1E2E22]">
                {activeTab === "session" && "Daily Doubles Session"}
                {activeTab === "matches" && "Matches & Results"}
                {activeTab === "leaderboard" && "League Leaderboards"}
                {activeTab === "players" && "Players & Roster"}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C6F60]">
                {sessionDate} • Status:{" "}
                <span className="font-bold capitalize text-[#2F5233]">
                  {sessionStatus.replace("_", " ")}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                loadAll();
                loadLeaderboard();
              }}
              className="clay-btn-neutral px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>

          {bannerError && (
            <div className="clay-card-sm p-3.5 bg-[#FAD4B4]/50 border border-[#F4A261] flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#7C3A0B]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="flex-1">{bannerError}</span>
              <button
                type="button"
                onClick={() => setBannerError(null)}
                className="text-xs underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            {activeTab === "session" && (
              <motion.div
                key="tab-session"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-6"
              >
                <PlayerSelector
                  players={players}
                  selectedIds={selectedIds}
                  isAdmin={auth.is_admin}
                  sessionStatus={sessionStatus}
                  busy={busy}
                  onToggle={handleTogglePlayer}
                  onSelectAll={() =>
                    setSelectedIds(players.filter((p) => p.is_active).map((p) => p.id))
                  }
                  onClear={() => setSelectedIds([])}
                  onGenerateTeams={handleGenerateTeams}
                />

                <TeamShuffleDeck
                  teams={session?.teams || []}
                  isShuffling={isShuffling}
                  isAdmin={auth.is_admin}
                  sessionStatus={sessionStatus}
                  isRotatingOdd={
                    Boolean(
                      session &&
                        session.selected_players.length % 2 === 1 &&
                        session.teams.length === session.selected_players.length * 2
                    )
                  }
                  busy={busy}
                  onReshuffle={handleGenerateTeams}
                  onConfirmSchedule={handleConfirmSchedule}
                />
              </motion.div>
            )}

            {activeTab === "matches" && (
              <motion.div
                key="tab-matches"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
              >
                <MatchesBoard
                  matches={session?.matches || []}
                  isAdmin={auth.is_admin}
                  busyMatchId={busyMatchId}
                  onSubmitResult={handleSubmitResult}
                />
              </motion.div>
            )}

            {activeTab === "leaderboard" && (
              <motion.div
                key="tab-leaderboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
              >
                <LeaderboardPanel
                  scope={lbScope}
                  onScopeChange={setLbScope}
                  entries={lbEntries}
                  sessionDate={sessionDate}
                  loading={lbLoading}
                />
              </motion.div>
            )}

            {activeTab === "players" && (
              <motion.div
                key="tab-players"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
              >
                <PlayersManager
                  players={players}
                  isAdmin={auth.is_admin}
                  onAddPlayer={async (data) => {
                    await api.createPlayer(data);
                    await Promise.all([loadAll(), loadLeaderboard()]);
                  }}
                  onUpdatePlayer={async (id, data) => {
                    await api.updatePlayer(id, data);
                    await Promise.all([loadAll(), loadLeaderboard()]);
                  }}
                  onDeactivatePlayer={async (id) => {
                    await api.deactivatePlayer(id);
                    await Promise.all([loadAll(), loadLeaderboard()]);
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-3 inset-x-3 z-40 clay-card p-2 flex items-center justify-around">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-1 px-3 py-2 rounded-2xl text-[11px] font-bold transition-all ${
                active ? "clay-btn-primary" : "text-[#5C6F60]"
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </nav>

      <AdminAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={loadAll}
      />
    </div>
  );
}
