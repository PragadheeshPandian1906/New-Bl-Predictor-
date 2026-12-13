
const {
  processQuestionPaper,
} = require("../services/questionPaper.service");

async function processQuestionPaperController(req, res) {
  try {
    // Validate uploaded file.
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a DOCX question paper.",
      });
    }

    console.log(
      `[QUESTION PAPER] Processing ${req.file.originalname}`
    );

    // Process the uploaded DOCX.
    const result = await processQuestionPaper(
      req.file.buffer
    );

    const originalName = req.file.originalname
      .replace(/\.docx$/i, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_");

    const outputName = `${originalName}_processed.docx`;

    // Return processing summary in a response header.
    const summaryHeader = Buffer.from(
      JSON.stringify(result.summary)
    ).toString("base64url");

    res.setHeader(
      "X-Processing-Summary",
      summaryHeader
    );

    res.setHeader(
      "Access-Control-Expose-Headers",
      "Content-Disposition, X-Processing-Summary"
    );

    // Return the processed DOCX as a downloadable file.
    res.status(200);

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${outputName}"`
    );

    return res.send(result.buffer);

  } catch (error) {
    console.error(
      "[QUESTION PAPER] Processing failed:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Question paper processing failed.",
      error: error.message,
    });
  }
}

module.exports = {
  processQuestionPaperController,
};
