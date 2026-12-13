
// const JSZip = require("jszip");
// const { DOMParser } = require("@xmldom/xmldom");

// const WORD_NS =
//   "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

// // const parser = new DOMParser({
// //   errorHandler: {
// //     warning: () => {},
// //     error: (message) => {
// //       throw new Error(`DOCX XML parsing error: ${message}`);
// //     },
// //     fatalError: (message) => {
// //       throw new Error(`Invalid DOCX XML: ${message}`);
// //     },
// //   },
// // });

// const parser = new DOMParser({
//   onError: (level, message) => {

//     if (level === "error" || level === "fatalError") {
//       throw new Error(
//         `DOCX XML parsing error: ${message}`
//       );
//     }

//   },
// });

// // --------------------------------------------------
// // XML HELPERS
// // --------------------------------------------------

// function getDirectChildren(element, localName) {
//   const children = [];

//   for (let i = 0; i < element.childNodes.length; i++) {
//     const child = element.childNodes[i];

//     if (
//       child.nodeType === 1 &&
//       child.namespaceURI === WORD_NS &&
//       child.localName === localName
//     ) {
//       children.push(child);
//     }
//   }

//   return children;
// }

// function getText(element) {
//   if (!element) return "";

//   const nodes = element.getElementsByTagNameNS(
//     WORD_NS,
//     "t"
//   );

//   let text = "";

//   for (let i = 0; i < nodes.length; i++) {
//     text += nodes[i].textContent || "";
//   }

//   return text.replace(/\s+/g, " ").trim();
// }

// function getCellText(cell) {
//   return getText(cell);
// }

// // --------------------------------------------------
// // SECTION DETECTION
// // --------------------------------------------------

// function detectSectionHeading(text) {
//   const normalized = text
//     .replace(/\s+/g, " ")
//     .trim()
//     .toUpperCase();

//   const match = normalized.match(
//     /^PART\s*[-–]?\s*([ABC])\b/
//   );

//   return match ? match[1] : null;
// }

// function isQuestionTable(table) {
//   const rows = getDirectChildren(table, "tr");

//   if (!rows.length) return false;

//   const cells = getDirectChildren(rows[0], "tc");

//   const headers = cells.map((cell) =>
//     getCellText(cell).toUpperCase()
//   );

//   return (
//     headers.length >= 5 &&
//     headers[0].includes("Q") &&
//     headers[1].includes("QUESTION") &&
//     headers[2].includes("MARK") &&
//     headers[3].includes("CO") &&
//     headers[4].includes("BL")
//   );
// }

// // --------------------------------------------------
// // QUESTION IDENTIFICATION
// // --------------------------------------------------

// function parseQuestionNumber(label) {
//   const match = label.match(/^\s*(\d+)/);

//   return match ? Number(match[1]) : null;
// }

// function parsePartBIdentifier(label, previous) {
//   const normalized = label
//     .replace(/\s+/g, " ")
//     .trim();

//   // Example: 11 (a) (i)
//   const fullMatch = normalized.match(
//     /^(\d+)\s*\(\s*([ab])\s*\)\s*\(\s*(i|ii)\s*\)$/i
//   );

//   if (fullMatch) {
//     return {
//       questionNumber: Number(fullMatch[1]),
//       branch: fullMatch[2].toLowerCase(),
//       subdivision: fullMatch[3].toLowerCase(),
//     };
//   }

//   // Example: (ii)
//   const continuationMatch = normalized.match(
//     /^\(\s*(i|ii)\s*\)$/i
//   );

//   if (continuationMatch && previous) {
//     return {
//       questionNumber: previous.questionNumber,
//       branch: previous.branch,
//       subdivision: continuationMatch[1].toLowerCase(),
//     };
//   }

//   return null;
// }

// // --------------------------------------------------
// // TABLE EXTRACTION
// // --------------------------------------------------

