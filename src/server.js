const app = require("./app");
const config = require("./config/config");
const { ensureDatabaseExists } = require("./config/db");
const { sequelize } = require("./models");

async function start() {
  await ensureDatabaseExists();
  await sequelize.sync();

  app.listen(config.port, (err) => {
    if (err) {
      console.error(`Cannot listen on port ${config.port}:`, err.message);
      process.exit(1);
    }
    console.log(`Server listening on http://localhost:${config.port}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});
