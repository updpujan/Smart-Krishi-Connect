export const BILLING_SITE_INFO = {
  name: 'SmartAgriConnect',
  email: 'info@smartagriconnect.com',
  phone: '+977-1-1235',
};

export interface OrderBillParty {
  name: string;
  email: string;
  phone: string;
  address: string;
}

export interface OrderBillRow {
  vendor: string;
  vendorAddress: string;
  vendorContact: string;
  productName: string;
  quantity: number;
  grossUnitAmount: number;
  amount: number;
  total: number;
}

export interface OrderBillData {
  billNumber: string;
  orderId: string;
  issueDate: string;
  websiteName: string;
  supportEmail: string;
  supportPhone: string;
  vendor: OrderBillParty;
  buyer: OrderBillParty;
  deliveryLocation: string;
  paymentLine: string;
  paymentStatus: string;
  rows: OrderBillRow[];
  subtotal: number;
  vatAmount: number;
  deliveryCharge: number;
  total: number;
}

const PDF_PAGE_WIDTH = 595.28;
const PDF_PAGE_HEIGHT = 841.89;
const PDF_MARGIN = 36;
const PDF_BOTTOM_MARGIN = 44;

const isRecord = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value)
);

export const roundCurrency = (value: number) => Math.round(value * 100) / 100;

export const formatCurrency = (value: number) => `Rs. ${roundCurrency(value).toFixed(2)}`;

export const formatBillDate = (value: string | Date) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'N/A';
  }

  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const joinTextParts = (...values: unknown[]) => values
  .map((value) => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    return '';
  })
  .filter(Boolean)
  .join(', ');

const getNestedRecord = (value: unknown) => (isRecord(value) ? value : undefined);

const getPartyAddress = (party: Record<string, unknown> | undefined) => {
  const deliveryAddress = getNestedRecord(party?.deliveryAddress);
  const location = getNestedRecord(party?.location);

  return joinTextParts(
    deliveryAddress?.addressLine1,
    party?.address,
    deliveryAddress?.city,
    deliveryAddress?.state,
    deliveryAddress?.zipCode,
    deliveryAddress?.country,
    location?.city,
    location?.district,
  ) || 'N/A';
};

const getBuyerAddress = (buyer: Record<string, unknown> | undefined, shippingAddress: Record<string, unknown> | undefined) => {
  if (shippingAddress) {
    return joinTextParts(
      shippingAddress['addressLine1'],
      shippingAddress['city'],
      shippingAddress['state'],
      shippingAddress['zipCode'],
      shippingAddress['country'],
    ) || 'N/A';
  }

  const buyerDelivery = getNestedRecord(buyer?.deliveryAddress);

  return joinTextParts(
    buyerDelivery?.addressLine1,
    buyer?.address,
    buyerDelivery?.city,
    buyerDelivery?.state,
    buyerDelivery?.zipCode,
    buyerDelivery?.country,
  ) || 'N/A';
};

const humanizePaymentMethod = (value: string) => (
  value
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase())
);

export const getOrderItemsTotal = (order: Record<string, unknown>) => {
  const items = Array.isArray(order.items) ? order.items : [];

  return roundCurrency(items.reduce((sum, item) => {
    const itemRecord = getNestedRecord(item);
    return sum + (Number(itemRecord?.price || 0) * Number(itemRecord?.quantity || 0));
  }, 0));
};

const getVatExclusiveUnitAmount = (grossUnitAmount: number) => (
  grossUnitAmount > 0 ? roundCurrency(grossUnitAmount / 1.13) : 0
);

const getGrossItemsTotal = (rows: OrderBillRow[]) => roundCurrency(
  rows.reduce((sum, row) => sum + roundCurrency(row.grossUnitAmount * row.quantity), 0),
);

const resolveDeliveryCharge = (order: Record<string, unknown>, grossItemsTotal: number) => {
  const storedDeliveryCharge = Number(order.deliveryCharge);
  if (Number.isFinite(storedDeliveryCharge) && storedDeliveryCharge >= 0) {
    return roundCurrency(storedDeliveryCharge);
  }

  const totalAmount = Number(order.totalAmount);
  if (Number.isFinite(totalAmount) && totalAmount >= grossItemsTotal) {
    return roundCurrency(totalAmount - grossItemsTotal);
  }

  return 0;
};

