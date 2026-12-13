import {
  downloadRepairOrder,
  getBomItems,
  getRequisiteHistory,
  lookupSalesOrder,
  retryRequisiteSync,
  submitSiteRequisite,
  updateRequisiteStatus,
} from './bomGeneratedApi';

const assertNonEmpty = (value, label) => {
  const normalized = String(value ?? '').trim();
  if (!normalized) throw new Error(`${label} is required`);
  return normalized;
};

const assertPositiveId = (value, label) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new Error(`Invalid ${label}`);
  return id;
};

export const bomAPI = {
  fetchBOM: (salesOrder, cabinetPosition, search) => getBomItems(
    assertNonEmpty(salesOrder, 'Sales order'),
    assertNonEmpty(cabinetPosition, 'Cabinet position'),
    search,
  ),
  submitRequisite: submitSiteRequisite,

  getHistory: async (limit = 50, offset = 0) => {
    const history = [];
    while (history.length < limit) {
      const pageLimit = Math.min(50, limit - history.length);
      const page = await getRequisiteHistory(pageLimit, offset + history.length);
      history.push(...page);
      if (page.length < pageLimit) break;
    }
    return history;
  },

  updateStatus: (soId, status) => updateRequisiteStatus(assertPositiveId(soId, 'SO id'), status),
  retrySync: (soId) => retryRequisiteSync(assertPositiveId(soId, 'SO id')),
  lookupSO: (salesOrder) => lookupSalesOrder(assertNonEmpty(salesOrder, 'Sales order')),

  downloadRepairOrder: async (soId, salesOrder) => {
    const blob = await downloadRepairOrder(assertPositiveId(soId, 'SO id'));
    const url = globalThis.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `repair_order_${assertNonEmpty(salesOrder, 'Sales order')}.xlsx`;
    link.click();
    setTimeout(() => globalThis.URL.revokeObjectURL(url), 10000);
  },
};
