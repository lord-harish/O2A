interface BrandLogoProps {
  className?: string;
  compact?: boolean;
  priority?: boolean;
}

/**
 * Uses the supplied O2A artwork as a single, reusable brand asset so the
 * product feels like one system across authentication and operations views.
 */
export function BrandLogo({ className = '', compact = false, priority = false }: BrandLogoProps) {
  const sizeClass = compact ? 'h-9 w-[126px]' : 'h-auto w-full';
  return (
    <>
      <img
        src="/o2a-logo.svg"
        alt="O2A — Order to Audit"
        width={compact ? 126 : 320}
        height={compact ? 38 : 95}
        fetchPriority={priority ? 'high' : 'auto'}
        className={`block dark:hidden object-contain object-left ${sizeClass} ${className}`}
      />
      <img
        src="/o2a-logo-dark.svg"
        alt="O2A — Order to Audit"
        width={compact ? 126 : 320}
        height={compact ? 38 : 95}
        fetchPriority={priority ? 'high' : 'auto'}
        className={`hidden dark:block object-contain object-left ${sizeClass} ${className}`}
      />
    </>
  );
}
