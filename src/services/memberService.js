const { Member, Loan, Copy, Book } = require("../models");
const { NotFoundError } = require("../errors/errors");

const registerMember = async ({ name }) => {
  return Member.create({ name });
};

const getMemberLoans = async (memberId) => {
  const member = await Member.findByPk(memberId);
  if (!member) {
    throw new NotFoundError(`Member ${memberId} not found`);
  }

  const loans = await Loan.findAll({
    where: { member_id: memberId },
    include: [
      {
        model: Copy,
        as: "copy",
        attributes: ["id"],
        include: [
          {
            model: Book,
            as: "book",
            attributes: ["id", "title", "author", "isbn"],
          },
        ],
      },
    ],
    order: [["borrowed_at", "DESC"]],
  });

  return {
    member,
    active: loans.filter((loan) => loan.returned_at === null),
    past: loans.filter((loan) => loan.returned_at !== null),
  };
};

module.exports = {
  registerMember,
  getMemberLoans,
};
