
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from bloom_predictor import BloomPredictor

predictor = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global predictor

    model_dir = Path(__file__).parent.parent / "bloom_model"

    predictor = BloomPredictor(str(model_dir))

    print("Bloom model loaded successfully!")

    yield

    predictor = None


app = FastAPI(lifespan=lifespan)


class QuestionRequest(BaseModel):
    question: str = Field(min_length=1)
    keywords: str = ""


@app.get("/health")
def health():
    return {
        "status": "running",
        "model_loaded": predictor is not None
    }


@app.post("/predict")
def predict(request: QuestionRequest):

    try:
        result = predictor.predict(
            question=request.question,
            keywords=request.keywords
        )

        return result

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Prediction failed"
        )
