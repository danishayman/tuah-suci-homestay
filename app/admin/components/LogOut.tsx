'use client';

import { logOutAction } from '../actions';
import { useAdminAction } from './ActionForm';

export default function LogOut() {
    const { pending, onSubmit } = useAdminAction(logOutAction);
    return (
        <form onSubmit={onSubmit}>
            <button type="submit" disabled={pending} className="cursor-pointer py-3 hover:text-brand">Log out</button>
        </form>
    );
}
