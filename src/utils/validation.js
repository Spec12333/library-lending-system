const { ValidationError } = require("../errors/errors");

function requireString(value, field) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ValidationError(
      `${field} is required and must be a non-empty string`,
    );
  }
  return value.trim();
}

function requirePositiveInt(value, field) {
  const number =
    typeof value === "string" && value.trim() !== "" ? Number(value) : value;

  if (!Number.isInteger(number) || number < 1) {
    throw new ValidationError(`${field} must be a positive integer`);
  }
  return number;
}

function validateCreateBook(body = {}) {
  return {
    title: requireString(body.title, "title"),
    author: requireString(body.author, "author"),
    isbn: requireString(body.isbn, "isbn"),
    copies: requirePositiveInt(body.copies, "copies"),
  };
}

function validateRegisterMember(body = {}) {
  return {
    name: requireString(body.name, "name"),
  };
}

function validateBorrow(body = {}) {
  return {
    member_id: requirePositiveInt(body.member_id, "member_id"),
    book_id: requirePositiveInt(body.book_id, "book_id"),
  };
}

module.exports = {
  requireString,
  requirePositiveInt,
  validateCreateBook,
  validateRegisterMember,
  validateBorrow,
};
