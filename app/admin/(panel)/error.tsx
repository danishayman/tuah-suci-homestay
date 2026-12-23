'use client';

import { primaryButton } from '../components/styles';

export default function AdminError() {
    return (
        <div role="alert">
            <h1 className="text-2xl font-extrabold">This page could not load</h1>
            <p className="mt-2 max-w-prose text-ink-muted">The booking database did not answer. Your bookings are not affected. Check your connection and load the page again.</p>
            <button type="button" onClick={() => window.location.reload()} className={`mt-5 ${primaryButton}`}>Load again</button>
        </div>
    );
}