// function extractSectionRows(table, section) {
//   const rows = getDirectChildren(table, "tr");

//   const extracted = [];

//   let previousPartBIdentifier = null;

//   for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {

//     const cells = getDirectChildren(
//       rows[rowIndex],
//       "tc"
//     );

//     if (cells.length < 5) {
//       continue;
//     }

//     const questionLabel = getCellText(cells[0]);

//     const questionText = getCellText(cells[1]);

//     const marks = getCellText(cells[2]);

//     const co = getCellText(cells[3]);

//     const existingBL = getCellText(cells[4]);

//     // Ignore OR separator rows.
//     if (/^OR$/i.test(questionLabel)) {
//       continue;
//     }

//     let identifier = {};

//     if (section === "A" || section === "C") {

//       const questionNumber =
//         parseQuestionNumber(questionLabel);

//       if (questionNumber === null) {
//         continue;
//       }

//       identifier = {
//         questionNumber,
//       };

//     } else if (section === "B") {

//       const parsed = parsePartBIdentifier(
//         questionLabel,
//         previousPartBIdentifier
//       );

//       if (!parsed) {
//         continue;
//       }

//       identifier = parsed;

//       previousPartBIdentifier = parsed;
//     }

//     extracted.push({

//       section: `PART_${section}`,

//       ...identifier,

//       rowIndex,

//       questionLabel,

//       questionText,

//       marks,

//       co,

//       existingBL,

//       status: questionText
//         ? "QUESTION_FOUND"
//         : "EMPTY_QUESTION",

//     });
//   }

//   return extracted;
// }

// // --------------------------------------------------
// // MAIN DOCX PARSER
// // --------------------------------------------------

// async function inspectQuestionPaper(fileBuffer) {

//   if (!Buffer.isBuffer(fileBuffer)) {
//     throw new Error("Expected a DOCX file buffer.");
//   }

//   const zip = await JSZip.loadAsync(fileBuffer);

//   const documentFile = zip.file(
//     "word/document.xml"
//   );

//   if (!documentFile) {
//     throw new Error(
//       "Invalid DOCX: word/document.xml not found."
//     );
//   }

//   const xml = await documentFile.async("string");

//   const document = parser.parseFromString(
//     xml,
//     "application/xml"
//   );

//   const body = document.getElementsByTagNameNS(
//     WORD_NS,
//     "body"
//   )[0];

//   if (!body) {
//     throw new Error("Word document body not found.");
//   }

//   const sections = {
//     PART_A: [],
//     PART_B: [],
//     PART_C: [],
//   };

//   let currentSection = null;

//   for (
//     let i = 0;
//     i < body.childNodes.length;
//     i++
//   ) {

//     const element = body.childNodes[i];

//     if (
//       element.nodeType !== 1 ||
//       element.namespaceURI !== WORD_NS
//     ) {
//       continue;
//     }

//     // Detect section headings.
//     if (element.localName === "p") {

//       const paragraphText = getText(element);

//       const detected = detectSectionHeading(
//         paragraphText
//       );

//       if (detected) {
//         currentSection = detected;
//       }

//       continue;
//     }

//     // Process only question tables under
//     // Part A, Part B or Part C.
//     if (
//       element.localName === "tbl" &&
//       currentSection &&
//       isQuestionTable(element)
//     ) {

//       const key = `PART_${currentSection}`;

//       const extracted = extractSectionRows(
//         element,
//         currentSection
//       );

//       sections[key].push(...extracted);

//       currentSection = null;
//     }
//   }

//   const allQuestions = [
//     ...sections.PART_A,
//     ...sections.PART_B,
//     ...sections.PART_C,
//   ];

//   return {
//     success: true,

//     summary: {
//       partA: sections.PART_A.length,
//       partB: sections.PART_B.length,
//       partC: sections.PART_C.length,
//       total: allQuestions.length,

