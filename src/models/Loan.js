const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

const Loan = sequelize.define(
  "Loan",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    copy_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    member_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    borrowed_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    due_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    returned_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    late_fee: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 0,
      },
    },
  },
  {
    tableName: "loans",
    timestamps: false,
    indexes: [
      { fields: ["member_id"] },
      { unique: true, fields: ["copy_id"], where: { returned_at: null } },
    ],
  },
);

module.exports = Loan;
