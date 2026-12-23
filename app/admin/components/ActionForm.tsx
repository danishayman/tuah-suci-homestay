'use client';

import { startTransition, useActionState, useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import type { ActionState } from '../actions';
import { dangerButton, primaryButton, quietButton } from './styles';

type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

/** Submits without React's automatic form reset, so a mistake never clears what was typed. */
export function useAdminAction(action: Action) {
    const [state, dispatch, running] = useActionState(action, null);
    const goTo = state?.goTo;
    useEffect(() => {
        if (goTo) window.location.assign(goTo);
    }, [goTo]);
    const pending = running || Boolean(goTo);
    const onSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (pending) return;
        const form = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
        startTransition(() => dispatch(form));
    };
    return { state, pending, onSubmit };
}

export function ActionMessage({ state }: { state: ActionState }) {
    const box = useRef<HTMLDivElement>(null);
    // On a phone the result can land behind the bottom navigation.
    useEffect(() => {
        if (state?.error || state?.ok) box.current?.scrollIntoView({ block: 'nearest' });
    }, [state]);
    return (
        <div ref={box} aria-live="polite" className="scroll-mb-28 scroll-mt-20">
            {state?.error && <p className="mt-3 rounded-lg bg-booked-soft px-3 py-2.5 text-sm font-semibold text-danger">{state.error}</p>}
            {state?.ok && <p className="mt-3 rounded-lg bg-wall px-3 py-2.5 text-sm font-semibold text-success">{state.ok}</p>}
        </div>
    );
}

const BUTTONS = { primary: primaryButton, quiet: quietButton, danger: dangerButton };

export default function ActionForm({ action, submit, busy, variant = 'primary', children, extra, className }: {
    action: Action;
    submit: string;
    busy: string;
    variant?: keyof typeof BUTTONS;
    children?: ReactNode;
    /** Shown beside the submit button. */
    extra?: ReactNode;
    className?: string;
}) {
    const { state, pending, onSubmit } = useAdminAction(action);
    return (
        <form onSubmit={onSubmit} className={className}>
            {children}
            <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="submit" disabled={pending} className={BUTTONS[variant]}>{pending ? busy : submit}</button>
                {extra}
            </div>
            <ActionMessage state={state} />
        </form>
    );
}
