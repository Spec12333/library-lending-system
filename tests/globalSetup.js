module.exports = async () => {
  const { ensureDatabaseExists } = require("../src/config/db");
  await ensureDatabaseExists();
};
