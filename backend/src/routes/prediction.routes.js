
const express = require("express");

const router = express.Router();

const {
    predict
} = require("../controllers/prediction.controller");

router.post("/predict", predict);

module.exports = router;
