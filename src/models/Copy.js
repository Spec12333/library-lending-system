const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

const Copy = sequelize.define(
  "Copy",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    book_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("available", "borrowed"),
      allowNull: false,
      defaultValue: "available",
    },
  },
  {
    tableName: "copies",
    timestamps: false,
    indexes: [{ fields: ["book_id", "status"] }],
  },
);

module.exports = Copy;
