
const predictionService = require("../services/prediction.service");

async function predict(req, res) {

    try {
        const { question, keywords = "" } = req.body;

        if (
            typeof question !== "string" ||
            !question.trim()
        ) {
            return res.status(400).json({
                message: "Please provide a valid question."
            });
        }

        const result = await predictionService.predictBloom(
            question.trim(),
            keywords
        );

        return res.status(200).json({
            success: true,
            data: result
        });

    } catch (error) {

        console.error(error);

        return res.status(502).json({
            success: false,
            message: error.message
        });
    }
}

module.exports = { predict };
