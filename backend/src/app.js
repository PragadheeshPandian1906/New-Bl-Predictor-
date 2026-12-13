
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const predictionRoutes = require("./routes/prediction.routes");
const questionPaperRoutes = require("./routes/questionPaper.routes");

const app = express();

app.use(
  cors({
    origin: "http://localhost:5173",
    exposedHeaders: [
      "Content-Disposition",
      "X-Processing-Summary",
    ],
  })
);

app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "Bloom Predictor Backend Running",
  });
});

// Existing single-question prediction API.
app.use("/api/v1", predictionRoutes);

// New question-paper processing API.
app.use("/api/v1/question-paper", questionPaperRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
