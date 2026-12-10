const { Sequelize } = require("sequelize");
const config = require("./config");

const sequelize = new Sequelize(config.databaseUrl, {
  dialect: "postgres",
  logging: false,
});

async function ensureDatabaseExists(databaseUrl = config.databaseUrl) {
  const url = new URL(databaseUrl);
  const dbName = decodeURIComponent(url.pathname.slice(1));
  url.pathname = "/postgres";

  const admin = new Sequelize(url.toString(), {
    dialect: "postgres",
    logging: false,
  });

  try {
    const [rows] = await admin.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      { bind: [dbName] },
    );

    if (rows.length === 0) {
      const quotedName = admin.getQueryInterface().quoteIdentifier(dbName);
      await admin.query(`CREATE DATABASE ${quotedName}`);
      console.log(`Database "${dbName}" created`);
    }
  } catch (err) {
    if (err.original?.code === "42501") {
      err.message =
        `User "${url.username}" may not create databases. ` +
        `Run once: ALTER USER ${url.username} CREATEDB;`;
    }
    throw err;
  } finally {
    await admin.close();
  }
}

module.exports = { sequelize, ensureDatabaseExists };
