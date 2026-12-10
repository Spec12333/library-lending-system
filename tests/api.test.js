const request = require("supertest");
const app = require("../src/app");
const clock = require("../src/utils/clock");
const { sequelize } = require("../src/models");

const DAY_MS = 24 * 60 * 60 * 1000;
const START = new Date("2026-01-01T10:00:00Z");

function setDay(day) {
  jest
    .spyOn(clock, "now")
    .mockReturnValue(new Date(START.getTime() + day * DAY_MS));
}

let isbnCounter = 0;

async function createBook(fields = {}) {
  isbnCounter += 1;
  const res = await request(app)
    .post("/books")
    .send({
      title: `Book ${isbnCounter}`,
      author: "Some Author",
      isbn: `ISBN-${isbnCounter}`,
      copies: 1,
      ...fields,
    });
  expect(res.status).toBe(201);
  return res.body.data;
}

async function createMember(name = "Member") {
  const res = await request(app).post("/members").send({ name });
  expect(res.status).toBe(201);
  return res.body.data;
}

function borrow(memberId, bookId) {
  return request(app)
    .post("/loans")
    .send({ member_id: memberId, book_id: bookId });
}

function returnLoan(loanId) {
  return request(app).post(`/loans/${loanId}/return`);
}

function getMemberLoans(memberId) {
  return request(app).get(`/members/${memberId}/loans`);
}

async function giveMemberDebt(member, returnDay) {
  const book = await createBook();
  setDay(0);
  const loan = (await borrow(member.id, book.id)).body.data;
  setDay(returnDay);
  await returnLoan(loan.id);
  setDay(returnDay);
}

beforeAll(async () => {
  await sequelize.sync({ force: true });
});

beforeEach(async () => {
  await sequelize.truncate({ cascade: true, restartIdentity: true });
  setDay(0);
});

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(async () => {
  await sequelize.close();
});

describe("Example flow from the assignment", () => {
  test("book with 2 copies: two members borrow it, the third gets 409", async () => {
    const book = await createBook({ copies: 2 });
    const [anna, bob, carl] = [
      await createMember("Anna"),
      await createMember("Bob"),
      await createMember("Carl"),
    ];

    expect((await borrow(anna.id, book.id)).status).toBe(201);
    expect((await borrow(bob.id, book.id)).status).toBe(201);

    const res = await borrow(carl.id, book.id);
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      success: false,
      error: expect.stringMatching(/No available copies/),
    });
  });

  test("return after 17 days: late fee 300, added to the member's fees", async () => {
    const book = await createBook();
    const anna = await createMember("Anna");

    setDay(0);
    const loan = (await borrow(anna.id, book.id)).body.data;

    setDay(17);
    const res = await returnLoan(loan.id);

    expect(res.status).toBe(200);
    expect(res.body.data.late_fee).toBe(300);

    const loans = await getMemberLoans(anna.id);
    expect(loans.body.data.member.outstanding_fees).toBe(300);
  });

  test("member borrows 3 books, the 4th gets 409", async () => {
    const anna = await createMember("Anna");
    const books = [
      await createBook(),
      await createBook(),
      await createBook(),
      await createBook(),
    ];

    for (const book of books.slice(0, 3)) {
      expect((await borrow(anna.id, book.id)).status).toBe(201);
    }

    const res = await borrow(anna.id, books[3].id);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/Loan limit/);
  });
});

describe("POST /books", () => {
  test("creates a book with N copies", async () => {
    const res = await request(app)
      .post("/books")
      .send({
        title: "The Hobbit",
        author: "J.R.R. Tolkien",
        isbn: "978-0261102217",
        copies: 3,
      });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      success: true,
      data: expect.objectContaining({
        id: expect.any(Number),
        title: "The Hobbit",
        total_copies: 3,
        available_copies: 3,
      }),
    });
  });

  test("409 on duplicate ISBN", async () => {
    await createBook({ isbn: "SAME" });

    const res = await request(app)
      .post("/books")
      .send({ title: "Other", author: "Other", isbn: "SAME", copies: 1 });

    expect(res.status).toBe(409);
  });

  test.each([
    ["no copies", { title: "A", author: "B", isbn: "1" }],
    ["copies = 0", { title: "A", author: "B", isbn: "1", copies: 0 }],
    ["copies is text", { title: "A", author: "B", isbn: "1", copies: "abc" }],
    ["blank title", { title: "  ", author: "B", isbn: "1", copies: 1 }],
    ["no author", { title: "A", isbn: "1", copies: 1 }],
    ["empty body", {}],
  ])("400 on invalid input: %s", async (_name, body) => {
    const res = await request(app).post("/books").send(body);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

describe("GET /books", () => {
  test("searches title and author, case-insensitive, with available copy count", async () => {
    const hobbit = await createBook({
      title: "The Hobbit",
      author: "J.R.R. Tolkien",
      copies: 2,
    });
    await createBook({ title: "The Silmarillion", author: "J.R.R. Tolkien" });
    await createBook({ title: "Dune", author: "Frank Herbert" });

    const member = await createMember();
    await borrow(member.id, hobbit.id);

    const byAuthor = await request(app).get("/books?search=TOLKIEN");
    expect(byAuthor.status).toBe(200);
    expect(byAuthor.body.data.map((b) => b.title)).toEqual([
      "The Hobbit",
      "The Silmarillion",
    ]);

    const found = byAuthor.body.data.find((b) => b.id === hobbit.id);
    expect(found).toMatchObject({ total_copies: 2, available_copies: 1 });

    const byTitle = await request(app).get("/books?search=dune");
    expect(byTitle.body.data.map((b) => b.title)).toEqual(["Dune"]);
  });

  test("without search returns all books", async () => {
    await createBook();
    await createBook();

    const res = await request(app).get("/books");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
  });
});

describe("POST /members", () => {
  test("registers a member with zero fees, ignoring fees sent by the client", async () => {
    const res = await request(app)
      .post("/members")
      .send({ name: "Anna", outstanding_fees: 5000 });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: "Anna", outstanding_fees: 0 });
  });

  test("400 without a name", async () => {
    const res = await request(app).post("/members").send({});
    expect(res.status).toBe(400);
  });
});

