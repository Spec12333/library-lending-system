const { rules } = require("../config/config");
const { ConflictError } = require("../errors/errors");

const DAY_MS = 24 * 60 * 60 * 1000;

function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

function calculateLateFee(dueAt, returnedAt) {
  const lateMs = returnedAt.getTime() - dueAt.getTime();
  if (lateMs <= 0) {
    return 0;
  }

  const daysLate = Math.ceil(lateMs / DAY_MS);
  return daysLate * rules.LATE_FEE_PER_DAY;
}

function assertCanBorrow({ member, activeLoans, bookId }) {
  if (member.outstanding_fees > rules.MAX_OUTSTANDING_FEES) {
    throw new ConflictError(
      `Outstanding fees ${member.outstanding_fees} exceed the limit of ${rules.MAX_OUTSTANDING_FEES}`,
    );
  }

  if (activeLoans.length >= rules.MAX_ACTIVE_LOANS) {
    throw new ConflictError(
      `Loan limit reached: a member can hold at most ${rules.MAX_ACTIVE_LOANS} books`,
    );
  }

  const alreadyHasBook = activeLoans.some(
    (loan) => loan.copy.book_id === bookId,
  );
  if (alreadyHasBook) {
    throw new ConflictError("Member already has a copy of this book");
  }
}

module.exports = { addDays, calculateLateFee, assertCanBorrow };
