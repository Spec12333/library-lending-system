const { Router } = require("express");
const bookController = require("../controllers/bookController");

const router = Router();

router.post("/", bookController.createBook);
router.get("/", bookController.searchBooks);

module.exports = router;