//       questionsFound: allQuestions.filter(
//         (q) => q.status === "QUESTION_FOUND"
//       ).length,

//       emptyRows: allQuestions.filter(
//         (q) => q.status === "EMPTY_QUESTION"
//       ).length,
//     },

//     sections,
//   };
// }

// module.exports = {
//   inspectQuestionPaper,
// };


const JSZip = require("jszip");
const { DOMParser } = require("@xmldom/xmldom");

const WORD_NS =
  "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

function parseXml(xml) {
  const errors = [];

  const parser = new DOMParser({
    onError: (level, message) => {
      errors.push({ level, message });
    },
  });

  const document = parser.parseFromString(xml, "application/xml");

  if (errors.length > 0) {
    const fatalErrors = errors.filter(
      (error) => error.level === "fatalError" || error.level === "error"
    );

    if (fatalErrors.length > 0) {
      throw new Error(
        `Invalid DOCX XML: ${fatalErrors.map((e) => e.message).join("; ")}`
      );
    }
  }

  return document;
}
function getDirectChildren(element, localName) {
  if (!element) return [];

  const children = [];

  for (let i = 0; i < element.childNodes.length; i++) {
    const child = element.childNodes[i];

    if (
      child.nodeType === 1 &&
      child.localName === localName &&
      child.namespaceURI === WORD_NS
    ) {
      children.push(child);
    }
  }

  return children;
}

function getText(element) {
  if (!element) return "";

  const textNodes = element.getElementsByTagNameNS(WORD_NS, "t");
  let result = "";

  for (let i = 0; i < textNodes.length; i++) {
    result += textNodes[i].textContent || "";
  }

  return result.trim();
}

function getCellText(cell) {
  return getText(cell);
}

