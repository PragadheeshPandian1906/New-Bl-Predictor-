
import os
import re
import numpy as np
import torch
import joblib

from transformers import DistilBertTokenizer, DistilBertModel
import torch.nn as nn
import torch.nn.functional as F


# Same architecture used in your notebook
class KAHFFN(nn.Module):

    def __init__(self, input_dim):
        super().__init__()

        self.fc1 = nn.Linear(input_dim, 512)
        self.ln1 = nn.LayerNorm(512)
        self.drop1 = nn.Dropout(0.4)

        self.fc2 = nn.Linear(512, 256)
        self.ln2 = nn.LayerNorm(256)
        self.drop2 = nn.Dropout(0.4)

        self.fc3 = nn.Linear(256, 128)
        self.ln3 = nn.LayerNorm(128)

        self.out = nn.Linear(128, 6)

    def forward(self, x):
        x = F.relu(self.ln1(self.fc1(x)))
        x = self.drop1(x)

        x = F.relu(self.ln2(self.fc2(x)))
        x = self.drop2(x)

        x = F.relu(self.ln3(self.fc3(x)))

        return self.out(x)


BLOOM_LABELS = {
    0: "BT1 - Remember",
    1: "BT2 - Understand",
    2: "BT3 - Apply",
    3: "BT4 - Analyze",
    4: "BT5 - Evaluate",
    5: "BT6 - Create"
}


def clean(text):
    text = str(text).lower()
    text = re.sub(r"[^a-zA-Z ]", " ", text)
    return " ".join(text.split())


class BloomPredictor:

    def __init__(self, model_dir="bloom_model"):

        self.model_dir = os.path.abspath(model_dir)

        # Select GPU if available, otherwise CPU
        self.device = torch.device(
            "cuda" if torch.cuda.is_available() else "cpu"
        )

        # Load preprocessing objects; no fitting or retraining
        self.tfidf = joblib.load(
            os.path.join(self.model_dir, "tfidf.joblib")
        )

        self.pca = joblib.load(
            os.path.join(self.model_dir, "pca.joblib")
        )

        self.scaler = joblib.load(
            os.path.join(self.model_dir, "scaler.joblib")
        )

        # Load the locally saved DistilBERT and tokenizer
        bert_dir = os.path.join(self.model_dir, "distilbert")

        self.tokenizer = DistilBertTokenizer.from_pretrained(
            bert_dir,
            local_files_only=True
        )

        self.bert = DistilBertModel.from_pretrained(
            bert_dir,
            local_files_only=True
        ).to(self.device)

        self.bert.eval()

        # Load trained KA-HFFN weights
        checkpoint = torch.load(
            os.path.join(self.model_dir, "kahffn.pt"),
            map_location=self.device,
            weights_only=True
        )

        self.model = KAHFFN(
            input_dim=checkpoint["input_dim"]
        ).to(self.device)

        self.model.load_state_dict(
            checkpoint["model_state_dict"]
        )

        self.model.eval()

        print(f"Bloom Predictor loaded on {self.device}")

    def predict(self, question, keywords=""):

        if not isinstance(question, str) or not question.strip():
            raise ValueError("Please provide a non-empty question.")

        # Match the training pipeline:
        # hybrid_text = clean_question + " " + clean_keywords
        hybrid_text = (
            clean(question) + " " + clean(keywords)
        ).strip()

        # 1. TF-IDF features
        tfidf_features = self.tfidf.transform(
            [hybrid_text]
        ).toarray()

        # 2. DistilBERT embedding
        tokens = self.tokenizer(
            hybrid_text,
            return_tensors="pt",
            truncation=True,
            padding="max_length",
            max_length=80
        )

        tokens = {
            key: value.to(self.device)
            for key, value in tokens.items()
        }

        with torch.inference_mode():
            output = self.bert(**tokens)

            bert_features = (
                output.last_hidden_state[:, 0, :]
                .cpu()
                .numpy()
            )

        # 3. PCA transformation
        bert_reduced = self.pca.transform(bert_features)

        # 4. Combine features
        combined = np.hstack([
            tfidf_features,
            bert_reduced
        ])

        # 5. Standardize using the fitted scaler
        scaled = self.scaler.transform(combined)

        # 6. Predict using trained KA-HFFN
        input_tensor = torch.tensor(
            scaled,
            dtype=torch.float32,
            device=self.device
        )

        with torch.inference_mode():
            logits = self.model(input_tensor)
            probabilities = torch.softmax(logits, dim=1)

            predicted_class = probabilities.argmax(
                dim=1
            ).item()

            confidence = probabilities[
                0, predicted_class
            ].item()

        return {
            "question": question,
            "predicted_class": predicted_class,
            "bloom_level": BLOOM_LABELS[predicted_class],
            "confidence": round(confidence * 100, 2),
            "probabilities": {
                BLOOM_LABELS[i]: round(
                    probabilities[0, i].item() * 100, 2
                )
                for i in range(6)
            }
        }


# Convenient function for notebooks
_predictor = None


def predict_bloom(question, keywords="", model_dir="bloom_model"):

    global _predictor

    # Load once; reuse for all subsequent predictions
    if _predictor is None:
        _predictor = BloomPredictor(model_dir)

    return _predictor.predict(question, keywords)
