const loanService = require("../services/loanService");
const { requirePositiveInt, validateBorrow } = require("../utils/validation");

const borrowBook = async (req, res) => {
  const data = validateBorrow(req.body);
  const result = await loanService.borrowBook(data);
  res.status(201).json({ success: true, data: result });
};

const returnBook = async (req, res) => {
  const loanId = requirePositiveInt(req.params.id, "id");
  const result = await loanService.returnBook(loanId);
  res.json({ success: true, data: result });
};

module.exports = {
  borrowBook,
  returnBook,
};
