
const fs = require("fs");
const path = require("path");

const {
  inspectQuestionPaper,
} = require("../src/utils/docxParser");

async function main() {

  const filePath = process.argv[2];

  if (!filePath) {
    console.error(
      "Usage: node scripts/test-docx-parser.js <file.docx>"
    );
    process.exit(1);
  }

  const absolutePath = path.resolve(filePath);

  if (!fs.existsSync(absolutePath)) {
    throw new Error("File not found: " + absolutePath);
  }

  const buffer = fs.readFileSync(absolutePath);

  const result = await inspectQuestionPaper(buffer);

  console.log("\n========== PARSER SUMMARY ==========\n");

  console.log(result.summary);

  for (const [section, questions] of Object.entries(
    result.sections
  )) {

    console.log(`\n========== ${section} ==========\n`);

    for (const question of questions) {

      console.log({
        questionLabel: question.questionLabel,
        questionText: question.questionText,
        marks: question.marks,
        rowIndex: question.rowIndex,
        status: question.status,
      });

    }
  }

  console.log("\n========== PARSING COMPLETED ==========\n");
}

main().catch((error) => {
  console.error("Parser Error:", error);
  process.exit(1);
});
