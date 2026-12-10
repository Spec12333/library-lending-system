const bookService = require("../services/bookService");
const { validateCreateBook } = require("../utils/validation");

const createBook = async (req, res) => {
  const data = validateCreateBook(req.body);
  const result = await bookService.createBook(data);
  res.status(201).json({ success: true, data: result });
};

const searchBooks = async (req, res) => {
  const search =
    typeof req.query.search === "string" ? req.query.search.trim() : "";
  const result = await bookService.searchBooks(search);
  res.json({ success: true, data: result });
};

module.exports = {
  createBook,
  searchBooks,
};
