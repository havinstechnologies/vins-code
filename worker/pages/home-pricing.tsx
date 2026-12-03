import { h } from "../jsx";

// Homepage pricing: three plans that differ only in how long you get access; every plan includes everything.
// Set `price` (e.g. "₹499") when it's decided; until then the card says "Price coming soon".
// `href` is where the plan's button goes (sign-up for now).

interface Plan { name: string; period: string; price: string | null; note: string; href: string; featured?: boolean }

const PLANS: Plan[] = [
  { name: "Monthly", period: "1 month", price: null, note: "Try everything for a month.", href: "/login/" },
  { name: "Half-yearly", period: "6 months", price: null, note: "Enough time to finish a full learning path.", href: "/login/" },
  { name: "Yearly", period: "12 months", price: null, note: "A full year to learn, build and get hired.", href: "/login/", featured: true },
];

const INCLUDED = [
  "All courses, learning paths and certificates",
  "Practice path, practice tasks and the leaderboard",
  "Multi-cloud sandbox on AWS, Azure and Google Cloud",
  "Jupyter with the AI helper, Google Colab, Python and the Code Visualizer",
  "Built-in AI models, model fight and AI tasks",
  "All the AI servers: 30 LLM providers in one playground",
  "AI mock interview, AI resume builder, ATS check and job finder",
];

export const HomePricing = () => (
  <section class="section" id="pricing">
    <div class="container">
      <span class="section-kicker">Pricing</span>
      <h2 class="section-heading">Pick how long you <span class="gradient-text">want to learn.</span></h2>
      <p class="section-lead">Every plan includes everything inside Vins Code. The only difference is how long you get it for.</p>
      <div class="pricing-grid">
        {PLANS.map((plan) => (
          <article class={plan.featured ? "pricing-card is-featured" : "pricing-card"}>
            <div class="pricing-head">
              <h3>{plan.name}</h3>
              <span class="pricing-period">{plan.period}</span>
            </div>
            {plan.price ? (
              <p class="pricing-price">
                {plan.price}
                <span> / {plan.period}</span>
              </p>
            ) : (
              <p class="pricing-price is-soon">Price coming soon</p>
            )}
            <p class="pricing-note">{plan.note}</p>
            <ul class="pricing-list">
              {INCLUDED.map((item) => <li>{item}</li>)}
            </ul>
            <a class={plan.featured ? "button-primary pricing-cta" : "button-secondary pricing-cta"} href={plan.href}>
              Start learning <span aria-hidden="true">→</span>
            </a>
          </article>
        ))}
      </div>
    </div>
  </section>
);
