"use client";

import { createContext, useContext, type ReactNode } from "react";

const OnlineBookingContext = createContext(false);

/** Tells the booking pages below it whether guests can book online or only through WhatsApp. */
export default function OnlineBookingProvider({ on, children }: { on: boolean; children: ReactNode }) {
    return <OnlineBookingContext.Provider value={on}>{children}</OnlineBookingContext.Provider>;
}

export const useOnlineBooking = () => useContext(OnlineBookingContext);
