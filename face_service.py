from flask import Flask, request, jsonify
import numpy as np
import cv2
from deepface import DeepFace
from sklearn.metrics.pairwise import cosine_similarity
from flask_cors import CORS

print("Loading FaceNet model...")
DeepFace.build_model("Facenet")
print("Model loaded successfully!")

app = Flask(__name__)
CORS(app)

@app.route("/verify-face", methods=["POST"])
def verify_face():
    try:
        data = request.json

        emb1 = np.array(data["emb1"]).reshape(1, -1)
        emb2 = np.array(data["emb2"]).reshape(1, -1)

        similarity = cosine_similarity(emb1, emb2)[0][0]

        threshold = 0.6
        verified = True if float(similarity) > threshold else False

        return jsonify({
            "similarity": float(similarity),
            "verified": verified
        })

    except Exception as e:
        print("VERIFY ERROR:", str(e))
        return jsonify({"error": str(e)}), 500

@app.route("/generate-embedding", methods=["POST"])
def generate_embedding():
    try:
        if "image" not in request.files:
            return jsonify({"error": "No image provided"}), 400

        file = request.files["image"]
        img_bytes = file.read()

        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        embedding = DeepFace.represent(
            img_path=img,
            model_name="Facenet",
            enforce_detection=False
        )[0]["embedding"]

        return jsonify({"embedding": embedding})

    except Exception as e:
        print("EMBEDDING ERROR:", str(e))
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(port=5001)