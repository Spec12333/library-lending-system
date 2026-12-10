const { sequelize } = require("../config/db");
const Book = require("./Book");
const Copy = require("./Copy");
const Member = require("./Member");
const Loan = require("./Loan");

Book.hasMany(Copy, {
  foreignKey: "book_id",
  as: "copies",
  onDelete: "RESTRICT",
});
Copy.belongsTo(Book, {
  foreignKey: "book_id",
  as: "book",
  onDelete: "RESTRICT",
});

Copy.hasMany(Loan, {
  foreignKey: "copy_id",
  as: "loans",
  onDelete: "RESTRICT",
});
Loan.belongsTo(Copy, {
  foreignKey: "copy_id",
  as: "copy",
  onDelete: "RESTRICT",
});

Member.hasMany(Loan, {
  foreignKey: "member_id",
  as: "loans",
  onDelete: "RESTRICT",
});
Loan.belongsTo(Member, {
  foreignKey: "member_id",
  as: "member",
  onDelete: "RESTRICT",
});

module.exports = { sequelize, Book, Copy, Member, Loan };
