// See TASK.md and CONTRACT.md
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const noId = (v) => v === undefined || v === null || v === '';
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function isLooseRow(row) {
    if (!isObj(row)) return false;
    if (!noId(row.componentId)) return false;
    let amount;
    try {
        amount = Number(row.amount);
    } catch {
        return false;
    }
    return amount > 0;
}

export function looseRowsOf(payments) {
    const rows = [];
    if (!Array.isArray(payments)) return rows;
    payments.forEach((payment, pi) => {
        if (!isObj(payment) || !Array.isArray(payment.allocations)) return;
        payment.allocations.forEach((alloc, ai) => {
            if (!isLooseRow(alloc)) return;
            rows.push({
                key: `${pi}:${ai}`,
                supplierId: payment.supplierId,
                orderId: alloc.orderId,
                poNumber: alloc.poNumber,
                name: alloc.itemDescription,
                amount: Number(alloc.amount),
            });
        });
    });
    return rows;
}

export function withMadeIds(records) {
    const copyOf = new Map();
    const madeOf = new Map();
    if (!Array.isArray(records)) return { orders: [], copyOf, madeOf };
    let counter = 0;
    const orders = records.map((record) => {
        if (!isObj(record)) return record;
        const makePart = (part) => {
            if (!isObj(part) || !noId(part.id)) return part;
            if (copyOf.has(part)) return copyOf.get(part);
            counter += 1;
            const madeId = `no-id:${counter}`;
            const copy = { ...part, id: madeId };
            copyOf.set(part, copy);
            madeOf.set(madeId, part);
            return copy;
        };
        let items = record.items;
        let itemsChanged = false;
        if (Array.isArray(items)) {
            const newItems = items.map((line) => {
                if (!isObj(line) || !Array.isArray(line.components)) return line;
                let lineChanged = false;
                const newComps = line.components.map((part) => {
                    const made = makePart(part);
                    if (made !== part) lineChanged = true;
                    return made;
                });
                if (!lineChanged) return line;
                itemsChanged = true;
                return { ...line, components: newComps };
            });
            if (itemsChanged) items = newItems;
        }
        let kept = record.keptSupplierPos;
        let keptChanged = false;
        if (Array.isArray(kept)) {
            const newKept = kept.map((part) => {
                const made = makePart(part);
                if (made !== part) keptChanged = true;
                return made;
            });
            if (keptChanged) kept = newKept;
        }
        if (!itemsChanged && !keptChanged) return record;
        const copy = { ...record };
        if (itemsChanged) copy.items = items;
        if (keptChanged) copy.keptSupplierPos = kept;
        return copy;
    });
    return { orders, copyOf, madeOf };
}

export function partsForRows(records, payments, madeOf, inner, tools) {
    const view = inner(records, payments);
    const worthFn = tools.worthOf(records);
    const rows = tools.rowsOf(records);
    const parts = [];
    for (const row of rows) {
        const o = row.o;
        const c = row.c;
        parts.push({
            key: String(c.id),
            orderId: o.id,
            supplierId: c.supplierId,
            poNumber: c.poNumber,
            name: c.description,
            hasId: !madeOf.has(c.id),
            keptFromOrderId: c.keptFromOrderId,
            worth: worthFn(o, c),
            paid: view.paidOf(c),
        });
    }
    return parts;
}

