import test from 'node:test'; import assert from 'node:assert/strict';
import { countLooseRows, isLooseRow, looseRowsOf, withMadeIds } from '../src/looseView.js';
import { inner, tools } from './standIn.js';
const part = (m) => ({ supplierId: 's1', poNumber: 'PO-1', description: 'bolt', quantity: 4, unitCost: 100, ...m });
const pay = (id, amount, m) => ({ id, supplierId: 's1', date: '2026-01-01', allocations: [{ orderId: 'R1', poNumber: 'PO-1', itemDescription: 'bolt', amount, ...m }] });
test('a loose row counts on the part without an id', () => {
    const c = part(), view = countLooseRows(inner, tools)([{ id: 'R1', items: [{ components: [c] }] }], [pay('m1', 400)]);
    assert.equal(view.paidOf(c), 400); assert.deepEqual([...view.paidByPaymentOf(c)], [['m1', 400]]);
    assert.deepEqual(view.perComp, {}); assert.deepEqual(view.byPayment.get('m1'), [{ componentId: undefined, amount: 400 }]); assert.equal(view.excessTotal, 0);
});
test('too much goes to the general money', () => {
    const c = part(), view = countLooseRows(inner, tools)([{ id: 'R1', items: [{ components: [c] }] }], [pay('m1', 500)]);
    assert.equal(view.paidOf(c), 400); assert.deepEqual(view.excess, [{ paymentId: 'm1', supplierId: 's1', date: '2026-01-01', amount: 100 }]); assert.deepEqual([view.excessBySupplier, view.excessTotal], [{ s1: 100 }, 100]);
});
test('the small functions', () => {
    assert.equal(isLooseRow({ amount: 1 }), true); assert.equal(isLooseRow({ amount: 1, componentId: 'a' }), false);
    assert.equal(looseRowsOf([null, pay('m1', 5)])[0].key, '1:0');
    const c = part(), made = withMadeIds([{ id: 'R1', items: [{ components: [c] }] }]);
    assert.equal(made.madeOf.get('no-id:1'), c); assert.equal(made.copyOf.get(c).id, 'no-id:1'); assert.equal(c.id, undefined);
});
