import { h } from "../jsx";

// Homepage "Everything inside Vins Code": every tool in the dashboard, grouped, with the same wording the
// tool's own page uses. Items with a page link straight to it (the dashboard sends signed-out visitors to
// /login/); the multi-cloud sandbox has no page of its own, so it links to sign-up.

interface Item { name: string; text: string; href: string; tag?: string }
interface Group { kicker: string; title: string; items: Item[] }

const GROUPS: Group[] = [
  {
    kicker: "01 / Learn",
    title: "Courses and practice",
    items: [
      { name: "Courses", text: "Lessons at your own pace. Finish every lesson in a course to earn its certificate.", href: "/dashboard/courses/" },
      { name: "Learning paths", text: "Generative AI, Agentic AI and Forward Deployed Engineering, with the concepts and outcomes for each.", href: "/dashboard/learn/" },
      { name: "Practice path", text: "Step by step: Jupyter, Google Colab, Python, Gen AI, APIs, then the Code Visualizer.", href: "/dashboard/practice/" },
      { name: "Practice tasks", text: "Write programs, fix broken ones and answer quick tests.", href: "/dashboard/tasks/" },
      { name: "Notes & resources", text: "FDE Python practice notes, straight from the course's GitHub repo.", href: "/dashboard/notes/" },
      { name: "Leaderboard & certificates", text: "Every step you finish earns points. Finish a course and print its certificate as a PDF.", href: "/dashboard/leaderboard/" },
    ],
  },
  {
    kicker: "02 / Build",
    title: "Labs and the cloud",
    items: [
      { name: "Multi-cloud sandbox", text: "Sandboxes on AWS, Azure and Google Cloud, so you practise on real cloud services.", href: "/login/", tag: "AWS · Azure · GCP" },
      { name: "Jupyter", text: "JupyterLab in your browser: notebooks, cells and kernels, nothing to install.", href: "/dashboard/jupyter/" },
      { name: "Google Colab", text: "Run Python notebooks in the cloud with free GPUs and save your work to Google Drive.", href: "/dashboard/colab/" },
      { name: "Python", text: "Run Python in the browser. numpy, pandas, matplotlib, scikit-learn and more load when you import them.", href: "/dashboard/python/" },
      { name: "Code Visualizer", text: "Step through your code line by line, and step back, to see exactly what it does.", href: "/dashboard/visualizer/" },
      { name: "Gen AI Playground", text: "Chat with Vins Code AI. Your chats are saved to your account and only you can see them.", href: "/dashboard/genai/" },
      { name: "LLM API Playground", text: "Send real requests to 30 free LLM providers, see status, latency, tokens and raw JSON, then copy working code.", href: "/dashboard/apis/" },
      { name: "Vins Code CLI", text: "A full-screen AI assistant in your terminal. Sign in once with your browser, no API keys.", href: "/dashboard/cli/" },
    ],
  },
  {
    kicker: "03 / Get hired",
    title: "Career tools",
    items: [
      { name: "AI Interview", text: "An AI interviewer asks real questions for your role. Answer out loud and get a score and a model answer.", href: "/dashboard/interview/" },
      { name: "AI Resume Builder", text: "Build and polish your resume with AI.", href: "/dashboard/resume/" },
      { name: "ATS Score & Job Finder", text: "Check how your resume scores against applicant tracking systems and find matching jobs.", href: "/dashboard/ats-job-match/" },
      { name: "Job Finder", text: "Pick your resume, paste a job, and get a match score, a cover letter or a job-search plan.", href: "/dashboard/job-finder/" },
      { name: "AI Voice Assistant", text: "One tap starts a private voice session. Talk it through, and it can look at your screen when you ask.", href: "/dashboard/voice-assistant/" },
      { name: "Activity & messages", text: "Everything you've done, newest first, plus updates and notifications from Vins Code.", href: "/dashboard/activity/" },
    ],
  },
];

export const HomePlatform = () => (
  <section class="section section-dark" id="platform">
    <div class="container">
      <span class="section-kicker">Everything inside Vins Code</span>
      <h2 class="section-heading">One place to learn, build <span class="gradient-text">and get hired.</span></h2>
      <p class="section-lead">Courses, hands-on labs, a multi-cloud sandbox and AI career tools, all in one account. Sign in once and everything is ready.</p>
      <div class="platform-grid">
        {GROUPS.map((group) => (
          <div class="platform-group">
            <span class="platform-kicker">{group.kicker}</span>
            <h3>{group.title}</h3>
            <ul class="platform-list">
              {group.items.map((item) => (
                <li>
                  <a class="platform-item" href={item.href}>
                    <strong>
                      {item.name}
                      {item.tag ? <span class="platform-tag">{item.tag}</span> : null}
                    </strong>
                    <small>{item.text}</small>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  </section>
);
