import { Badge } from '@/components/ui/Badge';

interface StatusToggleProps {
  isActive: boolean;
  onToggle?: () => void;
  disabled?: boolean;
}

export function StatusToggle({
  isActive,
  onToggle,
  disabled = false,
}: StatusToggleProps) {
  if (!onToggle || disabled) {
    return (
      <Badge variant={isActive ? 'success' : 'default'}>
        {isActive ? 'Active' : 'Inactive'}
      </Badge>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      className="focus:outline-none cursor-pointer"
      title={isActive ? 'Click to deactivate' : 'Click to activate'}
    >
      <Badge variant={isActive ? 'success' : 'default'}>
        {isActive ? 'Active' : 'Inactive'}
      </Badge>
    </button>
  );
}
