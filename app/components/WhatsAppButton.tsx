"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";

// Sections that already offer WhatsApp in their own content. The floating button
// steps aside there so it never covers their booking buttons and links.
const SECTIONS_WITH_WHATSAPP = ["availability", "site-footer"];

export default function WhatsAppButton() {
  const [scrolledAway, setScrolledAway] = useState(false);
  const [overContactSection, setOverContactSection] = useState(false);
  const lastScrollY = useRef(0);

  // Hide while scrolling down, show again when scrolling up or near the top.
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setScrolledAway(currentScrollY > 100 && currentScrollY > lastScrollY.current);
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        setOverContactSection(visible.size > 0);
      },
      // Only the band near the bottom of the screen, where the button sits, counts.
      { rootMargin: "-75% 0px 0px 0px" }
    );
    for (const id of SECTIONS_WITH_WHATSAPP) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, []);

  const isVisible = !scrolledAway && !overContactSection;

  return (
    <Link
      href="https://wa.me/60175240056?text=Tuah%20Suci%20Homestay%20-%20Saya%20berminat%20untuk%20tempah%20homestay."
      target="_blank"
      rel="noopener noreferrer"
      aria-hidden={!isVisible}
      tabIndex={isVisible ? undefined : -1}
      className={`fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 sm:bottom-6 sm:left-6 z-50 bg-[#25D366] text-white rounded-full p-3 shadow-lg transition-[translate,opacity,scale] motion-reduce:transition-opacity motion-safe:hover:scale-110 ${isVisible
        ? "translate-y-0 opacity-100 duration-300 ease-out-expo"
        : "translate-y-16 opacity-0 pointer-events-none duration-200 ease-in-quart"}`}
      aria-label="Hubungi kami di WhatsApp"
    >
      <div className="relative">
        {/* WhatsApp Icon */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-8 w-8"
          aria-hidden="true"
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
        </svg>

        {/* A single ripple when the button first appears */}
        <span aria-hidden="true" className="absolute -inset-1.5 rounded-full animate-ripple bg-[#25D366]/40" style={{ zIndex: -1 }}></span>
      </div>
    </Link>
  );
}
