const express = require("express");
const { getContracts, getTransaction } = require("../controllers/blockchainController");

const router = express.Router();

// GET /api/blockchain/contracts - Returns contract addresses and ABIs
router.get("/contracts", (req, res) => {
  res.json(getContracts());
});

// GET /api/blockchain/tx/:hash - Returns transaction and receipt details
router.get("/tx/:hash", async (req, res, next) => {
  try {
    const transaction = await getTransaction(req.params.hash);
    res.json(transaction);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
