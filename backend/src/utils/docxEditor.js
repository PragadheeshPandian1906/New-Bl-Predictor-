
// const JSZip = require("jszip");
// const {
//   DOMParser,
//   XMLSerializer,
// } = require("@xmldom/xmldom");

// const WORD_NS =
//   "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

// const XML_NS = "http://www.w3.org/XML/1998/namespace";

// const VALID_SECTIONS = ["parta", "partb", "partc"];

// // --------------------------------------------------
// // XML PARSER
// // --------------------------------------------------

// const parser = new DOMParser({
//   onError: (level, message) => {
//     if (level === "error" || level === "fatalError") {
//       throw new Error(`DOCX XML parsing error: ${message}`);
//     }
//   },
// });

// // --------------------------------------------------
// // XML HELPERS
// // --------------------------------------------------

// function getDirectChildren(element, localName) {
//   const result = [];

//   for (let i = 0; i < element.childNodes.length; i++) {
//     const child = element.childNodes[i];

//     if (
//       child.nodeType === 1 &&
//       child.namespaceURI === WORD_NS &&
//       child.localName === localName
//     ) {
//       result.push(child);
//     }
//   }

//   return result;
// }

// function getText(element) {
//   if (!element) return "";

//   const textNodes = element.getElementsByTagNameNS(
//     WORD_NS,
//     "t"
//   );

//   let text = "";

//   for (let i = 0; i < textNodes.length; i++) {
//     text += textNodes[i].textContent || "";
//   }

//   return text.replace(/\s+/g, " ").trim();
// }

// // --------------------------------------------------
// // SECTION NORMALIZATION
// // --------------------------------------------------

// function normalizeSection(section) {
//   if (typeof section !== "string") {
//     return null;
//   }

//   const normalized = section.trim().toLowerCase();

//   if (!VALID_SECTIONS.includes(normalized)) {
//     return null;
//   }

//   return normalized;
// }

// // --------------------------------------------------
// // SECTION HEADING DETECTION
// // --------------------------------------------------

// function detectSectionHeading(text) {
//   const normalized = text
//     .replace(/\s+/g, " ")
//     .trim()
//     .toUpperCase();

//   const match = normalized.match(
//     /^PART\s*[-–]?\s*([ABC])\b/
//   );

//   if (!match) return null;

//   return `part${match[1].toLowerCase()}`;
// }

// // --------------------------------------------------
// // QUESTION TABLE DETECTION
// // --------------------------------------------------

// function isQuestionTable(table) {
//   const rows = getDirectChildren(table, "tr");

//   if (!rows.length) return false;

//   const cells = getDirectChildren(rows[0], "tc");

//   if (cells.length < 5) return false;

//   const headers = cells.map((cell) =>
//     getText(cell).toUpperCase().trim()
//   );

//   return (
//     headers[0].includes("Q") &&
//     headers[1].includes("QUESTION") &&
//     headers[2].includes("MARK") &&
//     headers[3].includes("CO") &&
//     headers[4].includes("BL")
//   );
// }

// // --------------------------------------------------
// // BL CELL MODIFICATION
// // --------------------------------------------------

// function setCellText(cell, value) {
//   const paragraphs = getDirectChildren(cell, "p");

//   if (paragraphs.length === 0) {
//     throw new Error(
//       "BL cell does not contain a paragraph."
//     );
//   }

//   const firstParagraph = paragraphs[0];

//   // Preserve paragraph formatting.
//   const paragraphProperties = getDirectChildren(
//     firstParagraph,
//     "pPr"
//   )[0];

//   // Preserve the first run's formatting.
//   const existingRuns = getDirectChildren(
//     firstParagraph,
//     "r"
//   );

//   let runProperties = null;

//   if (existingRuns.length > 0) {
//     const properties = getDirectChildren(
//       existingRuns[0],
//       "rPr"
//     );

//     if (properties.length > 0) {
//       runProperties = properties[0].cloneNode(true);
//     }
//   }

//   // Remove existing contents from the first paragraph.
//   while (firstParagraph.firstChild) {
//     firstParagraph.removeChild(firstParagraph.firstChild);
//   }

