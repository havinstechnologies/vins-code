import { h, Fragment } from "../jsx";

// Homepage pricing: three plans that differ only in how long you get access; every plan includes everything.
// Prices are in rupees. Longer plans also show what they come to per month and the saving against paying
// monthly, both worked out from these numbers. `href` is where the plan's button goes (sign-up for now).

interface Plan { name: string; months: number; price: number; note: string; href: string; featured?: boolean }

const PLANS: Plan[] = [
  { name: "Monthly", months: 1, price: 1999, note: "Try everything for a month.", href: "/login/" },
  { name: "Half-yearly", months: 6, price: 6999, note: "Enough time to finish a full learning path.", href: "/login/" },
  { name: "Yearly", months: 12, price: 12999, note: "A full year to learn, build and get hired.", href: "/login/", featured: true },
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

const rupees = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const period = (months: number) => (months === 1 ? "1 month" : `${months} months`);
const monthly = PLANS.find((plan) => plan.months === 1)!.price;

export const HomePricing = () => (
  <section class="section" id="pricing">
    <div class="container">
      <span class="section-kicker">Pricing</span>
      <h2 class="section-heading">Pick how long you <span class="gradient-text">want to learn.</span></h2>
      <p class="section-lead">Every plan includes everything inside Vins Code. The only difference is how long you get it for.</p>
      <div class="pricing-grid">
        {PLANS.map((plan) => {
          const save = Math.round((1 - plan.price / (plan.months * monthly)) * 100);
          return (
            <article class={plan.featured ? "pricing-card is-featured" : "pricing-card"}>
              <div class="pricing-head">
                <h3>{plan.name}</h3>
                <span class="pricing-period">{period(plan.months)}</span>
              </div>
              <p class="pricing-price">
                {rupees(plan.price)}
                <span> / {period(plan.months)}</span>
              </p>
              <p class="pricing-save">
                {plan.months > 1 ? <>About {rupees(plan.price / plan.months)} a month <strong>· save {save}%</strong></> : "One month of full access"}
              </p>
              <p class="pricing-note">{plan.note}</p>
              <ul class="pricing-list">
                {INCLUDED.map((item) => <li>{item}</li>)}
              </ul>
              <a class={plan.featured ? "button-primary pricing-cta" : "button-secondary pricing-cta"} href={plan.href}>
                Start learning <span aria-hidden="true">→</span>
              </a>
            </article>
          );
        })}
      </div>
      <p class="pricing-help">Questions about plans, payments or a group plan for your college or company? Email <a href="mailto:info@havins.in">info@havins.in</a></p>
    </div>
  </section>
);
