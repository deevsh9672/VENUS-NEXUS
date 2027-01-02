"use client";

import React from "react";

export type BrandKey =
  | "amazon"
  | "flipkart"
  | "zomato"
  | "swiggy"
  | "microsoft"
  | "google"
  | "apple"
  | "nvidia"
  | "stripe"
  | "netflix"
  | "generic";

interface BrandMarkProps {
  brandKey: BrandKey;
  size?: "sm" | "md" | "lg";
}

export function BrandMark({ brandKey, size = "md" }: BrandMarkProps) {
  const box = size === "lg" ? "h-16 w-16 rounded-2xl text-2xl" : size === "sm" ? "h-8 w-8 rounded-lg text-xs" : "h-11 w-11 rounded-xl text-base";

  switch (brandKey) {
    case "amazon":
      return (
        <div className={`flex shrink-0 flex-col items-center justify-center bg-[#131921] ring-1 ring-[#FF9900]/40 ${box}`}>
          <span className="font-black leading-none tracking-tight text-white">a</span>
          <svg viewBox="0 0 36 8" className={size === "lg" ? "mt-0.5 h-2.5 w-9" : "mt-0.5 h-1.5 w-5"} fill="none">
            <path d="M2 2.5C11 7.2 23 7.2 33 2.5" stroke="#FF9900" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M29.5 1.5L34 2.3L32 6" stroke="#FF9900" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      );
    case "flipkart":
      return (
        <div className={`flex shrink-0 items-center justify-center bg-[#2874F0] font-black italic text-[#FFE500] ring-1 ring-[#FFE500]/40 ${box}`}>
          fk
        </div>
      );
    case "zomato":
      return (
        <div className={`flex shrink-0 items-center justify-center bg-[#E23744] font-black italic lowercase text-white ring-1 ring-white/25 ${box}`}>
          z
        </div>
      );
    case "swiggy":
      return (
        <div className={`flex shrink-0 items-center justify-center bg-[#FC8019] font-black text-white ring-1 ring-white/25 ${box}`}>
          <svg viewBox="0 0 24 24" className={size === "lg" ? "h-8 w-8" : size === "sm" ? "h-4 w-4" : "h-6 w-6"} fill="currentColor">
            <path d="M12 2C7.8 2 4.5 5.2 4.5 9.2c0 4.8 6.4 11.7 7 12.3.3.3.8.3 1.1 0 .6-.6 7-7.5 7-12.3C19.5 5.2 16.2 2 12 2zm1.8 9.2h-2.9l2.4 2.4a1.5 1.5 0 0 1-2.1 2.1l-3.5-3.5a1 1 0 0 1 .7-1.7h2.8L8.9 8.2a1.5 1.5 0 0 1 2.1-2.1l3.5 3.4a1 1 0 0 1-.7 1.7z" />
          </svg>
        </div>
      );
    case "microsoft":
      return (
        <div className={`flex shrink-0 items-center justify-center bg-[#181B22] ring-1 ring-white/15 ${box}`}>
          <div className="grid grid-cols-2 gap-[3px]" style={{ width: size === "lg" ? 30 : size === "sm" ? 14 : 20, height: size === "lg" ? 30 : size === "sm" ? 14 : 20 }}>
            <span className="bg-[#F25022]" />
            <span className="bg-[#7FBA00]" />
            <span className="bg-[#00A4EF]" />
            <span className="bg-[#FFB900]" />
          </div>
        </div>
      );
    case "google":
      return (
        <div className={`flex shrink-0 items-center justify-center bg-white font-black ring-1 ring-white/40 ${box}`}>
          <svg viewBox="0 0 24 24" className={size === "lg" ? "h-8 w-8" : size === "sm" ? "h-4 w-4" : "h-6 w-6"}>
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
        </div>
      );
    case "apple":
      return (
        <div className={`flex shrink-0 items-center justify-center bg-[#18191D] text-white ring-1 ring-white/25 ${box}`}>
          <svg viewBox="0 0 24 24" className={size === "lg" ? "h-8 w-8" : size === "sm" ? "h-4 w-4" : "h-6 w-6"} fill="currentColor">
            <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
          </svg>
        </div>
      );
    case "nvidia":
      return (
        <div className={`flex shrink-0 items-center justify-center bg-[#11190A] font-black text-[#76B900] ring-1 ring-[#76B900]/40 ${box}`}>
          NV
        </div>
      );
    case "stripe":
      return (
        <div className={`flex shrink-0 items-center justify-center bg-[#635BFF] font-black lowercase text-white ring-1 ring-white/25 ${box}`}>
          S
        </div>
      );
    case "netflix":
      return (
        <div className={`flex shrink-0 items-center justify-center bg-[#0B0B0D] font-black text-[#E50914] ring-1 ring-[#E50914]/40 ${box}`}>
          N
        </div>
      );
    default:
      return (
        <div className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-venus-light to-venus-dark font-black text-obsidian ${box}`}>
          V
        </div>
      );
  }
}