//   // Restore paragraph properties.
//   if (paragraphProperties) {
//     firstParagraph.appendChild(paragraphProperties);
//   }

//   // Create a new run.
//   const run = firstParagraph.ownerDocument.createElementNS(
//     WORD_NS,
//     "w:r"
//   );

//   // Restore run formatting.
//   if (runProperties) {
//     run.appendChild(runProperties);
//   }

//   // Create the new text node.
//   const textNode = firstParagraph.ownerDocument.createElementNS(
//     WORD_NS,
//     "w:t"
//   );

//   textNode.setAttributeNS(
//     XML_NS,
//     "xml:space",
//     "preserve"
//   );

//   textNode.textContent = String(value);

//   run.appendChild(textNode);
//   firstParagraph.appendChild(run);
// }

// // --------------------------------------------------
// // MAIN DOCX EDITOR
// // --------------------------------------------------

// async function updateBloomLevels(fileBuffer, updates) {
//   // ----------------------------------------------
//   // Validate input
//   // ----------------------------------------------

//   if (!Buffer.isBuffer(fileBuffer)) {
//     throw new Error("Expected a DOCX file buffer.");
//   }

//   if (!Array.isArray(updates)) {
//     throw new Error("Updates must be an array.");
//   }

//   if (updates.length === 0) {
//     throw new Error("No Bloom level updates provided.");
//   }

//   // ----------------------------------------------
//   // Load DOCX
//   // ----------------------------------------------

//   const zip = await JSZip.loadAsync(fileBuffer);

//   const documentFile = zip.file("word/document.xml");

//   if (!documentFile) {
//     throw new Error(
//       "Invalid DOCX: document.xml not found."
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

//   // ----------------------------------------------
//   // Validate and normalize requested updates
//   // ----------------------------------------------

//   const updateMap = new Map();

//   for (const update of updates) {
//     if (!update) {
//       throw new Error("Invalid update object.");
//     }

//     // IMPORTANT:
//     // Converts partA, PARTA and parta to parta.
//     const section = normalizeSection(update.section);

//     if (!section) {
//       throw new Error(
//         `Invalid section: ${update.section}`
//       );
//     }

//     if (
//       !Number.isInteger(update.rowIndex) ||
//       update.rowIndex < 1
//     ) {
//       throw new Error(
//         `Invalid question row index: ${update.rowIndex}`
//       );
//     }

//     if (
//       typeof update.value !== "string" ||
//       !/^L[1-6]$/.test(update.value)
//     ) {
//       throw new Error(
//         `Invalid Bloom level: ${update.value}`
//       );
//     }

//     // Always use lowercase section names.
//     const key = `${section}:${update.rowIndex}`;

//     if (updateMap.has(key)) {
//       throw new Error(
//         `Duplicate update requested: ${key}`
//       );
//     }

//     updateMap.set(key, update.value);
//   }

//   // ----------------------------------------------
//   // Traverse DOCX document
//   // ----------------------------------------------

//   let currentSection = null;

//   const applied = [];

//   const bodyChildren = body.childNodes;

//   for (let i = 0; i < bodyChildren.length; i++) {
//     const element = bodyChildren[i];

//     if (
//       element.nodeType !== 1 ||
//       element.namespaceURI !== WORD_NS
//     ) {
//       continue;
//     }

//     // --------------------------------------------
//     // Detect Part A, Part B and Part C headings.
//     // --------------------------------------------

//     if (element.localName === "p") {
//       const heading = detectSectionHeading(
//         getText(element)
//       );

//       if (heading) {
//         currentSection = heading;

//         console.log(
//           `[EDITOR] Section detected: ${currentSection}`
//         );
//       }

//       continue;
//     }

//     // --------------------------------------------
//     // Process only tables inside relevant sections.
//     // --------------------------------------------

//     if (
//       element.localName !== "tbl" ||
//       !currentSection
//     ) {
//       continue;
//     }

//     // Ignore administrative tables.
//     if (!isQuestionTable(element)) {
//       continue;
//     }

//     console.log(
//       `[EDITOR] Question table detected: ${currentSection}`
//     );

