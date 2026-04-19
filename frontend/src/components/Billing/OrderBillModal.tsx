import React, { useEffect, useState } from 'react';
import api from '../../utils/api';
import {
  buildOrderBillData,
  downloadOrderBillPdf,
  formatCurrency,
  type OrderBillData,
} from '../../utils/orderBilling';

interface OrderBillModalProps {
  open: boolean;
  orderId: string | null;
  onClose: () => void;
}

const SummaryRow: React.FC<{ label: string; value: string; emphasis?: boolean }> = ({ label, value, emphasis = false }) => (
  <div className={`flex items-center justify-between gap-4 border-b border-gray-200 py-2 ${emphasis ? 'text-base font-semibold text-gray-900' : 'text-sm text-gray-700'}`}>
    <span>{label}</span>
    <span className={emphasis ? 'font-bold' : 'font-medium text-gray-900'}>{value}</span>
  </div>
);

const OrderBillModal: React.FC<OrderBillModalProps> = ({ open, orderId, onClose }) => {
  const [order, setOrder] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !orderId) {
      setOrder(null);
      setError('');
      return;
    }

    let isMounted = true;

    const fetchOrder = async () => {
      try {
        setLoading(true);
        setError('');
        const response = await api.get(`/orders/${orderId}`);
        if (isMounted && response.data.success) {
          setOrder(response.data.data as Record<string, unknown>);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err.response?.data?.message || 'Failed to load bill details');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    void fetchOrder();

    return () => {
      isMounted = false;
    };
  }, [open, orderId]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open || !orderId) {
    return null;
  }

  const bill: OrderBillData | null = order ? buildOrderBillData(order) : null;

  const handleDownload = () => {
    if (!bill) {
      return;
    }

    try {
      downloadOrderBillPdf(bill);
    } catch (_error) {
      setError('Failed to generate PDF bill');
    }
  };

  return (
    <div className="app-overlay z-[70] flex items-center justify-center p-4" onClick={onClose}>
      <div className="app-modal-panel max-h-[95vh] w-full max-w-6xl overflow-hidden" onClick={(event) => event.stopPropagation()}>
        <div className="flex flex-col gap-4 border-b border-[#dfe8d3] bg-[#fbfcf6] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#70825b]">Bill Preview</p>
            <h2 className="mt-1 text-2xl font-bold text-[#21311a]">Order Bill</h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleDownload}
              disabled={!bill || loading}
              className="rounded-xl bg-[#2d5016] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#233d12] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Download PDF
            </button>
            <button
              onClick={onClose}
              className="rounded-xl bg-[#e5ebda] px-4 py-2.5 text-sm font-semibold text-[#304823] transition-colors hover:bg-[#d7e3ca]"
            >
              Close
            </button>
          </div>
        </div>

        <div className="max-h-[calc(95vh-96px)] overflow-y-auto bg-[#eef1e8] p-4 sm:p-6">
          {loading && (
            <div className="rounded-3xl border border-[#dfe8d3] bg-white px-6 py-16 text-center text-gray-500 shadow-sm">
              Loading bill details...
            </div>
          )}

          {!loading && error && (
            <div className="rounded-3xl border border-red-200 bg-white px-6 py-10 text-center text-red-600 shadow-sm">
              {error}
            </div>
          )}

          {!loading && !error && bill && (
            <div className="mx-auto w-full max-w-4xl border border-gray-300 bg-white shadow-sm">
              <div className="border-b border-gray-300 px-6 py-6">
                <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                  <div>
                    <h3 className="text-3xl font-bold text-gray-900">{bill.websiteName}</h3>
                    <div className="mt-3 space-y-1 text-sm text-gray-700">
                      <p>Email: {bill.supportEmail}</p>
                      <p>Phone: {bill.supportPhone}</p>
                    </div>
                  </div>
                  <div className="space-y-1 text-sm text-gray-700 md:text-right">
                    <p className="text-2xl font-bold text-gray-900">Tax Invoice / Bill</p>
                    <p><span className="font-semibold">Bill No:</span> {bill.billNumber}</p>
                    <p><span className="font-semibold">Order ID:</span> {bill.orderId}</p>
                    <p><span className="font-semibold">Date:</span> {bill.issueDate}</p>
                  </div>
                </div>
              </div>

              <div className="border-b border-gray-300 px-6 py-5">
                <p className="text-sm font-semibold uppercase tracking-wide text-gray-700">Buyer</p>
                <div className="mt-3 space-y-1 text-sm text-gray-700">
                  <p className="font-semibold text-gray-900">{bill.buyer.name}</p>
                  <p>Email: {bill.buyer.email}</p>
                  <p>Phone: {bill.buyer.phone}</p>
                  <p>Address: {bill.buyer.address}</p>
                </div>
              </div>

              <div className="px-6 py-5">
                <div className="overflow-x-auto border border-gray-300">
                  <table className="min-w-[980px] w-full border-collapse">
                    <thead>
                      <tr className="bg-gray-100 text-left text-xs font-semibold uppercase tracking-wide text-gray-700">
                        <th className="border-b border-r border-gray-300 px-3 py-3">Vendor</th>
                        <th className="border-b border-r border-gray-300 px-3 py-3">Vendor Address</th>
                        <th className="border-b border-r border-gray-300 px-3 py-3">Contact</th>
                        <th className="border-b border-r border-gray-300 px-3 py-3">Product Name</th>
                        <th className="border-b border-r border-gray-300 px-3 py-3 text-right">Quantity</th>
                        <th className="border-b border-r border-gray-300 px-3 py-3 text-right">Amount</th>
                        <th className="border-b border-gray-300 px-3 py-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm text-gray-700">
                      {bill.rows.map((row, index) => (
                        <tr key={`${row.productName}-${index}`}>
                          <td className="border-b border-r border-gray-300 px-3 py-3 align-top font-semibold text-gray-900">{row.vendor}</td>
                          <td className="border-b border-r border-gray-300 px-3 py-3 align-top">{row.vendorAddress}</td>
                          <td className="border-b border-r border-gray-300 px-3 py-3 align-top">{row.vendorContact}</td>
                          <td className="border-b border-r border-gray-300 px-3 py-3 align-top text-gray-900">{row.productName}</td>
                          <td className="border-b border-r border-gray-300 px-3 py-3 text-right align-top">{row.quantity}</td>
                          <td className="border-b border-r border-gray-300 px-3 py-3 text-right align-top">{formatCurrency(row.amount)}</td>
                          <td className="border-b border-gray-300 px-3 py-3 text-right align-top font-semibold text-gray-900">{formatCurrency(row.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
                  <div className="space-y-4 text-sm text-gray-700">
                    <div>
                      <p className="font-semibold text-gray-900">Paid:</p>
                      <p>{bill.paymentLine}</p>
                      <p>Payment Status: {bill.paymentStatus}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">Delivery Location</p>
                      <p>{bill.deliveryLocation}</p>
                    </div>
                  </div>

                  <div className="border border-gray-300 p-4">
                    <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-700">Billing Totals</p>
                    <SummaryRow label="Subtotal" value={formatCurrency(bill.subtotal)} />
                    <SummaryRow label="VAT (13%)" value={formatCurrency(bill.vatAmount)} />
                    <SummaryRow label="Delivery Charge" value={formatCurrency(bill.deliveryCharge)} />
                    <SummaryRow label="Grand Total" value={formatCurrency(bill.total)} emphasis />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OrderBillModal;
