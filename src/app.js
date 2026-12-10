const express = require("express");
const booksRouter = require("./routes/books");
const loansRouter = require("./routes/loans");
const membersRouter = require("./routes/members");
const { notFoundHandler, errorHandler } = require("./errors/errors");

const app = express();

app.use(express.json());

app.use("/books", booksRouter);
app.use("/loans", loansRouter);
app.use("/members", membersRouter);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