export const getOrderDeliveryCharge = (order: Record<string, unknown>) => (
  resolveDeliveryCharge(order, getOrderItemsTotal(order))
);

export const getOrderDisplayTotal = (order: Record<string, unknown>) => (
  roundCurrency(getOrderItemsTotal(order) + getOrderDeliveryCharge(order))
);

export const buildOrderBillData = (order: Record<string, unknown>): OrderBillData => {
  const seller = getNestedRecord(order.seller);
  const buyer = getNestedRecord(order.buyer);
  const shippingAddress = getNestedRecord(order.shippingAddress);
  const items = Array.isArray(order.items) ? order.items : [];

  const rows = items.map((item) => {
    const itemRecord = getNestedRecord(item);
    const product = getNestedRecord(itemRecord?.product);
    const quantity = Number(itemRecord?.quantity || 0);
    const grossUnitAmount = roundCurrency(Number(itemRecord?.price || 0));
    const amount = getVatExclusiveUnitAmount(grossUnitAmount);

    return {
      vendor: String(seller?.organizationName || seller?.name || 'Vendor'),
      vendorAddress: getPartyAddress(seller),
      vendorContact: joinTextParts(seller?.phone, seller?.email) || 'N/A',
      productName: String(product?.name || 'Product'),
      quantity,
      grossUnitAmount,
      amount,
      total: roundCurrency(amount * quantity),
    };
  });

  const subtotal = roundCurrency(rows.reduce((sum, row) => sum + row.total, 0));
  const vatAmount = roundCurrency(subtotal * 0.13);
  const grossItemsTotal = getGrossItemsTotal(rows);
  const deliveryCharge = resolveDeliveryCharge(order, grossItemsTotal);
  const total = roundCurrency(subtotal + vatAmount + deliveryCharge);
  const paymentMethod = String(order.paymentMethod || '');
  const paymentLine = paymentMethod.toLowerCase() === 'cash_on_delivery'
    ? 'Cash on Delivery'
    : `Online via ${humanizePaymentMethod(paymentMethod || 'khalti')}`;

  return {
    billNumber: String(order.billNumber || order.orderId || 'BILL'),
    orderId: String(order.orderId || 'N/A'),
    issueDate: formatBillDate(String(order.createdAt || new Date().toISOString())),
    websiteName: BILLING_SITE_INFO.name,
    supportEmail: BILLING_SITE_INFO.email,
    supportPhone: BILLING_SITE_INFO.phone,
    vendor: {
      name: String(seller?.organizationName || seller?.name || 'Vendor'),
      email: String(seller?.email || 'N/A'),
      phone: String(seller?.phone || 'N/A'),
      address: getPartyAddress(seller),
    },
    buyer: {
      name: String(buyer?.name || shippingAddress?.fullName || 'Buyer'),
      email: String(buyer?.email || 'N/A'),
      phone: String(buyer?.phone || shippingAddress?.phone || 'N/A'),
      address: getBuyerAddress(buyer, shippingAddress),
    },
    deliveryLocation: joinTextParts(
      shippingAddress?.addressLine1,
      shippingAddress?.city,
      shippingAddress?.state,
      shippingAddress?.zipCode,
      shippingAddress?.country,
    ) || 'N/A',
    paymentLine,
    paymentStatus: String(order.paymentStatus || 'N/A'),
    rows,
    subtotal,
    vatAmount,
    deliveryCharge,
    total,
  };
};

const sanitizePdfText = (value: string) => value
  .normalize('NFKD')
  .replace(/[^\x20-\x7E]/g, '?');

const escapePdfText = (value: string) => sanitizePdfText(value)
  .replace(/\\/g, '\\\\')
  .replace(/\(/g, '\\(')
  .replace(/\)/g, '\\)');

const estimateTextWidth = (value: string, fontSize: number) => sanitizePdfText(value).length * fontSize * 0.52;

const wrapPdfText = (value: string, maxWidth: number, fontSize: number) => {
  const safeValue = sanitizePdfText(value || 'N/A');
  if (!safeValue.trim()) {
    return ['N/A'];
  }

  const words = safeValue.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  words.forEach((word) => {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (estimateTextWidth(candidate, fontSize) <= maxWidth) {
      currentLine = candidate;
      return;
    }

    if (currentLine) {
      lines.push(currentLine);
      currentLine = '';
    }

    if (estimateTextWidth(word, fontSize) <= maxWidth) {
      currentLine = word;
      return;
    }

    let remaining = word;
    while (remaining.length > 0) {
      let sliceLength = remaining.length;
      while (sliceLength > 1 && estimateTextWidth(remaining.slice(0, sliceLength), fontSize) > maxWidth) {
        sliceLength -= 1;
      }

      lines.push(remaining.slice(0, sliceLength));
      remaining = remaining.slice(sliceLength);
    }
  });

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines.length ? lines : ['N/A'];
};

