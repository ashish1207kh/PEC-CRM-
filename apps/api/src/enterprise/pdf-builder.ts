import { createHash } from 'node:crypto';

export interface InvoicePdfPayload {
  institutionName: string;
  institutionAddress: string;
  documentNumber: string;
  documentType: 'FEE_INVOICE' | 'PAYMENT_RECEIPT' | 'REFUND_STATEMENT';
  issuedDateStr: string;
  studentName: string;
  registerNumber: string;
  departmentName: string;
  academicYear: string;
  title: string;
  totalAmountInr: string;
  paidAmountInr: string;
  balanceAmountInr: string;
  status: string;
  paymentReference: string;
  verificationCode: string;
}

function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Generates an accessible, searchable single-page A4 %PDF-1.4 document using embedded Type1 Helvetica.
 * Financial invoices & receipts remain pure PDF (never rasterized to WebP/PNG).
 */
export function buildAccessiblePdfBuffer(data: InvoicePdfPayload): { buffer: Buffer; sha256: string } {
  const lines: Array<{ x: number; y: number; size: number; text: string }> = [
    { x: 48, y: 790, size: 15, text: data.institutionName },
    { x: 48, y: 773, size: 9, text: data.institutionAddress },
    { x: 48, y: 748, size: 13, text: `OFFICIAL FINANCIAL DOCUMENT — ${data.documentType.replace(/_/g, ' ')}` },
    { x: 48, y: 726, size: 10, text: `Document Number : ${data.documentNumber}` },
    { x: 350, y: 726, size: 10, text: `Issue Date : ${data.issuedDateStr}` },
    { x: 48, y: 710, size: 10, text: `Status          : ${data.status}` },
    { x: 350, y: 710, size: 10, text: `Academic Year : ${data.academicYear}` },
    { x: 48, y: 682, size: 11, text: 'STUDENT DETAILS' },
    { x: 48, y: 664, size: 10, text: `Student Name    : ${data.studentName}` },
    { x: 48, y: 648, size: 10, text: `Register Number : ${data.registerNumber}` },
    { x: 48, y: 632, size: 10, text: `Department      : ${data.departmentName}` },
    { x: 48, y: 602, size: 11, text: 'FEE BREAKDOWN & SETTLEMENT' },
    { x: 48, y: 584, size: 10, text: `Fee Category    : ${data.title}` },
    { x: 48, y: 566, size: 10, text: `Total Assessed  : INR ${data.totalAmountInr}` },
    { x: 48, y: 550, size: 10, text: `Amount Paid     : INR ${data.paidAmountInr}` },
    { x: 48, y: 534, size: 10, text: `Balance Due     : INR ${data.balanceAmountInr}` },
    { x: 48, y: 516, size: 10, text: `Payment Ref     : ${data.paymentReference || 'N/A (Pending Counter Payment)'}` },
    { x: 48, y: 472, size: 9, text: `Verification Digest : ${data.verificationCode}` },
    { x: 48, y: 456, size: 8, text: 'System generated inside CampusOne Private Document Vault. Audit logged on every download.' },
  ];

  const streamCommands = [
    'q',
    '0.596 0.102 0.118 RG',
    '2 w',
    '48 762 m 547 762 l S',
    '0.85 0.85 0.85 RG 1 w',
    '48 696 m 547 696 l S',
    '48 618 m 547 618 l S',
    '48 498 m 547 498 l S',
    'Q',
    'BT',
  ];

  for (const line of lines) {
    streamCommands.push(`/F1 ${line.size} Tf`);
    streamCommands.push(`1 0 0 1 ${line.x} ${line.y} Tm`);
    streamCommands.push(`(${escapePdfText(line.text)}) Tj`);
  }
  streamCommands.push('ET');
  const contentStream = streamCommands.join('\n');
  const contentLen = Buffer.byteLength(contentStream, 'utf8');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${contentLen} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const buffer = Buffer.from(pdf, 'utf8');
  const sha256 = createHash('sha256').update(buffer).digest('hex');
  return { buffer, sha256 };
}
