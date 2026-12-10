# Library Lending System

A REST API for a library that lends physical copies of books to members.
It manages books and their copies, members, borrowing, returns and late fees.

**Stack:** Node.js · Express 5 · Sequelize 6 · PostgreSQL · Jest + Supertest

## Contents

- [Quick start](#quick-start)
- [Project structure](#project-structure)
- [Data model](#data-model)
- [Business rules](#business-rules)
- [API](#api)
- [Design decisions](#design-decisions)
- [Tests](#tests)
- [Not implemented / possible improvements](#not-implemented--possible-improvements)
- [License](#license)

## Quick start

### Requirements

- Node.js 20+
- PostgreSQL 13+

Tested with Node.js 24 and PostgreSQL 16.

### 1. Create a database user (once)

The app creates its databases and tables by itself. It only needs a user that is
allowed to create databases:

```bash
sudo -u postgres psql -c "CREATE USER library WITH PASSWORD 'library' CREATEDB;"
```

### 2. Install and configure

```bash
npm install
cp .env.example .env
```

`.env`:

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `postgres://library:library@localhost:5432/library` | database for the running app |
| `TEST_DATABASE_URL` | `postgres://library:library@localhost:5432/library_test` | separate database for tests |
| `PORT` | `3000` | HTTP port |

### 3. Run

```bash
npm start      # http://localhost:3000
npm run dev    # restarts on file changes
npm test       # runs all tests against TEST_DATABASE_URL
```

On start the app creates the database if it is missing (`ensureDatabaseExists`)
and then creates the tables from the models (`sequelize.sync()`).

## Project structure

```
src/
├── app.js                  # Express app: JSON parser, routes, error handlers
├── server.js               # entry point: create DB if needed, sync tables, listen
├── config/
│   ├── config.js           # env variables and business-rule constants
│   └── db.js               # Sequelize instance, ensureDatabaseExists()
├── models/                 # Book, Copy, Member, Loan + associations (index.js)
├── routes/                 # URL → controller method, nothing else
├── controllers/            # read request, validate input, call service, send response
├── services/               # business logic, transactions, database access
├── rules/
│   └── borrowingRules.js   # pure functions: borrowing rules, late fee, due date
├── errors/
│   └── errors.js           # AppError classes + JSON error handler
└── utils/
    ├── validation.js       # input validators (400 on bad input)
    └── clock.js            # single source of "now", replaced in tests
tests/
├── rules.test.js           # unit tests for the rules (no database)
├── api.test.js             # HTTP tests with Supertest against a real database
└── globalSetup.js          # creates the test database before the tests
postman/
└── library-lending-system.postman_collection.json
```

A request goes through **route → controller → service → models**:

- the **controller** only deals with HTTP;
- the **service** does not know about `req` and `res`;
- the **business rules** are plain functions without a database, so they are easy to read and test.

## Data model

```
Book 1 ──< Copy 1 ──< Loan >── 1 Member
```

| Table | Columns | Notes |
|---|---|---|
| `books` | `id`, `title`, `author`, `isbn` | `isbn` is unique |
| `copies` | `id`, `book_id`, `status` | `status`: `available` / `borrowed` |
| `members` | `id`, `name`, `outstanding_fees` | fees are integers, start at 0 |
| `loans` | `id`, `copy_id`, `member_id`, `borrowed_at`, `due_at`, `returned_at`, `late_fee` | `returned_at IS NULL` means the loan is active |

A member asks for a **book**, but receives a specific **copy** of it. That is why a loan points to a copy, not to a book.

Constraints in the database:

- **Foreign keys** with `ON DELETE RESTRICT`: loan history cannot be deleted by accident.
- **Partial unique index** `UNIQUE (copy_id) WHERE returned_at IS NULL`: a copy can be in at most one active loan, even if the application code has a bug.

## Business rules

All limits are in `src/config/config.js` (`rules`).

| Rule | Value | Where |
|---|---|---|
| Loan period | 14 days | `addDays` in `borrowingRules.js` |
| Max active loans per member | 3 | `assertCanBorrow` |
| Members with fees **above** 1000 can't borrow (exactly 1000 is allowed) | 1000 | `assertCanBorrow` |
| A member can't hold two copies of the same book | — | `assertCanBorrow` |
| Late fee per day overdue; every started day counts | 100 | `calculateLateFee` |
| Late fee is added to the member's `outstanding_fees` on return | — | `loanService.returnBook` |
| Any available copy of the requested book is assigned | — | `loanService.borrowBook` |

## API

Base URL: `http://localhost:3000`. Request and response bodies are JSON.

Every response has the same shape:

```json
{ "success": true, "data": { ... } }
{ "success": false, "error": "No available copies of \"The Hobbit\"" }
```

### Endpoints

| Method | Path | Body | Success |
|---|---|---|---|
| `POST` | `/books` | `{ title, author, isbn, copies }` | `201` |
| `GET` | `/books?search=tolkien` | — | `200` |
| `POST` | `/members` | `{ name }` | `201` |
| `GET` | `/members/:id/loans` | — | `200` |
| `POST` | `/loans` | `{ member_id, book_id }` | `201` |
| `POST` | `/loans/:id/return` | — | `200` |

### Errors

| Status | When |
|---|---|
| `400` | invalid input: missing or empty field, non-integer id, `copies < 1`, broken JSON |
| `404` | member, book, loan or route not found |
| `409` | duplicate ISBN · no available copies · loan limit reached · fees too high · member already has this book · loan already returned |
| `500` | unexpected error (logged on the server) |

### Examples

**Add a book with 2 copies**

```http
POST /books
Content-Type: application/json

{ "title": "The Hobbit", "author": "J.R.R. Tolkien", "isbn": "978-0261102217", "copies": 2 }
```

```json
201
{
  "success": true,
  "data": {
    "id": 1,
    "title": "The Hobbit",
    "author": "J.R.R. Tolkien",
    "isbn": "978-0261102217",
    "total_copies": 2,
    "available_copies": 2
  }
}
```

**Search by title or author** (case-insensitive; without `search` all books are returned)

```http
GET /books?search=tolkien
```

```json
200
{
  "success": true,
  "data": [
    {
      "id": 1,
      "title": "The Hobbit",
      "author": "J.R.R. Tolkien",
      "isbn": "978-0261102217",
      "total_copies": 2,
      "available_copies": 1
    }
  ]
}
```

**Register a member**

```http
POST /members
Content-Type: application/json

{ "name": "Anna" }
```

```json
201
{ "success": true, "data": { "id": 1, "name": "Anna", "outstanding_fees": 0 } }
```

**Borrow a book**

```http
POST /loans
Content-Type: application/json

{ "member_id": 1, "book_id": 1 }
```

```json
201
{
  "success": true,
  "data": {
    "id": 1,
    "copy_id": 1,
    "member_id": 1,
    "borrowed_at": "2026-01-01T10:00:00.000Z",
    "due_at": "2026-01-15T10:00:00.000Z",
    "returned_at": null,
    "late_fee": null
  }
}
```

**Return a copy** (here 17 days after borrowing: 3 days late)

```http
POST /loans/1/return
```

```json
200
{
  "success": true,
  "data": {
    "id": 1,
    "copy_id": 1,
    "member_id": 1,
    "borrowed_at": "2026-01-01T10:00:00.000Z",
    "due_at": "2026-01-15T10:00:00.000Z",
    "returned_at": "2026-01-18T10:00:00.000Z",
    "late_fee": 300
  }
}
```

**A member's active and past loans**

```http
GET /members/1/loans
```

```json
200
{
  "success": true,
  "data": {
    "member": { "id": 1, "name": "Anna", "outstanding_fees": 300 },
    "active": [],
    "past": [
      {
        "id": 1,
        "copy_id": 1,
        "member_id": 1,
        "borrowed_at": "2026-01-01T10:00:00.000Z",
        "due_at": "2026-01-15T10:00:00.000Z",
        "returned_at": "2026-01-18T10:00:00.000Z",
        "late_fee": 300,
        "copy": {
          "id": 1,
          "book": { "id": 1, "title": "The Hobbit", "author": "J.R.R. Tolkien", "isbn": "978-0261102217" }
        }
      }
    ]
  }
}
```

### Order of checks when borrowing

1. Member exists, else `404`.
2. Book exists, else `404`.
3. Fees ≤ 1000, else `409`.
4. Fewer than 3 active loans, else `409`.
5. Member does not already hold this book, else `409`.
6. An available copy exists, else `409`.

## Design decisions

**Rules as pure functions.** `assertCanBorrow`, `calculateLateFee` and `addDays` take plain values and either return a result or throw a `ConflictError`. They do not touch the database or the clock. All rules can be read in one short file and are unit-tested in milliseconds.

**One error path.** Services throw `NotFoundError` (404), `ConflictError` (409) or `ValidationError` (400). A single Express error handler turns them into JSON. Express 5 forwards errors from `async` handlers by itself, so there is no `try/catch` in the controllers.

**Transactions.** Borrowing changes a copy and creates a loan. Returning changes a loan, a copy and a member. Each operation runs in one transaction: it either fully happens or not at all.

**Safe under concurrent requests.** The tests send parallel requests to check this.

- *Borrowing:* the member row is locked with `SELECT … FOR UPDATE`. Parallel requests of the same member wait in line, so the 3-loan limit and the "same book" rule cannot be bypassed.
- *Picking a copy:* `FOR UPDATE SKIP LOCKED`. Two members never get the same copy and do not wait for each other.
- *Returning:* the loan row is locked, so a double return cannot charge the fee twice.
- *Adding the fee:* `outstanding_fees = outstanding_fees + fee` runs in SQL (`increment`), not as read-modify-write in JavaScript.

**Controllable time.** The app reads the current time only through `utils/clock.js`. Tests replace `clock.now()` to simulate "return after 17 days" without waiting or touching the database.

**Late fee rounding.** Every started day counts: 1 hour late costs 100. The task does not say how to count partial days, so the stricter and simpler rule was chosen.

**Money as integers.** Fees are stored as `INTEGER`, which avoids floating-point errors.

**Input validation.** Each endpoint has one validator, e.g. `validateCreateBook`. All rules for that request body are in one place. A validator returns clean values or throws `400`. Fields the client must not set, such as `outstanding_fees` on registration, are ignored.

## Tests

```bash
npm test
```

40 tests:

- **`tests/rules.test.js`**: unit tests for the rules, including edge cases (fees 1000 vs 1001, 2 vs 3 active loans, returned exactly on time, 1 hour late).
- **`tests/api.test.js`**: HTTP tests against a real PostgreSQL database (`library_test`, cleaned before each test).
  - the three example flows from the task:
    - 2 copies, the third member gets `409`;
    - return after 17 days gives a fee of 300;
    - the 4th book gives `409`;
  - every error case;
  - search;
  - loan history;
  - 6 parallel borrow requests for 2 copies give exactly 2 loans.

### Postman collection

`postman/library-lending-system.postman_collection.json` holds 37 requests with checks. They cover:

- every endpoint;
- the "2 copies, third member gets 409" flow;
- the 3-loan limit;
- returns;
- the error cases.

To use it:

1. Start the server: `npm start`.
2. Import the file into Postman.
3. Click **Run collection**.

The requests save the ids they create into variables, and ISBNs get a unique suffix. So you can run the collection any number of times, on any database.

The time-based rules are covered by `npm test`, not by the collection, because Postman cannot move the clock. These rules are: late fee after 17 days, and fees above 1000.

## Not implemented / possible improvements

- **Stretch goals:**
  - reservations (a queue for books without available copies);
  - loan renewal;
  - paying off fees.
- **Authentication and authorization.** Not part of the task. The API is meant to be used by library staff, who pass `member_id` explicitly. In production it would need JWT auth with roles (librarian / admin).
- **Migrations.** Tables are created with `sequelize.sync()`, which is fine for a demo. A real deployment should use migrations (`sequelize-cli` / Umzug).
- **Pagination** for `GET /books` and `GET /members/:id/loans`.
- **Search wildcards.** `%` and `_` typed by the user act as wildcards. They could be escaped.
- **Docker Compose** for a one-command start including PostgreSQL.

## License

[MIT](LICENSE)
