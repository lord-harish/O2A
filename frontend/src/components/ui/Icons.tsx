interface IconProps {
  className?: string;
}

export function MenuIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className} aria-hidden="true">
      <path d="M3 5h14M3 10h14M3 15h14" strokeLinecap="round" />
    </svg>
  );
}

export function CloseIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className} aria-hidden="true">
      <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
    </svg>
  );
}

export function SearchIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className} aria-hidden="true">
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="M13 13l4 4" strokeLinecap="round" />
    </svg>
  );
}

export function EyeIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z" />
      <circle cx="10" cy="10" r="2.25" />
    </svg>
  );
}

export function EyeOffIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M3 3l14 14M8.5 5.3A7.5 7.5 0 0110 5c5 0 8 5 8 5a13.2 13.2 0 01-2.5 3.1M5.2 6.8C3.3 8.2 2 10 2 10s3 5 8 5c1.1 0 2.1-.2 3-.6" strokeLinecap="round" />
    </svg>
  );
}

export function DownloadIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M10 3v9m0 0l-3.5-3.5M10 12l3.5-3.5M4 15.5h12" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronLeftIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className} aria-hidden="true">
      <path d="M12.5 5L7.5 10l5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronRightIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className} aria-hidden="true">
      <path d="M7.5 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronDownIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className} aria-hidden="true">
      <path d="M5 7.5l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PlusIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className} aria-hidden="true">
      <path d="M10 4v12M4 10h12" strokeLinecap="round" />
    </svg>
  );
}

export function RefreshIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <path d="M16.5 10a6.5 6.5 0 11-1.9-4.6L16.5 7m0-3.5V7H13" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BellIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <path d="M15 13.5H5l1.2-2.2V8.2a3.8 3.8 0 017.6 0v3.1l1.2 2.2z" strokeLinejoin="round" />
      <path d="M8.5 16a1.6 1.6 0 003 0" strokeLinecap="round" />
    </svg>
  );
}

export function AlertTriangleIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <path d="M10 3L2.5 16.5h15L10 3z" strokeLinejoin="round" />
      <path d="M10 8v4m0 2.5h.01" strokeLinecap="round" />
    </svg>
  );
}

export function CheckCircleIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <circle cx="10" cy="10" r="7.5" />
      <path d="M6.8 10.2l2.1 2.1 4.3-4.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LayoutDashboardIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <rect x="3" y="3" width="6" height="6" rx="1" />
      <rect x="11" y="3" width="6" height="4" rx="1" />
      <rect x="11" y="9" width="6" height="8" rx="1" />
      <rect x="3" y="11" width="6" height="6" rx="1" />
    </svg>
  );
}

export function ShoppingBagIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <path d="M4.5 6.5h11l-1 10h-9l-1-10z" strokeLinejoin="round" />
      <path d="M7.25 6.5V5a2.75 2.75 0 015.5 0v1.5" strokeLinecap="round" />
    </svg>
  );
}

export function UsersIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <circle cx="7.5" cy="6.5" r="2.5" />
      <path d="M2.5 16c0-2.5 2.2-4 5-4s5 1.5 5 4" strokeLinecap="round" />
      <circle cx="13.5" cy="7.5" r="2" />
      <path d="M13.5 12c2 0 3.7 1.1 4 3.2" strokeLinecap="round" />
    </svg>
  );
}

export function FileTextIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <path d="M5 2.5h7l3.5 3.5V17a.5.5 0 01-.5.5H5a.5.5 0 01-.5-.5V3a.5.5 0 01.5-.5z" strokeLinejoin="round" />
      <path d="M12 2.5V6h3.5M7 9.5h6M7 12.5h6M7 15h4" strokeLinecap="round" />
    </svg>
  );
}

export function TruckIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <path d="M2.5 4.5h9.5v8.5H2.5V4.5zm9.5 2.5h3l2.5 3v3h-5.5V7z" strokeLinejoin="round" />
      <circle cx="6" cy="14.5" r="1.5" />
      <circle cx="14.5" cy="14.5" r="1.5" />
    </svg>
  );
}

export function CreditCardIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <rect x="2.5" y="4.5" width="15" height="11" rx="1.5" />
      <path d="M2.5 8.5h15M5.5 12.5h4" strokeLinecap="round" />
    </svg>
  );
}

export function ClockIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6v4l2.8 1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function FactoryIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <path d="M2.5 17V9l4.5 2.5V9l4.5 2.5V4.5h6V17h-15z" strokeLinejoin="round" />
      <path d="M6 14h2M10 14h2M14 14h1.5" strokeLinecap="round" />
    </svg>
  );
}

export function LayersIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <path d="M10 3L2.5 7 10 11l7.5-4L10 3z" strokeLinejoin="round" />
      <path d="M2.5 10.5L10 14.5l7.5-4M2.5 14L10 18l7.5-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PackageIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <path d="M10 2.5l6.5 3.5v8L10 17.5 3.5 14V6L10 2.5z" strokeLinejoin="round" />
      <path d="M3.5 6L10 9.5 16.5 6M10 9.5v8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArchiveIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <rect x="2.5" y="3.5" width="15" height="3.5" rx="0.75" />
      <path d="M3.5 7v9.5h13V7M8 10.5h4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ClipboardListIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <rect x="4" y="4" width="12" height="13.5" rx="1.2" />
      <path d="M7.5 2.5h5v2.5h-5V2.5zM7.5 9h5M7.5 12.5h5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BarChartIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <path d="M3 16.5h14M5.5 16.5v-5M10 16.5v-9M14.5 16.5v-7" strokeLinecap="round" />
    </svg>
  );
}

export function ShieldCheckIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <path d="M10 2.5l6 2.5v4.5c0 4-2.5 6.8-6 8-3.5-1.2-6-4-6-8V5l6-2.5z" strokeLinejoin="round" />
      <path d="M7.3 10.2l1.8 1.8 3.6-3.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CalendarIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <rect x="3" y="4.5" width="14" height="12.5" rx="1.25" />
      <path d="M6.5 2.5v3M13.5 2.5v3M3 8.5h14" strokeLinecap="round" />
    </svg>
  );
}

export function SettingsIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <circle cx="10" cy="10" r="2.75" />
      <path d="M10 2.5v2M10 15.5v2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M2.5 10h2M15.5 10h2M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" strokeLinecap="round" />
    </svg>
  );
}

export function SortIcon({ className = 'w-3.5 h-3.5', direction }: IconProps & { direction?: 'asc' | 'desc' | null }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M5 6l3-3 3 3" strokeLinecap="round" strokeLinejoin="round" opacity={direction === 'desc' ? 0.3 : 1} />
      <path d="M5 10l3 3 3-3" strokeLinecap="round" strokeLinejoin="round" opacity={direction === 'asc' ? 0.3 : 1} />
    </svg>
  );
}

export function FilterIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className={className} aria-hidden="true">
      <path d="M3 4.5h14l-5 6.2v4.5l-4 1.8v-6.3L3 4.5z" strokeLinejoin="round" />
    </svg>
  );
}
