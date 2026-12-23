"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Pricing } from "@/app/lib/pricing";

const PricingContext = createContext<Pricing | null>(null);

/** Hands the current prices from a server page to the booking components below it. */
export default function PricingProvider({ pricing, children }: { pricing: Pricing; children: ReactNode }) {
    return <PricingContext.Provider value={pricing}>{children}</PricingContext.Provider>;
}

export function usePricing(): Pricing {
    const pricing = useContext(PricingContext);
    if (!pricing) throw new Error("usePricing needs a PricingProvider");
    return pricing;
}
