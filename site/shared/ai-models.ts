// Vins Code's AI models, as the pages show them. The list lives in the Vins Code database, Firestore
// content/ai (any signed-in user can read it; it is edited in the Firebase console):
//   { default: "pro", models: [{ id: "pro", name: "Vins Code Pro", note: "smartest" }, { id, name, note, hidden? }, ...] }
// The AI service (GET /models on vins-code-backend) says which ids work right now; only those are offered, in
// the database's order. Which provider model answers for an id is decided by the AI service, never here.
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseApp, DB_NAME } from "../dashboard/notes/notes-shared.js";

export interface AIModel { id: string; name: string; note: string }

let catalog: Promise<Record<string, any>> | null = null;
// Read once per page, after sign-in (the rules need a login). A failed read is retried next time.
const readCatalog = () => (catalog ||= getDoc(doc(getFirestore(firebaseApp(), DB_NAME), "content", "ai"))
  .then((snap) => (snap.exists() ? snap.data() : {}))
  .catch((error) => { console.warn("[ai] content/ai", error?.code || error); catalog = null; return {}; }));

// Without a database entry an id still gets a readable name: "pro" -> "Vins Code Pro".
const nameFor = (id: string) => `Vins Code ${id.charAt(0).toUpperCase()}${id.slice(1)}`;

/** The models to offer: the database's list, limited to the ids the AI service has working. */
export async function aiModels(working: string[] = [], serverDefault: string | null = null): Promise<{ models: AIModel[]; default: string | null }> {
  const data = await readCatalog();
  const listed = Array.isArray(data.models) ? data.models.filter((m) => m && typeof m.id === "string") : [];
  const models = (listed.length ? listed.filter((m) => !m.hidden) : working.map((id) => ({ id })))
    .filter((m) => working.includes(m.id))
    .map((m) => ({
      id: m.id,
      name: typeof m.name === "string" && m.name.trim() ? m.name.trim() : nameFor(m.id),
      note: typeof m.note === "string" ? m.note.trim() : "",
    }));
  const ids = models.map((m) => m.id);
  return { models, default: [data.default, serverDefault].find((id) => ids.includes(id)) || ids[0] || null };
}
