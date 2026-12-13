
const fs = require("fs");
const path = require("path");

const {
  updateBloomLevels,
} = require("../src/utils/docxEditor");

async function main() {
  const inputPath = process.argv[2];

  if (!inputPath) {
    console.error(
      "Usage: node scripts/test-docx-editor.js <input.docx>"
    );
    process.exit(1);
  }

  const absoluteInputPath = path.resolve(inputPath);

  if (!fs.existsSync(absoluteInputPath)) {
    throw new Error("Input DOCX file not found.");
  }

  const fileBuffer = fs.readFileSync(absoluteInputPath);

  // TEST ONLY:
  // Write L2 into the BL cell of Part A, Question 1.
  const updates = [
  // Part A
  {
    section: "partA",
    rowIndex: 1,
    value: "L2",
  },
  {
    section: "partA",
    rowIndex: 2,
    value: "L1",
  },

  // Part B
  {
    section: "partB",
    rowIndex: 1,
    value: "L3",
  },
  {
    section: "partB",
    rowIndex: 2,
    value: "L4",
  },

  // Part C
  {
    section: "partC",
    rowIndex: 1,
    value: "L5",
  },
];
  const result = await updateBloomLevels(
    fileBuffer,
    updates
  );

  const outputPath = path.join(
    path.dirname(absoluteInputPath),
    "test_output.docx"
  );

  fs.writeFileSync(outputPath, result.buffer);

  console.log("\n========== DOCX EDITOR TEST ==========\n");

  console.log("Updates applied:");

  console.table(result.applied);

  console.log("\nOutput saved at:");
  console.log(outputPath);
}

main().catch(error => {
  console.error("\nDOCX EDITOR TEST FAILED:");
  console.error(error);
  process.exit(1);
});