const createPdfFromPages = (pages: string[]) => {
  const objects: string[] = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${5 + (index * 2)} 0 R`).join(' ')}] >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';

  pages.forEach((content, index) => {
    const pageObjectId = 5 + (index * 2);
    const contentObjectId = pageObjectId + 1;
    objects[pageObjectId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PAGE_WIDTH} ${PDF_PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjectId} 0 R >>`;
    objects[contentObjectId] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (let index = 1; index < objects.length; index += 1) {
    offsets[index] = pdf.length;
    pdf += `${index} 0 obj\n${objects[index]}\nendobj\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length}\n`;
  pdf += '0000000000 65535 f \n';

  for (let index = 1; index < objects.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([new TextEncoder().encode(pdf)], { type: 'application/pdf' });
};

export const downloadOrderBillPdf = (bill: OrderBillData) => {
  const pages: string[][] = [[]];
  let pageIndex = 0;
  let cursorY = PDF_PAGE_HEIGHT - PDF_MARGIN;

  const currentPage = () => pages[pageIndex];
  const addCommand = (command: string) => {
    currentPage().push(command);
  };
  const addText = (text: string, x: number, y: number, fontSize = 10, font: 'F1' | 'F2' = 'F1') => {
    addCommand(`BT /${font} ${fontSize} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${escapePdfText(text)}) Tj ET`);
  };
  const addLine = (x1: number, y1: number, x2: number, y2: number) => {
    addCommand(`0.8 w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  };
  const addRect = (x: number, topY: number, width: number, height: number) => {
    addCommand(`${x.toFixed(2)} ${(topY - height).toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re S`);
  };
  const startNewPage = () => {
    pages.push([]);
    pageIndex += 1;
    cursorY = PDF_PAGE_HEIGHT - PDF_MARGIN;
  };
  const ensureSpace = (height: number, onPageBreak?: () => void) => {
    if (cursorY - height < PDF_BOTTOM_MARGIN) {
      startNewPage();
      if (onPageBreak) {
        onPageBreak();
      }
    }
  };
  const drawWrappedBlock = (
    label: string,
    value: string,
    x: number,
    width: number,
    fontSize = 10,
    labelFontSize = 9,
  ) => {
    addText(label, x, cursorY, labelFontSize, 'F2');
    cursorY -= 14;
    const lines = wrapPdfText(value, width, fontSize);
    lines.forEach((line) => {
      addText(line, x, cursorY, fontSize);
      cursorY -= 12;
    });
    cursorY -= 8;
  };

  addText(bill.websiteName, PDF_MARGIN, cursorY, 20, 'F2');
  addText('Tax Invoice / Bill', PDF_PAGE_WIDTH - 190, cursorY, 18, 'F2');
  cursorY -= 18;
  addText(`Email: ${bill.supportEmail}`, PDF_MARGIN, cursorY, 10);
  addText(`Bill No: ${bill.billNumber}`, PDF_PAGE_WIDTH - 190, cursorY, 10, 'F2');
  cursorY -= 14;
  addText(`Phone: ${bill.supportPhone}`, PDF_MARGIN, cursorY, 10);
  addText(`Date: ${bill.issueDate}`, PDF_PAGE_WIDTH - 190, cursorY, 10);
  cursorY -= 10;
  addLine(PDF_MARGIN, cursorY, PDF_PAGE_WIDTH - PDF_MARGIN, cursorY);
  cursorY -= 18;

  addText(`Order ID: ${bill.orderId}`, PDF_MARGIN, cursorY, 10);
  cursorY -= 18;
  drawWrappedBlock('Buyer', `${bill.buyer.name}\n${bill.buyer.email}\n${bill.buyer.phone}\n${bill.buyer.address}`.replace(/\n/g, ' | '), PDF_MARGIN, PDF_PAGE_WIDTH - (PDF_MARGIN * 2));
  addLine(PDF_MARGIN, cursorY, PDF_PAGE_WIDTH - PDF_MARGIN, cursorY);
  cursorY -= 16;

  const tableColumns = [
    { key: 'vendor', label: 'Vendor', width: 72, align: 'left' as const },
    { key: 'vendorAddress', label: 'Vendor Address', width: 114, align: 'left' as const },
    { key: 'vendorContact', label: 'Contact', width: 90, align: 'left' as const },
    { key: 'productName', label: 'Product', width: 110, align: 'left' as const },
    { key: 'quantity', label: 'Qty', width: 33, align: 'center' as const },
    { key: 'amount', label: 'Amount', width: 46, align: 'right' as const },
    { key: 'total', label: 'Total', width: 58, align: 'right' as const },
  ];
  const tableWidth = tableColumns.reduce((sum, column) => sum + column.width, 0);
  const tableLeft = PDF_MARGIN;

  const renderTableHeader = () => {
    ensureSpace(26);
    let x = tableLeft;
    const headerTop = cursorY;
    const headerHeight = 22;
    addRect(tableLeft, headerTop, tableWidth, headerHeight);

    tableColumns.forEach((column) => {
      addText(column.label, x + 4, headerTop - 14, 8.5, 'F2');
      x += column.width;
      if (x < tableLeft + tableWidth) {
        addLine(x, headerTop, x, headerTop - headerHeight);
      }
    });

    cursorY -= headerHeight;
  };

  renderTableHeader();

  bill.rows.forEach((row) => {
    const cells = tableColumns.map((column) => {
      const rawValue = row[column.key as keyof OrderBillRow];
      if (column.key === 'amount' || column.key === 'total') {
        return wrapPdfText(formatCurrency(Number(rawValue || 0)), column.width - 8, 8.3);
      }
      return wrapPdfText(String(rawValue ?? 'N/A'), column.width - 8, 8.3);
    });
    const maxLines = Math.max(...cells.map((lines) => lines.length), 1);
    const rowHeight = Math.max(24, (maxLines * 10) + 8);
    ensureSpace(rowHeight + 6, renderTableHeader);

    const rowTop = cursorY;
    let x = tableLeft;
    addRect(tableLeft, rowTop, tableWidth, rowHeight);

    cells.forEach((lines, cellIndex) => {
      const column = tableColumns[cellIndex];
      const cellX = x;
      const textYStart = rowTop - 12;
      lines.forEach((line, lineIndex) => {
        const textWidth = estimateTextWidth(line, 8.3);
        const baseX = column.align === 'right'
          ? cellX + column.width - textWidth - 4
          : column.align === 'center'
            ? cellX + ((column.width - textWidth) / 2)
            : cellX + 4;
        addText(line, baseX, textYStart - (lineIndex * 10), 8.3);
      });
      x += column.width;
      if (x < tableLeft + tableWidth) {
        addLine(x, rowTop, x, rowTop - rowHeight);
      }
    });

    cursorY -= rowHeight;
  });

  cursorY -= 18;
  ensureSpace(120);
  addText('Billing Summary', PDF_MARGIN, cursorY, 12, 'F2');
  cursorY -= 16;
  addText(`Subtotal: ${formatCurrency(bill.subtotal)}`, PDF_MARGIN, cursorY, 10);
  cursorY -= 12;
  addText(`VAT (13%): ${formatCurrency(bill.vatAmount)}`, PDF_MARGIN, cursorY, 10);
  cursorY -= 12;
  addText(`Delivery Charge: ${formatCurrency(bill.deliveryCharge)}`, PDF_MARGIN, cursorY, 10);
  cursorY -= 12;
  addText(`Grand Total: ${formatCurrency(bill.total)}`, PDF_MARGIN, cursorY, 11, 'F2');
  cursorY -= 18;
  addText(`Paid: ${bill.paymentLine}`, PDF_MARGIN, cursorY, 10);
  cursorY -= 12;
  addText(`Payment Status: ${bill.paymentStatus}`, PDF_MARGIN, cursorY, 10);
  cursorY -= 12;
  const deliveryLines = wrapPdfText(`Delivery Location: ${bill.deliveryLocation}`, PDF_PAGE_WIDTH - (PDF_MARGIN * 2), 10);
  deliveryLines.forEach((line) => {
    addText(line, PDF_MARGIN, cursorY, 10);
    cursorY -= 12;
  });

  const blob = createPdfFromPages(pages.map((page) => page.join('\n')));
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `${bill.billNumber}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(blobUrl);
};
