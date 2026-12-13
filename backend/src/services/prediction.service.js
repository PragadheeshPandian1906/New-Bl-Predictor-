
const PYTHON_API = process.env.PYTHON_API;

async function predictBloom(question, keywords = "") {

    const response = await fetch(
        `${PYTHON_API}/predict`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                question,
                keywords
            }),
            signal: AbortSignal.timeout(60000)
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.detail || "Prediction service failed"
        );
    }

    return result;
}

module.exports = { predictBloom };
