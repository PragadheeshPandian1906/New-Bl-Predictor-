
const express = require("express");
const multer = require("multer");

const {
  processQuestionPaperController,
} = require("../controllers/questionPaper.controller");

const router = express.Router();

// Store uploaded files in memory.
const storage = multer.memoryStorage();

const upload = multer({
  storage,

  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB
    files: 1,
  },

  fileFilter: (req, file, callback) => {
    const allowedMimeTypes = [
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/octet-stream",
];

const isDocx =
  file.originalname.toLowerCase().endsWith(".docx") &&
  allowedMimeTypes.includes(file.mimetype);
  
    if (!isDocx) {
      return callback(
        new Error("Only .docx files are supported.")
      );
    }

    callback(null, true);
  },
});

// Handle Multer errors and return JSON responses.
function handleUpload(req, res, next) {
  upload.single("file")(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const status =
        error.code === "LIMIT_FILE_SIZE" ? 413 : 400;

      return res.status(status).json({
        success: false,
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "File size must not exceed 15 MB."
            : error.message,
      });
    }

    if (error) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    next();
  });
}

// POST /api/v1/question-paper/process
router.post(
  "/process",
  handleUpload,
  processQuestionPaperController
);

module.exports = router;
