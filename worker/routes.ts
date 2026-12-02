// Every page the Worker renders, by URL path (always with a trailing slash).
import type { Html } from "./jsx";
import aiResumePage from "./pages/ai-resume";
import dashboardActivityPage from "./pages/dashboard/activity";
import dashboardApisPage from "./pages/dashboard/apis";
import dashboardAtsJobMatchPage from "./pages/dashboard/ats-job-match";
import dashboardCertificatePage from "./pages/dashboard/certificate";
import dashboardCliPage from "./pages/dashboard/cli";
import dashboardColabPage from "./pages/dashboard/colab";
import dashboardCoursePage from "./pages/dashboard/course";
import dashboardCoursesPage from "./pages/dashboard/courses";
import dashboardGenaiPage from "./pages/dashboard/genai";
import dashboardIndexPage from "./pages/dashboard/index";
import dashboardInterviewPage from "./pages/dashboard/interview";
import dashboardJobFinderPage from "./pages/dashboard/job-finder";
import dashboardJupyterPage from "./pages/dashboard/jupyter";
import dashboardLeaderboardPage from "./pages/dashboard/leaderboard";
import dashboardLearnPage from "./pages/dashboard/learn";
import dashboardMessagingPage from "./pages/dashboard/messaging";
import dashboardNotesPage from "./pages/dashboard/notes";
import dashboardPracticePage from "./pages/dashboard/practice";
import dashboardProfilePage from "./pages/dashboard/profile";
import dashboardPythonPage from "./pages/dashboard/python";
import dashboardResumePage from "./pages/dashboard/resume";
import dashboardTasksPage from "./pages/dashboard/tasks";
import dashboardTasksDynamicPage from "./pages/dashboard/tasks/dynamic";
import dashboardTasksStaticPage from "./pages/dashboard/tasks/static";
import dashboardToolsPage from "./pages/dashboard/tools";
import dashboardVisualizerPage from "./pages/dashboard/visualizer";
import dashboardVoiceAssistantPage from "./pages/dashboard/voice-assistant";
import indexPage from "./pages/index";
import jupyterliteConsolesPage from "./pages/jupyterlite/consoles";
import jupyterliteDocTreePage from "./pages/jupyterlite/doc/tree";
import jupyterliteDocWorkspacesPage from "./pages/jupyterlite/doc/workspaces";
import jupyterliteEditPage from "./pages/jupyterlite/edit";
import jupyterliteIndexPage from "./pages/jupyterlite/index";
import jupyterliteLabPage from "./pages/jupyterlite/lab";
import jupyterliteLabTreePage from "./pages/jupyterlite/lab/tree";
import jupyterliteLabWorkspacesPage from "./pages/jupyterlite/lab/workspaces";
import jupyterliteNotebooksPage from "./pages/jupyterlite/notebooks";
import jupyterliteReplPage from "./pages/jupyterlite/repl";
import jupyterliteTreePage from "./pages/jupyterlite/tree";
import loginPage from "./pages/login";
import notFoundPage from "./pages/not-found";

export const pages: Record<string, () => Html> = {
  "/ai-resume/": aiResumePage,
  "/dashboard/activity/": dashboardActivityPage,
  "/dashboard/apis/": dashboardApisPage,
  "/dashboard/ats-job-match/": dashboardAtsJobMatchPage,
  "/dashboard/certificate/": dashboardCertificatePage,
  "/dashboard/cli/": dashboardCliPage,
  "/dashboard/colab/": dashboardColabPage,
  "/dashboard/course/": dashboardCoursePage,
  "/dashboard/courses/": dashboardCoursesPage,
  "/dashboard/genai/": dashboardGenaiPage,
  "/dashboard/": dashboardIndexPage,
  "/dashboard/interview/": dashboardInterviewPage,
  "/dashboard/job-finder/": dashboardJobFinderPage,
  "/dashboard/jupyter/": dashboardJupyterPage,
  "/dashboard/leaderboard/": dashboardLeaderboardPage,
  "/dashboard/learn/": dashboardLearnPage,
  "/dashboard/messaging/": dashboardMessagingPage,
  "/dashboard/notes/": dashboardNotesPage,
  "/dashboard/practice/": dashboardPracticePage,
  "/dashboard/profile/": dashboardProfilePage,
  "/dashboard/python/": dashboardPythonPage,
  "/dashboard/resume/": dashboardResumePage,
  "/dashboard/tasks/": dashboardTasksPage,
  "/dashboard/tasks/dynamic/": dashboardTasksDynamicPage,
  "/dashboard/tasks/static/": dashboardTasksStaticPage,
  "/dashboard/tools/": dashboardToolsPage,
  "/dashboard/visualizer/": dashboardVisualizerPage,
  "/dashboard/voice-assistant/": dashboardVoiceAssistantPage,
  "/": indexPage,
  "/jupyterlite/consoles/": jupyterliteConsolesPage,
  "/jupyterlite/doc/tree/": jupyterliteDocTreePage,
  "/jupyterlite/doc/workspaces/": jupyterliteDocWorkspacesPage,
  "/jupyterlite/edit/": jupyterliteEditPage,
  "/jupyterlite/": jupyterliteIndexPage,
  "/jupyterlite/lab/": jupyterliteLabPage,
  "/jupyterlite/lab/tree/": jupyterliteLabTreePage,
  "/jupyterlite/lab/workspaces/": jupyterliteLabWorkspacesPage,
  "/jupyterlite/notebooks/": jupyterliteNotebooksPage,
  "/jupyterlite/repl/": jupyterliteReplPage,
  "/jupyterlite/tree/": jupyterliteTreePage,
  "/login/": loginPage,
};

export const notFound = notFoundPage;

// Pages that moved or were removed.
export const redirects: Record<string, string> = {
  "/dashboard/test/": "/dashboard/",
  "/dashboard/games/": "/dashboard/",
  "/dashboard/job-applier/": "/dashboard/cli/",
};

// Extra response headers per page.
export const pageHeaders: Record<string, Record<string, string>> = {
  // input() in the Python page pauses its worker with SharedArrayBuffer + Atomics, which needs cross-origin isolation.
  "/dashboard/python/": {
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Embedder-Policy": "require-corp",
  },
};
