const { Router } = require("express");
const memberController = require("../controllers/memberController");

const router = Router();

router.post("/", memberController.registerMember);
router.get("/:id/loans", memberController.getMemberLoans);

module.exports = router;
