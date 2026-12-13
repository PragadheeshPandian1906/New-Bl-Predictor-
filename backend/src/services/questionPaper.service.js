
const { inspectQuestionPaper } = require("../utils/docxParser");
const { updateBloomLevels } = require("../utils/docxEditor");
const { predictBloom } = require("./prediction.service");

// --------------------------------------------------
// SECTION MAPPING
// --------------------------------------------------

const SECTION_MAP = {
  PART_A: "partA",
  PART_B: "partB",
  PART_C: "partC",
};

// --------------------------------------------------
// PREDICTION VALIDATION
// --------------------------------------------------

function getBloomLevel(prediction) {
  const predictedClass = prediction?.predicted_class;

  if (
    !Number.isInteger(predictedClass) ||
    predictedClass < 0 ||
    predictedClass > 5
  ) {
    throw new Error(
      "Predictor returned an invalid predicted_class."
    );
  }

  return `L${predictedClass + 1}`;
}

// --------------------------------------------------
// MAIN QUESTION PAPER PROCESSING SERVICE
// --------------------------------------------------

async function processQuestionPaper(fileBuffer) {
  if (!Buffer.isBuffer(fileBuffer)) {
    throw new Error("Expected a DOCX file buffer.");
  }

  // 1. Parse the uploaded DOCX.
  const parsed = await inspectQuestionPaper(fileBuffer);

  const allQuestions = [
    ...parsed.sections.PART_A,
    ...parsed.sections.PART_B,
    ...parsed.sections.PART_C,
  ];

  const summary = {
    totalRows: parsed.summary.total,
    questionsFound: parsed.summary.questionsFound,
    emptyRows: parsed.summary.emptyRows,
    predictionsSucceeded: 0,
    predictionsFailed: 0,
    updatesApplied: 0,
    results: [],
  };

  const updates = [];

  // 2. Process populated questions only.
  for (const question of allQuestions) {
    const section = SECTION_MAP[question.section];

    if (!section) {
      continue;
    }

    // Skip empty or whitespace-only questions.
    if (
      question.status !== "QUESTION_FOUND" ||
      !question.questionText?.trim()
    ) {
      summary.results.push({
        section,
        questionLabel: question.questionLabel,
        rowIndex: question.rowIndex,
        status: "SKIPPED_EMPTY",
        existingBL: question.existingBL,
      });

      continue;
    }

    // 3. Call the Python predictor.
    try {
      const prediction = await predictBloom(
        question.questionText,
        ""
      );

      const bloomLevel = getBloomLevel(prediction);

      // 4. Prepare an update for the DOCX editor.
      updates.push({
        section,
        rowIndex: question.rowIndex,
        value: bloomLevel,
      });

      summary.predictionsSucceeded++;

      summary.results.push({
        section,
        questionLabel: question.questionLabel,
        rowIndex: question.rowIndex,
        questionText: question.questionText,
        status: "PREDICTED",
        bloomLevel,
        confidence: prediction.confidence,
        predictedClass: prediction.predicted_class,
        probabilities: prediction.probabilities,
        existingBL: question.existingBL,
      });

    } catch (error) {
      // Failed predictions must not modify the BL cell.
      summary.predictionsFailed++;

      summary.results.push({
        section,
        questionLabel: question.questionLabel,
        rowIndex: question.rowIndex,
        questionText: question.questionText,
        status: "PREDICTION_FAILED",
        error: error.message,
        existingBL: question.existingBL,
      });

      console.error(
        `[QUESTION PAPER] Prediction failed for ${section}, row ${question.rowIndex}:`,
        error.message
      );
    }
  }

  // 5. Edit the DOCX only if at least one prediction succeeded.
  let outputBuffer = fileBuffer;

  if (updates.length > 0) {
    const edited = await updateBloomLevels(
      fileBuffer,
      updates
    );

    outputBuffer = edited.buffer;
    summary.updatesApplied = edited.applied.length;
  }

  return {
    buffer: outputBuffer,
    summary,
  };
}

module.exports = {
  processQuestionPaper,
};
