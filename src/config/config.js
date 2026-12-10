require("dotenv").config({ quiet: true });

const isTest = process.env.NODE_ENV === "test";

module.exports = {
  port: Number(process.env.PORT) || 3000,

  databaseUrl: isTest
    ? process.env.TEST_DATABASE_URL
    : process.env.DATABASE_URL,

  rules: {
    LOAN_PERIOD_DAYS: 14,
    MAX_ACTIVE_LOANS: 3,
    MAX_OUTSTANDING_FEES: 1000,
    LATE_FEE_PER_DAY: 100,
  },
};
