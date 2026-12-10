const memberService = require("../services/memberService");
const {
  requirePositiveInt,
  validateRegisterMember,
} = require("../utils/validation");

const registerMember = async (req, res) => {
  const data = validateRegisterMember(req.body);
  const result = await memberService.registerMember(data);
  res.status(201).json({ success: true, data: result });
};

const getMemberLoans = async (req, res) => {
  const memberId = requirePositiveInt(req.params.id, "id");
  const result = await memberService.getMemberLoans(memberId);
  res.json({ success: true, data: result });
};

module.exports = {
  registerMember,
  getMemberLoans,
};
