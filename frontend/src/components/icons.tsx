import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function Glyph({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true" focusable="false" {...props}>
      {children}
    </svg>
  );
}

export function NewspaperIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H16a1.5 1.5 0 0 1 1.5 1.5V19a1 1 0 0 0 1 1H6a2 2 0 0 1-2-2Z" />
      <path d="M17.5 8H19a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2" />
      <path d="M7.5 7.5h6M7.5 11h6M7.5 14.5h3.5" />
    </Glyph>
  );
}

export function ListIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" strokeWidth="2.6" />
    </Glyph>
  );
}

export function BookmarkIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M6.5 4.75A1.75 1.75 0 0 1 8.25 3h7.5a1.75 1.75 0 0 1 1.75 1.75V21L12 17.25 6.5 21Z" />
    </Glyph>
  );
}

export function RepeatIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M4 9.5A4.5 4.5 0 0 1 8.5 5H17l-2.5-2.5M20 14.5A4.5 4.5 0 0 1 15.5 19H7l2.5 2.5" />
    </Glyph>
  );
}

export function ChartIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M4 20h16" />
      <path d="M7 20v-6M12 20V8M17 20v-9" />
    </Glyph>
  );
}

export function SparkleIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M12 3.5l1.9 4.6L18.5 10l-4.6 1.9L12 16.5l-1.9-4.6L5.5 10l4.6-1.9Z" />
      <path d="M17.5 16.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8Z" />
    </Glyph>
  );
}

export function ShieldCheckIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M12 3l7 2.5v5.8c0 4.1-2.9 7.6-7 9.7-4.1-2.1-7-5.6-7-9.7V5.5Z" />
      <path d="M9 12l2.2 2.2L15.5 10" />
    </Glyph>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Glyph>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4" />
    </Glyph>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
    </Glyph>
  );
}

export function MonitorIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M9 20.5h6M12 16.5v4" />
    </Glyph>
  );
}

export function UploadIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M12 16V4M8 8l4-4 4 4" />
      <path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
    </Glyph>
  );
}

export function FileIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M13.5 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5Z" />
      <path d="M13.5 3v5.5H19" />
      <path d="M9 13h6M9 16.5h4" />
    </Glyph>
  );
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </Glyph>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Glyph>
  );
}

export function ArrowUpRightIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M7 17L17 7M8.5 7H17v8.5" />
    </Glyph>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M6 9.5l6 6 6-6" />
    </Glyph>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </Glyph>
  );
}

export function FilterIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M4 6.5h16M7 12h10M10 17.5h4" />
    </Glyph>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Glyph>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Glyph>
  );
}

export function TargetIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" strokeWidth="2.5" />
    </Glyph>
  );
}

export function InfoIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.8h.01" strokeWidth="2.2" />
    </Glyph>
  );
}

export function AlertIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M12 4.5l8.5 15.5H3.5Z" />
      <path d="M12 10v4.5M12 17.2h.01" strokeWidth="2.2" />
    </Glyph>
  );
}

export function BookIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4Z" />
      <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H14a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6Z" />
    </Glyph>
  );
}

export function LayersIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M12 3l8.5 4.5L12 12 3.5 7.5Z" />
      <path d="M3.5 12.5L12 17l8.5-4.5M3.5 17L12 21.5 20.5 17" />
    </Glyph>
  );
}

export function QuotesIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M9 6.5C6.5 7.5 5 9.5 5 12.5v5h5.5v-5H8c0-2 .5-3.2 2-4Z" />
      <path d="M19 6.5c-2.5 1-4 3-4 6v5h5.5v-5H18c0-2 .5-3.2 2-4Z" />
    </Glyph>
  );
}
