export const BILLING_SITE_INFO = {
  name: 'SmartAgriConnect',
  email: 'info@smartagriconnect.com',
  phone: '+977-1-1235',
};

export const roundCurrency = (value: number) => Math.round(value * 100) / 100;

export const generateBillNumber = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const timestampSuffix = String(now.getTime()).slice(-6);
  const randomSuffix = Math.floor(100 + Math.random() * 900);

  return `BILL-${year}${month}${day}-${timestampSuffix}${randomSuffix}`;
};

const getItemProductType = (item: any) => {
  const product = item?.product;
  if (product && typeof product === 'object' && 'type' in product) {
    return String(product.type || '');
  }

  return String(item?.type || '');
};

const getOrderItemsGrossTotal = (items: any[] = []) => roundCurrency(
  items.reduce((sum, item) => (
    sum + (Number(item?.price || 0) * Number(item?.quantity || 0))
  ), 0),
);

export const inferDeliveryChargeFromItems = (items: any[] = []) => {
  if (!Array.isArray(items) || items.length === 0) {
    return 0;
  }

  const knownTypes = items
    .map((item) => getItemProductType(item))
    .filter(Boolean);

  if (knownTypes.length === 0) {
    return 0;
  }

  return knownTypes.some((type) => type === 'B2B') ? 50 : 5;
};

const deriveDeliveryChargeFromTotal = (order: any) => {
  const items = Array.isArray(order?.items) ? order.items : [];
  const storedTotalAmount = Number(order?.totalAmount);
  if (!Number.isFinite(storedTotalAmount) || storedTotalAmount < 0) {
    return null;
  }

  const itemsGrossTotal = getOrderItemsGrossTotal(items);
  if (storedTotalAmount >= itemsGrossTotal) {
    return roundCurrency(storedTotalAmount - itemsGrossTotal);
  }

  return null;
};

export const allocateDeliveryCharges = (
  entries: Array<{ key: string; subtotal: number }>,
  totalDeliveryCharge: number,
) => {
  const normalizedTotal = roundCurrency(totalDeliveryCharge);
  if (!entries.length || normalizedTotal <= 0) {
    return {} as Record<string, number>;
  }

  const subtotalSum = entries.reduce((sum, entry) => sum + Math.max(0, entry.subtotal), 0);
  if (subtotalSum <= 0) {
    const evenShare = roundCurrency(normalizedTotal / entries.length);
    let allocated = 0;

    return entries.reduce<Record<string, number>>((accumulator, entry, index) => {
      const value = index === entries.length - 1
        ? roundCurrency(normalizedTotal - allocated)
        : evenShare;
      allocated = roundCurrency(allocated + value);
      accumulator[entry.key] = value;
      return accumulator;
    }, {});
  }

  let allocated = 0;

  return entries.reduce<Record<string, number>>((accumulator, entry, index) => {
    const proportionalValue = roundCurrency((normalizedTotal * Math.max(0, entry.subtotal)) / subtotalSum);
    const value = index === entries.length - 1
      ? roundCurrency(normalizedTotal - allocated)
      : proportionalValue;

    allocated = roundCurrency(allocated + value);
    accumulator[entry.key] = value;
    return accumulator;
  }, {});
};

export const resolveOrderDeliveryCharge = (order: any) => {
  const storedDeliveryCharge = Number(order?.deliveryCharge);
  if (Number.isFinite(storedDeliveryCharge) && storedDeliveryCharge >= 0) {
    return roundCurrency(storedDeliveryCharge);
  }

  const derivedDeliveryCharge = deriveDeliveryChargeFromTotal(order);
  if (derivedDeliveryCharge !== null) {
    return derivedDeliveryCharge;
  }

  return inferDeliveryChargeFromItems(Array.isArray(order?.items) ? order.items : []);
};

export const getOrderBillingPatch = (order: any) => {
  const patch: Record<string, number | string> = {};

  if (!order?.billNumber) {
    patch.billNumber = generateBillNumber();
  }

  if (order?.deliveryCharge === undefined || order?.deliveryCharge === null) {
    const derivedDeliveryCharge = deriveDeliveryChargeFromTotal(order);
    patch.deliveryCharge = derivedDeliveryCharge !== null
      ? derivedDeliveryCharge
      : resolveOrderDeliveryCharge(order);
  }

  return patch;
};

export const getVatExclusiveUnitAmount = (grossUnitAmount: number) => {
  if (!Number.isFinite(grossUnitAmount) || grossUnitAmount <= 0) {
    return 0;
  }

  return roundCurrency(grossUnitAmount / 1.13);
};

export const buildOrderBillSummary = (order: any) => {
  const items = Array.isArray(order?.items) ? order.items : [];
  const rows: Array<{
    productName: string;
    quantity: number;
    unitAmount: number;
    taxableUnitAmount: number;
    lineTotal: number;
  }> = items.map((item: any) => {
    const quantity = Number(item?.quantity || 0);
    const unitAmount = roundCurrency(Number(item?.price || 0));
    const taxableUnitAmount = getVatExclusiveUnitAmount(unitAmount);
    const lineTotal = roundCurrency(taxableUnitAmount * quantity);

    return {
      productName: item?.product?.name || 'Product',
      quantity,
      unitAmount,
      taxableUnitAmount,
      lineTotal,
    };
  });

  const subtotal = roundCurrency(rows.reduce((sum: number, row) => sum + row.lineTotal, 0));
  const vatAmount = roundCurrency(subtotal * 0.13);
  const deliveryCharge = resolveOrderDeliveryCharge(order);
  const total = roundCurrency(subtotal + vatAmount + deliveryCharge);

  return {
    rows,
    subtotal,
    vatAmount,
    deliveryCharge,
    total,
  };
};
