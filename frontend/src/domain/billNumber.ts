export function formatBillNumber(series: string, financialYear: string, seq: number): string {
  const cleanSeries = (series || 'INV').replace(/-\d+$/, '');
  return `${cleanSeries}/${financialYear}/${String(seq).padStart(4, '0')}`;
}

export function buildUpiUri(params: {
  upiId: string;
  shopName: string;
  amountPaise: number;
  invoiceNo: string;
}): string {
  const amount = (Math.max(0, Math.trunc(params.amountPaise)) / 100).toFixed(2);
  const query = new URLSearchParams({
    pa: params.upiId.trim(),
    pn: params.shopName.trim(),
    am: amount,
    cu: 'INR',
    tn: params.invoiceNo,
  });
  return `upi://pay?${query.toString()}`;
}
