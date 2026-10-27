// RAG Runner: a user question appears; steer the retriever and grab only the chunks that help answer it.
// Chunks from the other questions drift around as distractors.
export const QUERIES = [
  { q: "How do I reset my password?", chunks: ["Click “Forgot password” on login", "Reset links expire in 1 hour", "Check spam for the reset email", "Passwords need 8+ characters"] },
  { q: "What's the refund policy?", chunks: ["Refunds within 30 days", "Refunds go to the original card", "Digital courses: 7-day refund", "Refunds take 5–7 working days"] },
  { q: "How do I deploy to Kubernetes?", chunks: ["kubectl apply -f deploy.yaml", "A Deployment manages replica Pods", "Expose the app with a Service", "Push the image to a registry first"] },
  { q: "What does an embedding model do?", chunks: ["Turns text into a vector of numbers", "Similar meaning → nearby vectors", "Used for semantic search", "Compare vectors with cosine similarity"] },
  { q: "When is the Python batch starting?", chunks: ["Python batch starts on 3 Nov", "Classes run Mon–Fri, 7–9 pm IST", "Sessions are live on Zoom", "Recordings shared the next day"] },
  { q: "How do I fix a 403 from the API?", chunks: ["403 means the key lacks permission", "Check the API key's scopes", "Regenerate the key if it was revoked", "Send the key in the Authorization header"] },
  { q: "Why is my Docker image so large?", chunks: ["Use a slim base image", "Multi-stage builds drop build tools", "Add a .dockerignore file", "Clear the package cache in the same layer"] },
  { q: "How does RAG reduce hallucinations?", chunks: ["Answers are grounded in fetched text", "The model can cite its sources", "Retrieval adds up-to-date facts", "Out-of-scope questions can be refused"] },
];
export const NEED = 3; // relevant chunks needed to answer
