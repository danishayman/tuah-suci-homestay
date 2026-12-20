"use client";

export default function PrintButton() {
    return (
        <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-lg bg-gold hover:bg-gold-hover text-ink font-montserrat font-bold text-sm transition-colors duration-200 cursor-pointer"
        >
            Cetak / Print
        </button>
    );
}
