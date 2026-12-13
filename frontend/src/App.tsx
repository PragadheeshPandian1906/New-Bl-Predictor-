
import { useRef, useState } from "react";

import {
  Brain,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ChartColumnIncreasing,
  RotateCcw,
  Loader2,
  CircleCheck,
  AlertCircle,
  ArrowRight,
  Layers3,
  FileText,
  Download,
  X,
  UploadCloud,
  ClipboardList,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface Prediction {
  question: string;
  predicted_class: number;
  bloom_level: string;
  confidence: number;
  probabilities: Record<string, number>;
}

interface QuestionResult {
  question: string;
  prediction?: Prediction;
  error?: string;
}

interface PaperQuestionResult {
  section: string;
  questionLabel?: string;
  rowIndex: number;
  questionText?: string;
  status:
    | "PREDICTED"
    | "SKIPPED_EMPTY"
    | "PREDICTION_FAILED";
  bloomLevel?: string;
  confidence?: number;
  error?: string;
  existingBL?: string;
  probabilities?: Record<string, number>;
}

interface ProcessingSummary {
  totalRows: number;
  questionsFound: number;
  emptyRows: number;
  predictionsSucceeded: number;
  predictionsFailed: number;
  updatesApplied: number;
  results: PaperQuestionResult[];
}

type ActiveTab = "predictor" | "question-paper";

const BLOOM_COLORS = [
  "bg-blue-500",
  "bg-cyan-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-orange-500",
  "bg-purple-500",
];

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

const MAX_FILE_SIZE = 15 * 1024 * 1024;

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function decodeSummaryHeader(encoded: string): ProcessingSummary {
  const base64 = encoded
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const binary = atob(base64);
  const bytes = Uint8Array.from(
    binary,
    (character) => character.charCodeAt(0)
  );

  const json = new TextDecoder().decode(bytes);

  return JSON.parse(json) as ProcessingSummary;
}

// --------------------------------------------------
// PROBABILITY COMPONENT
// --------------------------------------------------

function ProbabilityList({
  probabilities,
}: {
  probabilities: Record<string, number>;
}) {
  const sortedProbabilities = Object.entries(probabilities)
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className="mt-5 space-y-4 border-t border-slate-100 pt-5">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-slate-800">
          Probability Distribution
        </h4>

        <span className="text-xs text-slate-400">
          Highest to lowest
        </span>
      </div>

      {sortedProbabilities.map(([level, probability], index) => (
        <div key={level}>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-slate-700">
              {level}
            </span>

            <span className="text-sm font-bold text-slate-900">
              {probability.toFixed(2)}%
            </span>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                BLOOM_COLORS[
                  Math.min(index, BLOOM_COLORS.length - 1)
                ]
              }`}
              style={{
                width: `${Math.max(0, Math.min(probability, 100))}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// --------------------------------------------------
// SINGLE QUESTION RESULT CARD
// --------------------------------------------------

function ResultCard({
  result,
  index,
}: {
  result: QuestionResult;
  index: number;
}) {
  const [showProbabilities, setShowProbabilities] =
    useState(false);

  const prediction = result.prediction;

  if (!prediction) {
    return (
      <div className="rounded-2xl border border-red-100 bg-white p-6">
        <div className="flex items-center gap-2 text-red-600">
          <AlertCircle size={18} />
          <span className="font-semibold">
            Question {index + 1} failed
          </span>
        </div>

        <p className="mt-2 text-sm text-slate-500">
          {result.error || "Unable to predict this question."}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md">
      <div className="mb-5 flex items-center justify-between">
        <span className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold tracking-wide text-indigo-700">
          QUESTION {String(index + 1).padStart(2, "0")}
        </span>

        <CircleCheck size={19} className="text-emerald-500" />
      </div>

      <p className="mb-6 text-sm leading-7 text-slate-600">
        {result.question}
      </p>

      <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
          <Sparkles size={15} />
          Predicted Bloom's Level
        </div>

        <h3 className="text-2xl font-bold tracking-tight text-slate-900">
          {prediction.bloom_level}
        </h3>

        <div className="mt-5 flex items-center justify-between">
          <span className="text-sm text-slate-500">
            Prediction confidence
          </span>

          <span className="text-lg font-bold text-indigo-700">
            {prediction.confidence.toFixed(2)}%
          </span>
        </div>

        <div className="mt-2 h-2 overflow-hidden rounded-full bg-indigo-100">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-700"
            style={{
              width: `${Math.max(
                0,
                Math.min(prediction.confidence, 100)
              )}%`,
            }}
          />
        </div>
      </div>

      <button
        onClick={() => setShowProbabilities(!showProbabilities)}
        className="mt-5 flex w-full items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50"
      >
        <span className="flex items-center gap-2">
          <ChartColumnIncreasing size={17} />
          {showProbabilities
            ? "Hide All Probabilities"
            : "Show All Probabilities"}
        </span>

        {showProbabilities
          ? <ChevronUp size={18} />
          : <ChevronDown size={18} />}
      </button>

      {showProbabilities && (
        <ProbabilityList probabilities={prediction.probabilities} />
      )}
    </div>
  );
}

// --------------------------------------------------
// QUESTION PAPER RESULT ROW
// --------------------------------------------------

function PaperResultCard({
  result,
}: {
  result: PaperQuestionResult;
}) {
  const [expanded, setExpanded] = useState(false);

  const isPredicted = result.status === "PREDICTED";
  const isSkipped = result.status === "SKIPPED_EMPTY";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
              {result.section.replace("_", " ")}
            </span>

            {result.questionLabel && (
              <span className="text-xs font-medium text-slate-500">
                Q. {result.questionLabel}
              </span>
            )}
          </div>

          {result.questionText ? (
            <p className="text-sm leading-6 text-slate-700">
              {result.questionText}
            </p>
          ) : (
            <p className="text-sm italic text-slate-400">
              Empty question row
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isPredicted ? (
            <>
              <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-700">
                {result.bloomLevel}
              </span>
              <CheckCircle2 size={18} className="text-emerald-500" />
            </>
          ) : isSkipped ? (
            <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500">
              Skipped
            </span>
          ) : (
            <span className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600">
              Failed
            </span>
          )}
        </div>
      </div>

      {isPredicted && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <span className="text-xs text-slate-500">
            Prediction confidence
          </span>

          <span className="text-sm font-bold text-indigo-700">
            {result.confidence?.toFixed(2)}%
          </span>
        </div>
      )}

      {result.status === "PREDICTION_FAILED" && (
        <p className="mt-3 rounded-lg bg-red-50 p-3 text-xs leading-5 text-red-600">
          {result.error || "Prediction failed."}
          {result.existingBL
            ? ` Existing BL value (${result.existingBL}) was preserved.`
            : " No BL update was made."}
        </p>
      )}

      {isPredicted && result.probabilities && (
        <div className="mt-3">
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
          >
            {expanded ? "Hide probabilities" : "View probabilities"}
          </button>

          {expanded && (
            <ProbabilityList probabilities={result.probabilities} />
          )}
        </div>
      )}
    </div>
  );
}

// --------------------------------------------------
// SUMMARY CARD
// --------------------------------------------------

function SummaryMetric({
  label,
  value,
  icon,
  description,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-500">
          {label}
        </span>
        {icon}
      </div>

      <p className="mt-3 text-3xl font-bold text-slate-900">
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-400">
        {description}
      </p>
    </div>
  );
}

// --------------------------------------------------
// MAIN APPLICATION
// --------------------------------------------------

function App() {
  // Existing predictor state.
  const [questionCount, setQuestionCount] = useState(3);
  const [questions, setQuestions] = useState<string[]>(
    Array(3).fill("")
  );
  const [results, setResults] = useState<QuestionResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasPredicted, setHasPredicted] = useState(false);

  // Navigation state.
  const [activeTab, setActiveTab] =
    useState<ActiveTab>("predictor");

  // Question paper state.
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [paperLoading, setPaperLoading] = useState(false);
  const [paperError, setPaperError] = useState("");
  const [paperSummary, setPaperSummary] =
    useState<ProcessingSummary | null>(null);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [downloadName, setDownloadName] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  // ------------------------------------------------
  // EXISTING PREDICTOR HANDLERS
  // ------------------------------------------------

  function handleCountChange(value: number) {
    setQuestionCount(value);

    setQuestions((previous) =>
      Array.from(
        { length: value },
        (_, index) => previous[index] || ""
      )
    );

    setResults([]);
    setHasPredicted(false);
    setError("");
  }

  function handleQuestionChange(index: number, value: string) {
    setQuestions((previous) => {
      const updated = [...previous];
      updated[index] = value;
      return updated;
    });

    setResults([]);
    setHasPredicted(false);
    setError("");
  }

  async function predictQuestion(
    question: string
  ): Promise<Prediction> {
    const response = await fetch(
      `${API_BASE}/api/v1/predict`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question,
          keywords: "",
        }),
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.message || data.detail || "Prediction failed"
      );
    }

    return data.data;
  }

  async function handlePredict() {
    setError("");

    const emptyIndex = questions.findIndex(
      (question) => !question.trim()
    );

    if (emptyIndex !== -1) {
      setError(
        `Please enter Question ${emptyIndex + 1} before predicting.`
      );
      return;
    }

    setLoading(true);
    setResults([]);
    setHasPredicted(false);

    try {
      const predictions = await Promise.all(
        questions.map(async (question) => {
          try {
            const prediction = await predictQuestion(
              question.trim()
            );

            return {
              question,
              prediction,
            };
          } catch (err) {
            return {
              question,
              error:
                err instanceof Error
                  ? err.message
                  : "Prediction failed",
            };
          }
        })
      );

      setResults(predictions);
      setHasPredicted(true);
    } catch {
      setError(
        "Unable to communicate with the prediction backend."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setQuestions(Array(questionCount).fill(""));
    setResults([]);
    setError("");
    setHasPredicted(false);
  }

  // ------------------------------------------------
  // QUESTION PAPER FILE HANDLING
  // ------------------------------------------------

  function clearPreviousPaperResult() {
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
    }

    setDownloadUrl("");
    setDownloadName("");
    setPaperSummary(null);
    setPaperError("");
  }

  function validateAndSelectFile(file: File | null) {
    clearPreviousPaperResult();

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!file.name.toLowerCase().endsWith(".docx")) {
      setSelectedFile(null);
      setPaperError("Only Microsoft Word .docx files are supported.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setSelectedFile(null);
      setPaperError("File size must not exceed 15 MB.");
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setPaperError("The selected file is empty.");
      return;
    }

    setSelectedFile(file);
  }

  function handleFileInput(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0] || null;
    validateAndSelectFile(file);

    // Allows selecting the same file again.
    event.target.value = "";
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);

    const file = event.dataTransfer.files?.[0] || null;
    validateAndSelectFile(file);
  }

  function removeSelectedFile() {
    setSelectedFile(null);
    clearPreviousPaperResult();

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  // ------------------------------------------------
  // PROCESS QUESTION PAPER
  // ------------------------------------------------

  async function handleProcessPaper() {
    if (!selectedFile) {
      setPaperError("Please select a DOCX question paper.");
      return;
    }

    setPaperLoading(true);
    setPaperError("");
    clearPreviousPaperResult();

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch(
        `${API_BASE}/api/v1/question-paper/process`,
        {
          method: "POST",
          body: formData,
        }
      );

      if (!response.ok) {
        let message = "Question paper processing failed.";

        try {
          const data = await response.json();
          message = data.message || data.error || message;
        } catch {
          // Response may not be JSON.
        }

        throw new Error(message);
      }

      const summaryHeader = response.headers.get(
        "X-Processing-Summary"
      );

      if (!summaryHeader) {
        throw new Error(
          "The document was processed, but the processing summary was not returned."
        );
      }

      const summary = decodeSummaryHeader(summaryHeader);

      const blob = await response.blob();

      if (blob.size === 0) {
        throw new Error("The server returned an empty document.");
      }

      const objectUrl = URL.createObjectURL(blob);

      const contentDisposition = response.headers.get(
        "Content-Disposition"
      );

      const filenameMatch = contentDisposition?.match(
        /filename="?([^"]+)"?/i
      );

      const filename =
        filenameMatch?.[1] ||
        `${selectedFile.name.replace(/\.docx$/i, "")}_processed.docx`;

      setPaperSummary(summary);
      setDownloadUrl(objectUrl);
      setDownloadName(filename);

    } catch (err) {
      setPaperError(
        err instanceof Error
          ? err.message
          : "Unable to process the question paper."
      );
    } finally {
      setPaperLoading(false);
    }
  }

  // ------------------------------------------------
  // DOWNLOAD PROCESSED DOCUMENT
  // ------------------------------------------------

  function handleDownload() {
    if (!downloadUrl) return;

    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = downloadName || "processed_question_paper.docx";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // ------------------------------------------------
  // CLEANUP OBJECT URL
  // ------------------------------------------------

  // ------------------------------------------------
  // UI
  // ------------------------------------------------

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">

      {/* HEADER */}

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
              <Brain size={25} />
            </div>

            <div>
              <h1 className="text-lg font-bold tracking-tight">
                Bloom Gen
              </h1>

              <p className="text-xs text-slate-500">
                Bloom's Taxonomy Level Classification
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-2 sm:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />

            <span className="text-xs font-semibold text-emerald-700">
              Prediction Workspace
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">

        {/* INTRO */}

        <section className="mb-8">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-indigo-600">
            <Sparkles size={17} />
            AI-POWERED QUESTION ANALYSIS
          </div>

          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Bloom's Taxonomy Level Classification
          </h2>

          <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-500">
            Classify individual questions or process an entire
            university question paper using your trained machine
            learning model.
          </p>
        </section>

        {/* NAVIGATION TABS */}

        <div className="mb-8 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          <button
            onClick={() => setActiveTab("predictor")}
            className={`flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${
              activeTab === "predictor"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Brain size={18} />
            Bloom Predictor
          </button>

          <button
            onClick={() => setActiveTab("question-paper")}
            className={`flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${
              activeTab === "question-paper"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FileText size={18} />
            Question Paper Processing
          </button>
        </div>

        {/* =================================================
            TAB 1: EXISTING BLOOM PREDICTOR
        ================================================= */}

        {activeTab === "predictor" && (
          <>
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h3 className="flex items-center gap-2 text-lg font-bold">
                    <Layers3 size={20} className="text-indigo-600" />
                    Question Configuration
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    Choose how many questions you want to classify.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <label
                    htmlFor="questionCount"
                    className="text-sm font-medium text-slate-600"
                  >
                    Number of questions
                  </label>

                  <select
                    id="questionCount"
                    value={questionCount}
                    disabled={loading}
                    onChange={(e) =>
                      handleCountChange(Number(e.target.value))
                    }
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  >
                    {Array.from({ length: 10 }, (_, i) => i + 1).map(
                      (number) => (
                        <option key={number} value={number}>
                          {number}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div className="space-y-5">
                {questions.map((question, index) => (
                  <div key={index}>
                    <div className="mb-2 flex items-center justify-between">
                      <label
                        htmlFor={`question-${index}`}
                        className="text-sm font-semibold text-slate-700"
                      >
                        Question {String(index + 1).padStart(2, "0")}
                      </label>

                      <span className="text-xs text-slate-400">
                        {question.length} characters
                      </span>
                    </div>

                    <textarea
                      id={`question-${index}`}
                      value={question}
                      disabled={loading}
                      onChange={(e) =>
                        handleQuestionChange(index, e.target.value)
                      }
                      placeholder="Enter your question here..."
                      rows={3}
                      className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm leading-7 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50 disabled:opacity-60"
                    />
                  </div>
                ))}
              </div>

              {error && (
                <div className="mt-5 flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                  <AlertCircle size={17} />
                  {error}
                </div>
              )}

              <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
                <button
                  onClick={handleReset}
                  disabled={loading}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  <RotateCcw size={16} />
                  Reset
                </button>

                <button
                  onClick={handlePredict}
                  disabled={loading}
                  className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Predicting Questions...
                    </>
                  ) : (
                    <>
                      <Sparkles size={17} />
                      Predict All Questions
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </div>
            </section>

            {hasPredicted && (
              <section className="mt-12">
                <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                  <div>
                    <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600">
                      <CircleCheck size={17} />
                      ANALYSIS COMPLETED
                    </div>

                    <h2 className="text-2xl font-bold tracking-tight">
                      Prediction Results
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Classification results for your questions.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                    <span className="text-sm text-slate-500">
                      Successful predictions
                    </span>

                    <p className="mt-1 text-xl font-bold text-slate-900">
                      {results.filter((r) => r.prediction).length}
                      <span className="text-sm font-medium text-slate-400">
                        {" "} / {results.length}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {results.map((result, index) => (
                    <ResultCard
                      key={index}
                      result={result}
                      index={index}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* =================================================
            TAB 2: QUESTION PAPER PROCESSING
        ================================================= */}

        {activeTab === "question-paper" && (
          <section className="space-y-8">

            {/* UPLOAD SECTION */}

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-6">
                <div className="flex items-center gap-2">
                  <FileText size={21} className="text-indigo-600" />

                  <h3 className="text-lg font-bold">
                    Upload Question Paper
                  </h3>
                </div>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Upload your university question paper in DOCX format.
                  The system will classify populated questions and fill
                  their corresponding BL cells.
                </p>
              </div>

              {/* DROP ZONE */}

              {!selectedFile ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition ${
                    isDragging
                      ? "border-indigo-500 bg-indigo-50"
                      : "border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/40"
                  }`}
                >
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
                    <UploadCloud size={30} />
                  </div>

                  <h4 className="text-base font-bold text-slate-800">
                    Drag and drop your question paper
                  </h4>

                  <p className="mt-2 text-sm text-slate-500">
                    or click here to browse files
                  </p>

                  <span className="mt-4 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-500 shadow-sm">
                    DOCX only · Maximum 15 MB
                  </span>
                </div>
              ) : (
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-5 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                      <FileText size={24} />
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-800">
                        {selectedFile.name}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {formatFileSize(selectedFile.size)} · DOCX document
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={removeSelectedFile}
                    disabled={paperLoading}
                    className="flex items-center justify-center gap-2 self-end rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 sm:self-center"
                  >
                    <X size={15} />
                    Remove
                  </button>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={handleFileInput}
              />

              {/* UPLOAD ERROR */}

              {paperError && (
                <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <span>{paperError}</span>
                </div>
              )}

              {/* PROCESS BUTTON */}

              <div className="mt-7 flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-6 sm:flex-row">
                <button
                  onClick={removeSelectedFile}
                  disabled={!selectedFile || paperLoading}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RotateCcw size={16} />
                  Reset
                </button>

                <button
                  onClick={handleProcessPaper}
                  disabled={!selectedFile || paperLoading}
                  className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {paperLoading ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Processing Question Paper...
                    </>
                  ) : (
                    <>
                      <Sparkles size={17} />
                      Process Question Paper
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </div>

              {paperLoading && (
                <div className="mt-5 rounded-xl bg-indigo-50 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-semibold text-indigo-700">
                      Analysing your question paper
                    </span>

                    <Loader2
                      size={17}
                      className="animate-spin text-indigo-600"
                    />
                  </div>

                  <p className="text-xs leading-5 text-indigo-600">
                    Extracting questions, predicting Bloom's levels and
                    updating the BL column. Please keep this page open.
                  </p>

                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-indigo-100">
                    <div className="h-full w-1/2 animate-pulse rounded-full bg-indigo-600" />
                  </div>
                </div>
              )}
            </div>

            {/* PROCESSING RESULTS */}

            {paperSummary && (
              <>
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                  <div>
                    <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600">
                      <CircleCheck size={17} />
                      DOCUMENT PROCESSING COMPLETED
                    </div>

                    <h2 className="text-2xl font-bold tracking-tight">
                      Processing Report
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Question-wise Bloom's Taxonomy classification results.
                    </p>
                  </div>

                  <button
                    onClick={handleDownload}
                    className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-100 transition hover:bg-emerald-700"
                  >
                    <Download size={18} />
                    Download Processed DOCX
                  </button>
                </div>

                {/* SUMMARY METRICS */}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <SummaryMetric
                    label="Total Rows"
                    value={paperSummary.totalRows}
                    description="Question table rows"
                    icon={<ClipboardList size={19} className="text-slate-400" />}
                  />

                  <SummaryMetric
                    label="Predicted"
                    value={paperSummary.predictionsSucceeded}
                    description="Successful predictions"
                    icon={<CheckCircle2 size={19} className="text-emerald-500" />}
                  />

                  <SummaryMetric
                    label="Skipped"
                    value={paperSummary.emptyRows}
                    description="Empty question rows"
                    icon={<AlertTriangle size={19} className="text-amber-500" />}
                  />

                  <SummaryMetric
                    label="Failed"
                    value={paperSummary.predictionsFailed}
                    description="Prediction failures"
                    icon={<AlertCircle size={19} className="text-red-500" />}
                  />
                </div>

                {/* DOCUMENT UPDATE STATUS */}

                <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-5">
                  <div className="flex items-center gap-3">
                    <CircleCheck
                      size={22}
                      className="shrink-0 text-emerald-600"
                    />

                    <div>
                      <p className="text-sm font-bold text-emerald-800">
                        Document successfully generated
                      </p>

                      <p className="mt-1 text-xs leading-5 text-emerald-700">
                        {paperSummary.updatesApplied} BL cells updated.
                        Empty questions were skipped, and failed predictions
                        were not applied.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col justify-between gap-3 border-t border-emerald-100 pt-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 items-center gap-2 text-sm text-emerald-800">
                      <FileText size={17} className="shrink-0" />
                      <span className="truncate font-medium">
                        {downloadName}
                      </span>
                    </div>

                    <button
                      onClick={handleDownload}
                      className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                    >
                      <Download size={15} />
                      Download
                    </button>
                  </div>
                </div>

                {/* QUESTION-WISE RESULTS */}

                <div>
                  <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">
                        Question-wise Results
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        Bloom's level assigned to each populated question.
                      </p>
                    </div>

                    <span className="text-xs font-medium text-slate-400">
                      {paperSummary.results.length} rows reported
                    </span>
                  </div>

                  <div className="space-y-3">
                    {paperSummary.results.map((result, index) => (
                      <PaperResultCard
                        key={`${result.section}-${result.rowIndex}-${index}`}
                        result={result}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* FOOTER */}

        <footer className="mt-14 border-t border-slate-200 py-6 text-center">
          <p className="text-xs text-slate-400">
            BloomGen · Powered by DistilBERT and KA-HFFN
          </p>
        </footer>

      </main>
    </div>
  );
}

export default App;
