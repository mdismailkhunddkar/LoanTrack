export function formatAmount(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return '0.00';
  return num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function getTodayIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function statusBadgeClass(status, isOverdue = false) {
  if (isOverdue && status !== 'SETTLED') {
    return 'text-bg-danger';
  }
  switch (status) {
    case 'SETTLED':
      return 'text-bg-success';
    case 'PARTIAL':
      return 'text-bg-warning';
    case 'ACTIVE':
    default:
      return 'text-bg-primary';
  }
}

