// One icon set for the site: 24px grid, 1.8 stroke, round caps. WhatsApp keeps its own filled mark.
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const stroke = (props: IconProps) => ({
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    ...props,
});

export const WhatsAppIcon = (props: IconProps) => (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
    </svg>
);

export const ArrowRightIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
export const PeopleIcon = (props: IconProps) => (
    <svg {...stroke(props)}><circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 7M21 20c0-2.8-1.7-5-4-5.8" /></svg>
);
export const BedIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M3 19v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7M3 16h18M6 10V6.5A1.5 1.5 0 0 1 7.5 5h9A1.5 1.5 0 0 1 18 6.5V10" /></svg>
);
export const BathIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M3.5 12h17v2.5a4.5 4.5 0 0 1-4.5 4.5H8a4.5 4.5 0 0 1-4.5-4.5zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2" /></svg>
);
export const PoolIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M2 18c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M8 15V5a2 2 0 0 1 4 0M16 15V5a2 2 0 0 0-4 0M8 9h8" /></svg>
);
export const GrillIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M4 10h16a8 8 0 0 1-16 0zM8 18l-2 3M16 18l2 3M9 6.5c0-1 1-1 1-2.5M14 6.5c0-1 1-1 1-2.5" /></svg>
);
export const SnowIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M12 2v20M4 6.5l16 11M20 6.5l-16 11M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5" /></svg>
);
export const KitchenIcon = (props: IconProps) => (
    <svg {...stroke(props)}><rect x="5" y="2.5" width="14" height="19" rx="2" /><path d="M5 9.5h14M8.5 5.5v1.5M8.5 12.5v3" /></svg>
);
export const TvIcon = (props: IconProps) => (
    <svg {...stroke(props)}><rect x="2.5" y="5" width="19" height="12.5" rx="2" /><path d="M8 21h8M12 17.5V21" /></svg>
);
export const CarIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M5 16.5V12l2-5h10l2 5v4.5M3.5 12h17v4.5h-17zM6.5 16.5v2M17.5 16.5v2" /><circle cx="7.5" cy="14.3" r=".6" /><circle cx="16.5" cy="14.3" r=".6" /></svg>
);
export const SofaIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3zM5 18v2M19 18v2" /></svg>
);
export const FieldIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M3 20h18M6 20c0-5 1-8 3-10M12 20c0-6 0-9 0-12M18 20c0-5-1-8-3-10M9 10c-1.5-.5-2.5-2-2.5-3.5M12 8c-1-1-1-2.5 0-4M15 10c1.5-.5 2.5-2 2.5-3.5" /></svg>
);
export const ClockIcon = (props: IconProps) => (
    <svg {...stroke(props)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
);
export const MapPinIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
);
export const PhoneIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M5 3.5h3.2l1.6 4.2-2 1.3a11 11 0 0 0 7.2 7.2l1.3-2 4.2 1.6V19a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 5.5a2 2 0 0 1 2-2z" /></svg>
);
export const MailIcon = (props: IconProps) => (
    <svg {...stroke(props)}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 6l8.5 6.5L20.5 6" /></svg>
);
export const GridIcon = (props: IconProps) => (
    <svg {...stroke(props)}><rect x="3.5" y="3.5" width="7" height="7" rx="1" /><rect x="13.5" y="3.5" width="7" height="7" rx="1" /><rect x="3.5" y="13.5" width="7" height="7" rx="1" /><rect x="13.5" y="13.5" width="7" height="7" rx="1" /></svg>
);
export const CloseIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M6 6l12 12M18 6L6 18" /></svg>
);
export const ChevronDownIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M6 9l6 6 6-6" /></svg>
);
export const ChevronLeftIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M15 6l-6 6 6 6" /></svg>
);
export const ChevronRightIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M9 6l6 6-6 6" /></svg>
);
export const DoorOutIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M13 3.5H6.5a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1H13M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5" /></svg>
);
export const TagIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.4 1.4 0 0 1 0 2l-7 7a1.4 1.4 0 0 1-2 0z" /><circle cx="8.3" cy="8.3" r="1.4" /></svg>
);
export const LockIcon = (props: IconProps) => (
    <svg {...stroke(props)}><rect x="4.5" y="10.5" width="15" height="10" rx="2" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2" /></svg>
);
export const CardIcon = (props: IconProps) => (
    <svg {...stroke(props)}><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M2.5 10h19M6.5 15h4" /></svg>
);
export const HomeIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6" /></svg>
);
export const CalendarIcon = (props: IconProps) => (
    <svg {...stroke(props)}><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M8 3v4M16 3v4M3.5 10.5h17" /></svg>
);
export const ListIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></svg>
);
export const ChartIcon = (props: IconProps) => (
    <svg {...stroke(props)}><path d="M4 20h16M6.5 16.5v-4M12 16.5v-12M17.5 16.5v-8" /></svg>
);