function normalizeHeader(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function findHeaderIndex(headers, acceptedNames) {
  return headers.findIndex((header) => {
    const normalized = normalizeHeader(header);

    return acceptedNames.some((name) => {
      // Short abbreviations such as BL and CO must match exactly.
      if (name.length <= 2) {
        return normalized === name;
      }

      return normalized === name || normalized.includes(name);
    });
  });
}

/**
 * Finds column positions from the table header.
 *
 * Supported examples:
 * Q.No | Questions | Marks | CO | BL
 * Q.No | Questions | Marks | BL
 */
function getColumnMap(table) {
  const rows = getDirectChildren(table, "tr");

  if (!rows.length) return null;

  const headerCells = getDirectChildren(rows[0], "tc");
  const headers = headerCells.map(getCellText);

  const questionNumberIndex = findHeaderIndex(headers, [
    "qno",
    "qnumber",
    "questionno",
    "questionnumber",
  ]);

  const questionIndex = findHeaderIndex(headers, [
    "questions",
    "question",
  ]);

  const marksIndex = findHeaderIndex(headers, [
    "marks",
    "mark",
  ]);

  const coIndex = findHeaderIndex(headers, ["co"]);

  const blIndex = findHeaderIndex(headers, [
    "bl",
    "bloomlevel",
    "bloom",
  ]);

  // Q.No, Question, Marks and BL are required.
  // CO is optional.
  if (
    questionNumberIndex === -1 ||
    questionIndex === -1 ||
    marksIndex === -1 ||
    blIndex === -1
  ) {
    return null;
  }

  return {
    questionNumberIndex,
    questionIndex,
    marksIndex,
    coIndex,
    blIndex,
    headers,
  };
}

function isQuestionTable(table) {
  return Boolean(getColumnMap(table));
}

function detectSectionHeading(text) {
  const normalized = String(text || "")
    .toUpperCase()
    .replace(/[–—-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (/\bPART\s*A\b/.test(normalized)) return "PART_A";
  if (/\bPART\s*B\b/.test(normalized)) return "PART_B";
  if (/\bPART\s*C\b/.test(normalized)) return "PART_C";

  return null;
}

function isOrSeparatorRow(text) {
  return /^OR$/i.test(String(text || "").trim());
}

function extractSectionRows(table, section) {
  const rows = getDirectChildren(table, "tr");
  const columnMap = getColumnMap(table);

  if (!columnMap) return [];

  const questions = [];

  // Start from row 1 because row 0 is the header.
  for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
    const cells = getDirectChildren(rows[rowIndex], "tc");

    if (
      cells.length <= columnMap.blIndex ||
      cells.length <= columnMap.questionIndex
    ) {
      continue;
    }

    const questionLabel = getCellText(
      cells[columnMap.questionNumberIndex]
    );

    const questionText = getCellText(
      cells[columnMap.questionIndex]
    );

    const marks = getCellText(cells[columnMap.marksIndex]);

    const co =
      columnMap.coIndex !== -1 && cells[columnMap.coIndex]
        ? getCellText(cells[columnMap.coIndex])
        : "";

    const existingBL = getCellText(cells[columnMap.blIndex]);

    if (
      isOrSeparatorRow(questionLabel) ||
      isOrSeparatorRow(questionText)
    ) {
      continue;
    }

    const hasQuestionText = Boolean(questionText.trim());

    questions.push({
      section,
      questionLabel,
      questionText,
      marks,
      co,
      existingBL,
      rowIndex,
      questionNumberCellIndex: columnMap.questionNumberIndex,
      questionCellIndex: columnMap.questionIndex,
      marksCellIndex: columnMap.marksIndex,
      coCellIndex: columnMap.coIndex,
      blCellIndex: columnMap.blIndex,
      status: hasQuestionText ? "QUESTION_FOUND" : "EMPTY_QUESTION",
    });
  }

  return questions;
}

async function inspectQuestionPaper(fileBuffer) {
  if (!Buffer.isBuffer(fileBuffer)) {
    throw new Error("Expected a DOCX file buffer.");
  }

  const zip = await JSZip.loadAsync(fileBuffer);
  const documentFile = zip.file("word/document.xml");

  if (!documentFile) {
    throw new Error("Invalid DOCX: word/document.xml was not found.");
  }

  const xml = await documentFile.async("string");
  const document = parseXml(xml);
  const body = document.getElementsByTagNameNS(WORD_NS, "body")[0];

  if (!body) {
    throw new Error("Invalid DOCX: document body was not found.");
  }

  const sections = {
    PART_A: [],
    PART_B: [],
    PART_C: [],
  };

  let currentSection = null;

  const summary = {
    partA: 0,
    partB: 0,
    partC: 0,
    total: 0,
    questionsFound: 0,
    emptyRows: 0,
  };

  // Inspect document elements in their original order.
  for (let i = 0; i < body.childNodes.length; i++) {
    const element = body.childNodes[i];

    if (element.nodeType !== 1) continue;

    if (element.localName === "p" && element.namespaceURI === WORD_NS) {
      const heading = detectSectionHeading(getText(element));

      if (heading) {
        currentSection = heading;
      }

      continue;
    }

    if (
      element.localName === "tbl" &&
      element.namespaceURI === WORD_NS &&
      currentSection &&
      isQuestionTable(element)
    ) {
      const extractedRows = extractSectionRows(
        element,
        currentSection
      );

      sections[currentSection].push(...extractedRows);
    }
  }

  summary.partA = sections.PART_A.length;
  summary.partB = sections.PART_B.length;
  summary.partC = sections.PART_C.length;

  summary.total =
    summary.partA + summary.partB + summary.partC;

  for (const section of Object.values(sections)) {
    for (const question of section) {
      if (question.status === "QUESTION_FOUND") {
        summary.questionsFound++;
      } else {
        summary.emptyRows++;
      }
    }
  }

  return {
    success: true,
    summary,
    sections,
  };
}

module.exports = {
  inspectQuestionPaper,
  getColumnMap,
  isQuestionTable,
};