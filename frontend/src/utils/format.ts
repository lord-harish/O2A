/**
 * Formats an amount in INR without floating-point money math by operating
 * on string-parsed integer paisa when formatting.
 */
export function formatCurrency(amount: number | string): string {
  const raw = typeof amount === 'number' ? amount.toFixed(2) : String(amount).trim();
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [intPart = '0', decPart = '00'] = unsigned.split('.');
  const paddedDec = (decPart + '00').slice(0, 2);

  const digits = intPart.replace(/\D/g, '') || '0';
  const lastThree = digits.slice(-3);
  const remaining = digits.slice(0, -3);
  const formattedInt =
    remaining.length > 0
      ? remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree
      : lastThree;

  return `${negative ? '-' : ''}₹${formattedInt}.${paddedDec}`;
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${formatDate(dateStr)} ${hh}:${min}`;
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
}

export function getApiErrorMessage(err: unknown, fallback = 'An unexpected error occurred'): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const resp = (err as { response?: { data?: { detail?: unknown } } }).response;
    const detail = resp?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      return detail.map((d) => (typeof d === 'object' && d && 'msg' in d ? String(d.msg) : String(d))).join(', ');
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
