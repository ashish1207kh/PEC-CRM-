export const en = {
  appName: 'CampusOne',
  collegeDefault: 'Prathyusha Engineering College, Chennai',
  affiliation: 'Affiliated to Anna University',
  previewBanner: 'Design preview, sample data — Configurable rules labeled "Example, to be confirmed"',
  actions: {
    save: 'Save changes',
    publishMarks: 'Publish marks',
    saveAttendance: 'Save attendance',
    approveMarks: 'Approve marks',
    returnMarks: 'Return for correction',
    admitStudent: 'Convert to student',
    recordPayment: 'Record counter payment',
    printReceipt: 'Print receipt',
    exportCsv: 'Export CSV',
    retry: 'Try again',
    cancel: 'Cancel',
    confirm: 'Confirm',
  },
  states: {
    loading: { title: 'Loading records...', desc: 'Fetching campus records from local server.' },
    empty: { title: 'No records found', desc: 'There are no items matching your current view.' },
    error: { title: 'Unable to complete request', desc: 'The server returned an error. Retry or contact Campus IT.' },
    success: { title: 'Action completed', desc: 'Changes were saved and recorded in the audit log.' },
    'no-permission': { title: 'Access restricted (403)', desc: 'Your active role does not have permission to view this screen.' },
    'not-on-campus': { title: 'Not on campus network', desc: 'Connect to Prathyusha Campus Wi-Fi or LAN to view records.' },
    'server-unreachable': { title: 'Campus server unreachable', desc: 'Cannot reach local CampusOne server. Check LAN/Wi-Fi connection.' },
    'session-expired': { title: 'Session expired', desc: 'You were signed out due to inactivity. Sign in again to continue.' },
    'unsaved-changes': { title: 'Unsaved changes', desc: 'You have unsaved edits on this form. Save before leaving.' },
    'record-locked': { title: 'Record locked', desc: 'Published marks or closed day ledgers cannot be edited directly. Create a revision with reason.' },
    'changed-by-someone-else': { title: 'Updated by another user', desc: 'This record was modified while you were viewing it. Reload to review the latest version.' },
    'partial-import-failure': { title: 'Partial import completed', desc: 'Valid rows were imported; download the row error report to fix rejected entries.' },
  },
} as const;

export function formatDateIN(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(d);
}

export function formatInr(amountRupees: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amountRupees);
}
