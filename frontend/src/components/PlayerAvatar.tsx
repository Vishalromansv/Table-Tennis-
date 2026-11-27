"use client";

import React from "react";

interface PlayerAvatarProps {
  name: string;
  color?: string;
  size?: "sm" | "md" | "lg";
}

export function PlayerAvatar({ name, color = "#7A9E7E", size = "md" }: PlayerAvatarProps) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

  const sizeClasses = {
    sm: "w-8 h-8 text-xs rounded-xl",
    md: "w-10 h-10 text-sm rounded-2xl",
    lg: "w-12 h-12 text-base rounded-2xl",
  }[size];

  return (
    <div
      className={`${sizeClasses} flex items-center justify-center font-bold text-white shrink-0 select-none`}
      style={{
        background: `linear-gradient(145deg, ${color}, ${color}CC)`,
        boxShadow:
          "3px 4px 8px rgba(0,0,0,0.14), inset 2px 2px 4px rgba(255,255,255,0.45)",
      }}
    >
      {initials || "?"}
    </div>
  );
}
