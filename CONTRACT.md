# Contract
## What you get
```
record:  { id, items: [{ components: [part, ...] }, ...], keptSupplierPos: [part, ...] }      lists, lines and parts can be missing, null or a text: pass them on as they are
part:    { id, supplierId, poNumber, description, keptFromOrderId, ... }
payment: { id, supplierId, date, allocations: [{ componentId, orderId, poNumber, itemDescription, amount }, ...] }
```
`inner(records, payments, idx)` returns
```
{ perComp: { partId: amount }, byPayment: Map(paymentId -> [{ componentId, amount }]), excess: [{ paymentId, supplierId, date, amount }],
  excessBySupplier: { supplierId: amount }, excessTotal: number, paidOf: (part) => number, paidByPaymentOf: (part) => Map(paymentId -> amount) | null }
```
`paidOf` and `paidByPaymentOf` know a part by the object itself (one of the records given to that call of `inner`), not by its id.

`tools`:
- `rowsOf(records)` -> `[{ o: record, c: part }]`, the parts money is owed for (only parts with an id);
- `worthOf(records)` -> a function `(record, part) => number`;
- `place(parts, rows)` -> `{ placed: [{ row, part, amount }], rest: [{ row, amount }] }`; `row` and `part` are the `key`s below. Another coder writes it; `test/standIn.js` has a simple one.

## What you return
| Function | Returns |
|---|---|
| `isLooseRow(row)` | `true` or `false` |
| `looseRowsOf(payments)` | `rows`: `[{ key, supplierId, orderId, poNumber, name, amount }]`; `key` is the text `<position in payments>:<position in allocations>`, e.g. `'0:2'`; `supplierId` of the payment; `name` is `itemDescription`; `amount` a number; the others as stored |
| `withMadeIds(records)` | `{ orders, copyOf, madeOf }`: `orders` the list of copies; `copyOf` a Map original part -> its copy; `madeOf` a Map made id -> original part. Not a list: `orders` is `[]` |
| `partsForRows(...)` | `parts`: `[{ key, orderId, supplierId, poNumber, name, hasId, keptFromOrderId, worth, paid }]`; `key` is the id as text (two parts with the same id give two entries with the same key), `orderId` the record's id, `name` the `description`, `hasId` is `false` for a made id, `worth` from `worthOf`, `paid` from `paidOf` of the `inner` call |
| `countLooseRows(inner, tools)` | a function `(records, payments, idx)` that returns the same shape as `inner`: `{ perComp, byPayment, excess, excessBySupplier, excessTotal, paidOf, paidByPaymentOf }`; without a loose row exactly what `inner` returned |
