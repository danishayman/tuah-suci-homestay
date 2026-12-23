'use client';

import { useState } from 'react';
import { sendCodeAction, verifyCodeAction } from '../actions';
import { ActionMessage, useAdminAction } from '../components/ActionForm';
import { input, label, primaryButton, textLink } from '../components/styles';

export default function LoginForm() {
    const [email, setEmail] = useState('');
    const [editing, setEditing] = useState(true);
    const send = useAdminAction(async (state, form) => {
        const result = await sendCodeAction(state, form);
        if (result?.ok) setEditing(false);
        return result;
    });
    const verify = useAdminAction(verifyCodeAction);

    if (editing) {
        return (
            <form key="email" onSubmit={send.onSubmit} className="mt-6">
                <h1 className="text-2xl font-extrabold">Log in to admin</h1>
                <p className="mt-2 text-ink-muted">We will email you a code.</p>
                <label htmlFor="email" className={`mt-6 ${label}`}>Email</label>
                <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className={input} />
                <button type="submit" disabled={send.pending} className={`mt-4 w-full ${primaryButton}`}>{send.pending ? 'Sending code' : 'Email me a code'}</button>
                <ActionMessage state={send.state?.error ? send.state : null} />
            </form>
        );
    }
    return (
        <form key="code" onSubmit={verify.onSubmit} className="mt-6">
            <h1 className="text-2xl font-extrabold">Enter your code</h1>
            <p className="mt-2 text-ink-muted">If <strong className="break-all text-ink">{email}</strong> has access, an 8-digit code is on its way. It works for 10 minutes.</p>
            <label htmlFor="code" className={`mt-6 ${label}`}>Code</label>
            <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" required maxLength={10} autoFocus className={`${input} text-xl tracking-[0.2em] tabular-nums`} />
            <button type="submit" disabled={verify.pending} className={`mt-4 w-full ${primaryButton}`}>{verify.pending ? 'Checking code' : 'Log in'}</button>
            <ActionMessage state={verify.state} />
            <button type="button" onClick={() => setEditing(true)} className={`mt-5 cursor-pointer py-2 text-sm ${textLink}`}>Send a new code or change email</button>
        </form>
    );
}
