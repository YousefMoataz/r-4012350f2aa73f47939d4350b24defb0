// Simple stand-ins for the three things the wrapper gets. Do not change.
const noId = (v) => v === undefined || v === null || v === '';
const partsOf = (o) => [...(o.items || []).flatMap((i) => (i && Array.isArray(i.components) ? i.components : [])), ...(o.keptSupplierPos || [])].filter((c) => c && typeof c === 'object');
const rowsOf = (records) => records.flatMap((o) => partsOf(o).filter((c) => !noId(c.id)).map((c) => ({ o, c })));
const worthOf = () => (o, c) => c.quantity * c.unitCost;
export function inner(records, payments) {
    const perComp = {}, byPayment = new Map(), owed = rowsOf(records);
    payments.forEach((sp) => ((sp && sp.allocations) || []).forEach((a) => {
        if (!a || noId(a.componentId)) return;
        perComp[a.componentId] = (perComp[a.componentId] || 0) + a.amount;
        if (!byPayment.has(sp.id)) byPayment.set(sp.id, []);
        const list = byPayment.get(sp.id), old = list.find((x) => x.componentId === a.componentId);
        if (old) old.amount += a.amount; else list.push({ componentId: a.componentId, amount: a.amount });
    }));
    return { perComp, byPayment, excess: [], excessBySupplier: {}, excessTotal: 0, paidOf: (c) => (owed.some((r) => r.c === c) ? perComp[c.id] || 0 : 0), paidByPaymentOf: () => null };
}
// same supplier, record and PO number only
const place = (parts, rows) => {
    const room = parts.map((p) => p.worth - p.paid), placed = [], rest = [];
    rows.forEach((r) => {
        let left = r.amount;
        parts.forEach((p, k) => {
            const take = p.supplierId === r.supplierId && p.orderId === r.orderId && p.poNumber === r.poNumber ? Math.min(left, room[k]) : 0;
            if (take > 0) { placed.push({ row: r.key, part: p.key, amount: take }); left -= take; room[k] -= take; }
        });
        if (left > 0) rest.push({ row: r.key, amount: left });
    });
    return { placed, rest };
};
export const tools = { rowsOf, worthOf, place };
