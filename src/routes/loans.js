const { Router } = require("express");
const loanController = require("../controllers/loanController");

const router = Router();

router.post("/", loanController.borrowBook);
router.post("/:id/return", loanController.returnBook);

module.exports = router;
