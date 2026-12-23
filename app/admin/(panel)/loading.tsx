export default function Loading() {
    return (
        <div role="status" className="motion-safe:animate-pulse">
            <span className="sr-only">Loading</span>
            <div className="h-8 w-44 rounded-lg bg-line" />
            <div className="mt-6 h-16 rounded-xl bg-line/70" />
            <div className="mt-3 h-16 rounded-xl bg-line/70" />
            <div className="mt-3 h-16 rounded-xl bg-line/70" />
        </div>
    );
}
