const { sequelize, Member, Book, Loan, Copy } = require("../models");
const { NotFoundError, ConflictError } = require("../errors/errors");
const {
  assertCanBorrow,
  addDays,
  calculateLateFee,
} = require("../rules/borrowingRules");
const { rules } = require("../config/config");
const clock = require("../utils/clock");

const borrowBook = async ({ member_id, book_id }) => {
  return sequelize.transaction(async (transaction) => {
    const member = await Member.findByPk(member_id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!member) {
      throw new NotFoundError(`Member ${member_id} not found`);
    }

    const book = await Book.findByPk(book_id, { transaction });
    if (!book) {
      throw new NotFoundError(`Book ${book_id} not found`);
    }

    const activeLoans = await Loan.findAll({
      where: { member_id, returned_at: null },
      include: [{ model: Copy, as: "copy", attributes: ["book_id"] }],
      transaction,
    });

    assertCanBorrow({ member, activeLoans, bookId: book.id });

    const copy = await Copy.findOne({
      where: { book_id, status: "available" },
      order: [["id", "ASC"]],
      lock: transaction.LOCK.UPDATE,
      skipLocked: true,
      transaction,
    });
    if (!copy) {
      throw new ConflictError(`No available copies of "${book.title}"`);
    }

    await copy.update({ status: "borrowed" }, { transaction });

    const borrowedAt = clock.now();
    return Loan.create(
      {
        copy_id: copy.id,
        member_id,
        borrowed_at: borrowedAt,
        due_at: addDays(borrowedAt, rules.LOAN_PERIOD_DAYS),
      },
      { transaction },
    );
  });
};

const returnBook = async (loanId) => {
  return sequelize.transaction(async (transaction) => {
    const loan = await Loan.findByPk(loanId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!loan) {
      throw new NotFoundError(`Loan ${loanId} not found`);
    }
    if (loan.returned_at !== null) {
      throw new ConflictError(`Loan ${loanId} has already been returned`);
    }

    const returnedAt = clock.now();
    const lateFee = calculateLateFee(loan.due_at, returnedAt);

    await loan.update(
      { returned_at: returnedAt, late_fee: lateFee },
      { transaction },
    );

    await Copy.update(
      { status: "available" },
      { where: { id: loan.copy_id }, transaction },
    );

    if (lateFee > 0) {
      await Member.increment("outstanding_fees", {
        by: lateFee,
        where: { id: loan.member_id },
        transaction,
      });
    }

    return loan;
  });
};

module.exports = {
  borrowBook,
  returnBook,
};