//     const rows = getDirectChildren(element, "tr");

//     // --------------------------------------------
//     // Process question rows.
//     // --------------------------------------------

//     for (
//       let rowIndex = 1;
//       rowIndex < rows.length;
//       rowIndex++
//     ) {
//       const key = `${currentSection}:${rowIndex}`;

//       // No update requested for this row.
//       if (!updateMap.has(key)) {
//         continue;
//       }

//       const cells = getDirectChildren(
//         rows[rowIndex],
//         "tc"
//       );

//       if (cells.length < 5) {
//         throw new Error(
//           `Expected five cells at ${key}.`
//         );
//       }

//       // Second cell contains the question.
//       const questionText = getText(cells[1]);

//       // Never modify empty question rows.
//       if (!questionText.trim()) {
//         throw new Error(
//           `Cannot update empty question row: ${key}`
//         );
//       }

//       // Fifth cell is the BL column.
//       const blCell = cells[4];

//       const value = updateMap.get(key);

//       setCellText(blCell, value);

//       applied.push({
//         section: currentSection,
//         rowIndex,
//         questionText,
//         value,
//       });

//       console.log(
//         `[EDITOR] Updated ${key} -> ${value}`
//       );
//     }

//     // This section's question table has been processed.
//     currentSection = null;
//   }

//   // ----------------------------------------------
//   // Verify all requested updates were applied.
//   // ----------------------------------------------

//   if (applied.length !== updateMap.size) {
//     const appliedKeys = new Set(
//       applied.map(
//         (item) => `${item.section}:${item.rowIndex}`
//       )
//     );

//     const missing = [...updateMap.keys()].filter(
//       (key) => !appliedKeys.has(key)
//     );

//     throw new Error(
//       `Only ${applied.length} of ${updateMap.size} updates were applied. Missing: ${missing.join(", ")}`
//     );
//   }

//   // ----------------------------------------------
//   // Generate updated DOCX
//   // ----------------------------------------------

//   const serializer = new XMLSerializer();

//   const updatedXml = serializer.serializeToString(
//     document
//   );

//   zip.file("word/document.xml", updatedXml);

//   const outputBuffer = await zip.generateAsync({
//     type: "nodebuffer",
//     compression: "DEFLATE",
//   });

//   console.log(
//     `[EDITOR] Successfully applied ${applied.length} BL update(s).`
//   );

//   return {
//     buffer: outputBuffer,
//     applied,
//   };
// }

// // --------------------------------------------------
// // EXPORT
// // --------------------------------------------------

// module.exports = {
//   updateBloomLevels,
// };

const JSZip = require("jszip");
const { DOMParser, XMLSerializer } = require("@xmldom/xmldom");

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

function getColumnMap(table) {
  const rows = getDirectChildren(table, "tr");

  if (!rows.length) return null;

  const headerCells = getDirectChildren(rows[0], "tc");
  const headers = headerCells.map(getText);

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
  };
}

function isQuestionTable(table) {
  return Boolean(getColumnMap(table));
}

function normalizeSection(section) {
  const normalized = String(section || "")
    .toLowerCase()
    .replace(/[_\s-]/g, "");

  if (normalized === "parta") return "parta";
  if (normalized === "partb") return "partb";
  if (normalized === "partc") return "partc";

  return null;
}

