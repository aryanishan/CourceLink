"use client";

import React from "react";

export function CourceLinkLogo({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <radialGradient id="cl-star-grad" cx="50%" cy="48%" r="52%">
          <stop offset="0%" stopColor="#FFF7B0" />
          <stop offset="55%" stopColor="#FFE15A" />
          <stop offset="100%" stopColor="#F5A623" />
        </radialGradient>
      </defs>
      {/* Subtle diagonal rays */}
      <path d="M24 23L19 17L26 21Z" fill="#F5A623" />
      <path d="M40 23L45 17L38 21Z" fill="#F5A623" />
      <path d="M24 39L19 45L26 41Z" fill="#F5A623" />
      <path d="M40 39L45 45L38 41Z" fill="#F5A623" />

      {/* Main 4-point golden star */}
      <path
        d="M32 4C33.8 21.5 39 27.2 58 31C39 34.8 33.8 40.5 32 58C30.2 40.5 25 34.8 6 31C25 27.2 30.2 21.5 32 4Z"
        fill="url(#cl-star-grad)"
      />

      {/* Light blue link lines & nodes */}
      <line x1="25" y1="38" x2="12" y2="51" stroke="#8FD8FF" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="12" cy="51" r="4.5" fill="#8FD8FF" />

      <line x1="39" y1="38" x2="50" y2="52" stroke="#8FD8FF" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="50" cy="52" r="3.8" fill="#8FD8FF" />

      {/* Bright white center core */}
      <circle cx="32" cy="31" r="5" fill="#FFFFFF" />
    </svg>
  );
}
