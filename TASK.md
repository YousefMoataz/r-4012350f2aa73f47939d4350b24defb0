# Task
Write the five functions in `src/looseView.js`. Shapes: CONTRACT.md.

A given function `inner(records, payments, idx)` tells how much money counts on each part. It knows parts only by `id`. A payment row without a `componentId` (a **loose row**) is
counted by nobody, and a part without an `id` never reads any money. `countLooseRows` wraps `inner` so that loose rows count, each amount exactly once.
"No id" means missing, `null` or `''`, for a part's `id` and for a row's `componentId`.

1. `isLooseRow(row)`: `true` when `row` is an object (no list), has no `componentId`, and its `amount` as a number is above 0. Else `false`.
2. `looseRowsOf(payments)`: the loose rows of all payments, in order, as the list `rows` of CONTRACT.md. Not a list: `[]`. Payments that are no objects or have no `allocations` list are skipped,
   but still count for the position in `key`.
3. `withMadeIds(records)`: copies in which every part without an id has a made one. Parts are the objects in `record.items[].components` and in `record.keptSupplierPos`. Made ids are `no-id:1`,
   `no-id:2`, ... in the order records, then lines, then kept parts. A record without such a part is the same object as before; of the others only what changes is copied (record, line, part).
4. `partsForRows(records, payments, madeOf, inner, tools)`: `records` are the copies of step 3, `madeOf` its map. Calls `inner(records, payments)` once, and
   `tools.worthOf(records)` once, and returns one entry for each `{ o, c }` of `tools.rowsOf(records)`, in that order (CONTRACT.md: `parts`).
5. `countLooseRows(inner, tools)` returns a function `(records, payments, idx)`:
   1. No loose row in `payments`: return exactly `inner(records, payments, idx)`.
   2. `named = withMadeIds(records)`, `parts = partsForRows(named.orders, payments, named.madeOf, inner, tools)`, `{ placed, rest } = tools.place(parts, rows)`.
   3. Make copies of the payments: a loose row is replaced, at its place, by one row per share of it in `placed`: `{ ...row, componentId: share.part, orderId, poNumber, amount: share.amount }` with the
      `orderId` and `poNumber` of the entry of `parts` with that `key`. Parts can share an id, so several entries can have the key; then take the first of these that exists: the entry with the row's own
      `orderId` and `poNumber`, the one with its `orderId`, the one with its `poNumber`, the first one. A loose row without a share is left out. Other rows and payments without loose rows stay the same objects.
   4. `view = inner(named.orders, copies)` (no `idx`: an index of the old records does not fit the copies).
   5. Return `view` with these changes, so that no made id is ever visible outside:
      - `perComp`: without the made ids.
      - `byPayment`: a new Map; in entries of a made id, `componentId` is the `id` the part has in the original (`undefined`, `null` or `''`). A payment that has a loose row and is not in
        `view.byPayment` (all its money is in `rest`) gets an empty list: its stored rows must not be read instead.
      - `paidOf(part)`: a part of the original records without an id reads what its copy reads; any other part is passed on unchanged.
      - `paidByPaymentOf(part)`: for a part of the original records without an id always a Map `payment id -> amount` from `view.byPayment` (empty when nothing was paid); any other part is passed on.
      - `rest` goes to the supplier's general money: for each entry add `{ paymentId, supplierId, date, amount }` of its payment at the end of `excess`, add the amount to
        `excessBySupplier[supplierId]`, and set `excessTotal` to the sum of `excess`. Two decimals. `view`'s own lists and objects are not changed.

Nothing passed in is changed. The records and payments are read again on every call (no cache).

This code handles money records of a customer. Nothing passed in may be deleted or changed.

## Done when
`npm test` passes (it fails today). Hidden tests check every rule above with their own `inner` and `tools`.