describe("GET /members/:id/loans", () => {
  test("splits loans into active and past", async () => {
    const anna = await createMember("Anna");
    const hobbit = await createBook({ title: "The Hobbit" });
    const dune = await createBook({ title: "Dune" });

    const first = (await borrow(anna.id, hobbit.id)).body.data;
    await borrow(anna.id, dune.id);
    await returnLoan(first.id);

    const res = await getMemberLoans(anna.id);

    expect(res.status).toBe(200);
    expect(res.body.data.active.map((l) => l.copy.book.title)).toEqual([
      "Dune",
    ]);
    expect(res.body.data.past.map((l) => l.copy.book.title)).toEqual([
      "The Hobbit",
    ]);
  });

  test("404 for unknown member", async () => {
    const res = await getMemberLoans(999);
    expect(res.status).toBe(404);
  });
});

describe("POST /loans", () => {
  test("creates a loan due in 14 days", async () => {
    const book = await createBook();
    const anna = await createMember();

    const res = await borrow(anna.id, book.id);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      member_id: anna.id,
      borrowed_at: "2026-01-01T10:00:00.000Z",
      due_at: "2026-01-15T10:00:00.000Z",
      returned_at: null,
    });
  });

  test("409 when the member already has a copy of the same book", async () => {
    const book = await createBook({ copies: 2 });
    const anna = await createMember();
    await borrow(anna.id, book.id);

    const res = await borrow(anna.id, book.id);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already has a copy/);
  });

  test("409 when fees are above 1000", async () => {
    const anna = await createMember();
    await giveMemberDebt(anna, 14 + 11);

    const res = await borrow(anna.id, (await createBook()).id);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/Outstanding fees 1100/);
  });

  test("fees of exactly 1000 still allow borrowing", async () => {
    const anna = await createMember();
    await giveMemberDebt(anna, 14 + 10);

    const res = await borrow(anna.id, (await createBook()).id);
    expect(res.status).toBe(201);
  });

  test("404 for unknown member or book", async () => {
    const book = await createBook();
    const anna = await createMember();

    expect((await borrow(999, book.id)).status).toBe(404);
    expect((await borrow(anna.id, 999)).status).toBe(404);
  });

  test("400 on invalid input", async () => {
    expect((await request(app).post("/loans").send({})).status).toBe(400);
    expect((await borrow("abc", 1)).status).toBe(400);
  });

  test("parallel requests never hand out more copies than exist", async () => {
    const book = await createBook({ copies: 2 });
    const members = [];
    for (let i = 0; i < 6; i += 1) {
      members.push(await createMember(`M${i}`));
    }

    const results = await Promise.all(
      members.map((m) => borrow(m.id, book.id)),
    );
    const statuses = results.map((r) => r.status).sort();

    expect(statuses).toEqual([201, 201, 409, 409, 409, 409]);
  });
});

describe("POST /loans/:id/return", () => {
  test("on time: no fee, and the copy can be borrowed again", async () => {
    const book = await createBook();
    const [anna, bob] = [await createMember("Anna"), await createMember("Bob")];

    const loan = (await borrow(anna.id, book.id)).body.data;
    expect((await borrow(bob.id, book.id)).status).toBe(409);

    setDay(14);
    const res = await returnLoan(loan.id);

    expect(res.status).toBe(200);
    expect(res.body.data.late_fee).toBe(0);
    expect((await borrow(bob.id, book.id)).status).toBe(201);
  });

  test("409 when the loan is already returned", async () => {
    const book = await createBook();
    const anna = await createMember();
    const loan = (await borrow(anna.id, book.id)).body.data;
    await returnLoan(loan.id);

    const res = await returnLoan(loan.id);
    expect(res.status).toBe(409);
  });

  test("404 for unknown loan, 400 for invalid id", async () => {
    expect((await returnLoan(999)).status).toBe(404);
    expect((await returnLoan("abc")).status).toBe(400);
  });
});

test("404 for unknown route", async () => {
  const res = await request(app).get("/nope");
  expect(res.status).toBe(404);
  expect(res.body.success).toBe(false);
});
