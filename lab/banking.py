"""Transfer rules. All money amounts are integer paise."""


def verify_ledger(x, y, balances, rows, postings):
    expected = []
    delta = 0
    seen = set()
    for tx, attempt, debit, credit, amount in rows:
        if tx not in ("A", "B") or tx in seen or attempt not in (1, 2, 3):
            raise ValueError("Unknown or repeated business transfer")
        seen.add(tx)
        if (debit, credit, amount) != ((x, y, 30000) if tx == "A" else (y, x, 20000)):
            raise ValueError("Transfer direction or amount changed")
        delta += amount if tx == "B" else -amount
        expected.extend([(tx, attempt, debit, -amount), (tx, attempt, credit, amount)])
    if sorted(postings) != sorted(expected):
        raise ValueError(
            "Each committed attempt must have exactly two matching postings"
        )
    if balances != [(x, 100000 + delta), (y, 70000 - delta)]:
        raise ValueError("Balances disagree with the ledger")


def retry_victim(transaction, rollback, retryable):
    for attempt in (2, 3):
        try:
            transaction(attempt)
            return attempt
        except retryable as error:
            rollback()
            if attempt == 3:
                raise RuntimeError(
                    "Transfer stopped after three aborted attempts"
                ) from error