export function countLooseRows(inner, tools) {
    return function (records, payments, idx) {
        const rows = looseRowsOf(payments);
        if (rows.length === 0) return inner(records, payments, idx);

        const named = withMadeIds(records);
        const parts = partsForRows(named.orders, payments, named.madeOf, inner, tools);
        const { placed, rest } = tools.place(parts, rows);

        const pickPart = (key, alloc) => {
            const candidates = parts.filter((p) => p.key === key);
            return (
                candidates.find((p) => p.orderId === alloc.orderId && p.poNumber === alloc.poNumber) ||
                candidates.find((p) => p.orderId === alloc.orderId) ||
                candidates.find((p) => p.poNumber === alloc.poNumber) ||
                candidates[0]
            );
        };

        const copies = payments.map((payment, pi) => {
            if (!isObj(payment) || !Array.isArray(payment.allocations)) return payment;
            if (!payment.allocations.some(isLooseRow)) return payment;
            const newAllocs = [];
            payment.allocations.forEach((alloc, ai) => {
                if (!isLooseRow(alloc)) {
                    newAllocs.push(alloc);
                    return;
                }
                const rowKey = `${pi}:${ai}`;
                for (const share of placed) {
                    if (share.row !== rowKey) continue;
                    const chosen = pickPart(share.part, alloc);
                    newAllocs.push({
                        ...alloc,
                        componentId: share.part,
                        orderId: chosen ? chosen.orderId : alloc.orderId,
                        poNumber: chosen ? chosen.poNumber : alloc.poNumber,
                        amount: share.amount,
                    });
                }
            });
            return { ...payment, allocations: newAllocs };
        });

        const view = inner(named.orders, copies);

        const perComp = {};
        if (view.perComp && typeof view.perComp === 'object') {
            for (const k of Object.keys(view.perComp)) {
                if (!named.madeOf.has(k)) perComp[k] = view.perComp[k];
            }
        }

        const byPayment = new Map();
        if (view.byPayment instanceof Map) {
            for (const [pid, list] of view.byPayment) {
                if (!Array.isArray(list)) {
                    byPayment.set(pid, list);
                    continue;
                }
                byPayment.set(
                    pid,
                    list.map((entry) => {
                        if (entry && named.madeOf.has(entry.componentId)) {
                            const orig = named.madeOf.get(entry.componentId);
                            return { ...entry, componentId: orig ? orig.id : undefined };
                        }
                        return entry;
                    })
                );
            }
        }
        payments.forEach((payment) => {
            if (!isObj(payment) || !Array.isArray(payment.allocations)) return;
            if (!payment.allocations.some(isLooseRow)) return;
            if (!byPayment.has(payment.id)) byPayment.set(payment.id, []);
        });

        const paidOf = (part) => {
            if (named.copyOf.has(part)) return view.paidOf(named.copyOf.get(part));
            return view.paidOf(part);
        };

        const paidByPaymentOf = (part) => {
            if (!named.copyOf.has(part)) return view.paidByPaymentOf(part);
            const copy = named.copyOf.get(part);
            const map = new Map();
            if (view.byPayment instanceof Map) {
                for (const [pid, list] of view.byPayment) {
                    if (!Array.isArray(list)) continue;
                    let sum = 0;
                    let found = false;
                    for (const entry of list) {
                        if (entry && entry.componentId === copy.id) {
                            sum += Number(entry.amount) || 0;
                            found = true;
                        }
                    }
                    if (found) map.set(pid, sum);
                }
            }
            return map;
        };

        const excess = Array.isArray(view.excess) ? [...view.excess] : [];
        const excessBySupplier =
            view.excessBySupplier && typeof view.excessBySupplier === 'object'
                ? { ...view.excessBySupplier }
                : {};
        for (const entry of rest) {
            const paymentIndex = parseInt(String(entry.row).split(':')[0], 10);
            const payment = payments[paymentIndex];
            const supplierId = payment ? payment.supplierId : undefined;
            const amount = round2(Number(entry.amount) || 0);
            excess.push({
                paymentId: payment ? payment.id : undefined,
                supplierId,
                date: payment ? payment.date : undefined,
                amount,
            });
            excessBySupplier[supplierId] = round2(
                (Number(excessBySupplier[supplierId]) || 0) + amount
            );
        }
        let sum = 0;
        for (const entry of excess) sum += Number(entry && entry.amount) || 0;
        const excessTotal = round2(sum);

        return {
            ...view,
            perComp,
            byPayment,
            excess,
            excessBySupplier,
            excessTotal,
            paidOf,
            paidByPaymentOf,
        };
    };
}
