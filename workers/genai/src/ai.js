// The Gen AI Worker's AI: the one place a model gets connected.
// Nothing is connected right now (the Gemini and Groq calls were removed on 2026-12-03), so every AI route
// answers 503 "AI isn't connected yet." Plug the new backend in here.
export const NOT_CONNECTED = "AI isn't connected yet.";