function detectSectionHeading(text) {
  const normalized = String(text || "")
    .toUpperCase()
    .replace(/[–—-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (/\bPART\s*A\b/.test(normalized)) return "parta";
  if (/\bPART\s*B\b/.test(normalized)) return "partb";
  if (/\bPART\s*C\b/.test(normalized)) return "partc";

  return null;
}

function setCellText(cell, value) {
  const paragraphs = getDirectChildren(cell, "p");

  if (paragraphs.length === 0) {
    throw new Error("Cannot update BL cell: paragraph not found.");
  }

  const firstParagraph = paragraphs[0];
  const runs = getDirectChildren(firstParagraph, "r");

  let targetRun = runs[0];

  if (!targetRun) {
    targetRun = cell.ownerDocument.createElementNS(
      WORD_NS,
      "w:r"
    );

    firstParagraph.appendChild(targetRun);
  }

  let textElement = getDirectChildren(targetRun, "t")[0];

  if (!textElement) {
    textElement = cell.ownerDocument.createElementNS(
      WORD_NS,
      "w:t"
    );

    targetRun.appendChild(textElement);
  }

  // Remove old text from all runs in the first paragraph.
  for (const run of runs) {
    const textNodes = getDirectChildren(run, "t");

    for (const textNode of textNodes) {
      textNode.textContent = "";
    }
  }

  textElement.textContent = String(value);

  // Preserve spaces if the value ever contains them.
  if (/^\s|\s$/.test(String(value))) {
    textElement.setAttribute("xml:space", "preserve");
  }

  // Remove additional paragraphs in the BL cell, if any.
  // This ensures that the BL cell contains only the new value.
  for (let i = 1; i < paragraphs.length; i++) {
    cell.removeChild(paragraphs[i]);
  }
}

async function updateBloomLevels(fileBuffer, updates) {
  if (!Buffer.isBuffer(fileBuffer)) {
    throw new Error("Expected a DOCX file buffer.");
  }

  if (!Array.isArray(updates)) {
    throw new Error("Updates must be an array.");
  }

  const normalizedUpdates = updates.map((update) => {
    const section = normalizeSection(update.section);

    if (!section) {
      throw new Error(
        `Invalid section: ${update.section}`
      );
    }

    if (
      !Number.isInteger(update.rowIndex) ||
      update.rowIndex < 1
    ) {
      throw new Error(
        `Invalid rowIndex: ${update.rowIndex}`
      );
    }

    if (!/^L[1-6]$/i.test(String(update.value || ""))) {
      throw new Error(
        `Invalid Bloom Level value: ${update.value}`
      );
    }

    return {
      section,
      rowIndex: update.rowIndex,
      value: String(update.value).toUpperCase(),
    };
  });

  const updateMap = new Map();

  for (const update of normalizedUpdates) {
    const key = `${update.section}:${update.rowIndex}`;

    if (updateMap.has(key)) {
      throw new Error(`Duplicate update requested for ${key}.`);
    }

    updateMap.set(key, update.value);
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

  const applied = [];
  let currentSection = null;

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
      element.localName !== "tbl" ||
      element.namespaceURI !== WORD_NS ||
      !currentSection ||
      !isQuestionTable(element)
    ) {
      continue;
    }

    const columnMap = getColumnMap(element);
    const rows = getDirectChildren(element, "tr");

    // Row index 0 is the header. Question rows start at 1.
    for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
      const key = `${currentSection}:${rowIndex}`;

      if (!updateMap.has(key)) continue;

      const cells = getDirectChildren(rows[rowIndex], "tc");

      const questionCell = cells[columnMap.questionIndex];
      const bloomLevelCell = cells[columnMap.blIndex];

      if (!questionCell || !bloomLevelCell) {
        throw new Error(
          `Could not locate question or BL cell for ${key}.`
        );
      }

      const questionText = getText(questionCell);

      if (!questionText.trim()) {
        throw new Error(
          `Refusing to update an empty question row: ${key}.`
        );
      }

      const value = updateMap.get(key);

      setCellText(bloomLevelCell, value);

      applied.push({
        section: currentSection,
        rowIndex,
        value,
      });
    }
  }

  const missingUpdates = [];

  for (const key of updateMap.keys()) {
    if (
      !applied.some(
        (item) => `${item.section}:${item.rowIndex}` === key
      )
    ) {
      missingUpdates.push(key);
    }
  }

  if (missingUpdates.length > 0) {
    throw new Error(
      `Some requested BL updates were not applied: ${missingUpdates.join(", ")}`
    );
  }

  const serializer = new XMLSerializer();
  const updatedXml = serializer.serializeToString(document);

  zip.file("word/document.xml", updatedXml);

  const outputBuffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: {
      level: 6,
    },
  });

  return {
    buffer: outputBuffer,
    applied,
  };
}

module.exports = {
  updateBloomLevels,
  getColumnMap,
  isQuestionTable,
};