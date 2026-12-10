const { sequelize, Book, Copy } = require("../models");
const { ConflictError } = require("../errors/errors");
const { Op } = require("sequelize");

const createBook = ({ title, author, isbn, copies }) => {
  return sequelize.transaction(async (transaction) => {
    const existing = await Book.findOne({ where: { isbn }, transaction });
    if (existing) {
      throw new ConflictError(`Book with ISBN ${isbn} already exists`);
    }

    const book = await Book.create({ title, author, isbn }, { transaction });

    const copyRows = Array.from({ length: copies }, () => ({
      book_id: book.id,
    }));
    await Copy.bulkCreate(copyRows, { transaction });

    return {
      ...book.toJSON(),
      total_copies: copies,
      available_copies: copies,
    };
  });
};

const searchBooks = async (search) => {
  const where = search
    ? {
        [Op.or]: [
          { title: { [Op.iLike]: `%${search}%` } },
          { author: { [Op.iLike]: `%${search}%` } },
        ],
      }
    : {};

  const books = await Book.findAll({
    where,
    include: [{ model: Copy, as: "copies", attributes: ["status"] }],
    order: [["title", "ASC"]],
  });

  return books.map((book) => {
    const { copies, ...data } = book.toJSON();

    return {
      ...data,
      total_copies: copies.length,
      available_copies: copies.filter((copy) => copy.status === "available")
        .length,
    };
  });
};

module.exports = { createBook, searchBooks };
