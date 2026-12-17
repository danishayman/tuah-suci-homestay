"use client";

import React from 'react';

interface ScrollArrowProps {
  targetId: string;
}

export default function ScrollArrow({ targetId }: ScrollArrowProps) {
  const scrollToSection = () => {
    const element = document.getElementById(targetId);
    if (element) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      element.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    }
  };

  return (
    <div className="absolute bottom-[max(2.5rem,env(safe-area-inset-bottom))] left-1/2 transform -translate-x-1/2 z-20 cursor-pointer [@media(max-height:520px)]:hidden">
      <button
        onClick={scrollToSection}
        className="flex flex-col items-center animate-nudge rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        aria-label="Tatal ke galeri"
      >
        <span aria-hidden="true" className="text-white text-sm font-medium mb-2 tracking-widest opacity-80">Jom Lihat</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke="white"
          aria-hidden="true"
          className="w-8 h-8"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>
    </div>
  );
} 