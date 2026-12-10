const {
  addDays,
  calculateLateFee,
  assertCanBorrow,
} = require("../src/rules/borrowingRules");
const { ConflictError } = require("../src/errors/errors");

const HOUR_MS = 60 * 60 * 1000;
const borrowedAt = new Date("2026-01-01T10:00:00Z");
const dueAt = addDays(borrowedAt, 14);

describe("addDays", () => {
  test("adds 14 days", () => {
    expect(dueAt.toISOString()).toBe("2026-01-15T10:00:00.000Z");
  });

  test("does not change the original date", () => {
    expect(borrowedAt.toISOString()).toBe("2026-01-01T10:00:00.000Z");
  });
});

describe("calculateLateFee", () => {
  test("returned early: no fee", () => {
    expect(calculateLateFee(dueAt, addDays(borrowedAt, 3))).toBe(0);
  });

  test("returned exactly on the due date: no fee", () => {
    expect(calculateLateFee(dueAt, dueAt)).toBe(0);
  });

  test("1 hour late counts as a full day", () => {
    const returnedAt = new Date(dueAt.getTime() + HOUR_MS);
    expect(calculateLateFee(dueAt, returnedAt)).toBe(100);
  });

  test("returned after 17 days: 3 days late = 300", () => {
    expect(calculateLateFee(dueAt, addDays(borrowedAt, 17))).toBe(300);
  });
});

describe("assertCanBorrow", () => {
  const BOOK_ID = 1;
  const loanOf = (bookId) => ({ copy: { book_id: bookId } });
  const member = (fees = 0) => ({ outstanding_fees: fees });

  test("allows a member with no fees and no loans", () => {
    expect(() =>
      assertCanBorrow({ member: member(), activeLoans: [], bookId: BOOK_ID }),
    ).not.toThrow();
  });

  test("allows fees of exactly 1000", () => {
    expect(() =>
      assertCanBorrow({
        member: member(1000),
        activeLoans: [],
        bookId: BOOK_ID,
      }),
    ).not.toThrow();
  });

  test("blocks fees above 1000", () => {
    expect(() =>
      assertCanBorrow({
        member: member(1001),
        activeLoans: [],
        bookId: BOOK_ID,
      }),
    ).toThrow(ConflictError);
  });

  test("allows a 3rd loan (2 active)", () => {
    const activeLoans = [loanOf(2), loanOf(3)];
    expect(() =>
      assertCanBorrow({ member: member(), activeLoans, bookId: BOOK_ID }),
    ).not.toThrow();
  });

  test("blocks a 4th loan (3 active)", () => {
    const activeLoans = [loanOf(2), loanOf(3), loanOf(4)];
    expect(() =>
      assertCanBorrow({ member: member(), activeLoans, bookId: BOOK_ID }),
    ).toThrow(/Loan limit/);
  });

  test("blocks a second copy of the same book", () => {
    const activeLoans = [loanOf(BOOK_ID)];
    expect(() =>
      assertCanBorrow({ member: member(), activeLoans, bookId: BOOK_ID }),
    ).toThrow(/already has a copy/);
  });
});
