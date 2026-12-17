import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BadgeCheck, Handshake, HeartHandshake, ShieldCheck, Wallet, Users, Sparkles } from "lucide-react";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/earn-with-humanlink")({
  head: () => ({
    meta: [
      { title: "Earn & Empower Partner Program — HumanLink" },
      { name: "description", content: "Become a HumanLink Sales Partner. Help suitable people and organisations discover HumanLink and earn commission on verified first subscription payments." },
      { property: "og:title", content: "HumanLink Earn & Empower" },
      { property: "og:description", content: "Earn by connecting people with the right HumanLink services. No joining fee. No recruitment rewards." },
      { property: "og:url", content: "https://www.humanlink.in/earn-with-humanlink" },
    ],
    links: [{ rel: "canonical", href: "https://www.humanlink.in/earn-with-humanlink" }],
  }),
  component: EarnWithHumanLink,
});

const steps = [
  ["Apply", "Create a HumanLink account and submit your free partner application."],
  ["Get approved", "Our partner team reviews applications before issuing an active referral link."],
  ["Connect customers", "Introduce HumanLink plans to suitable individuals, NGOs and businesses."],
  ["Earn commission", "Receive 20% of the first eligible verified subscription payment, subject to the programme rules."],
];

function EarnWithHumanLink() {
  return <div className="min-h-screen bg-background">
    <Navbar />
    <main className="mx-auto max-w-7xl space-y-16 px-4 pb-20 pt-10 md:px-6 md:pt-16">
      <section className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-[#101d38] via-[#174c70] to-[#078b7b] px-6 py-12 text-white shadow-soft md:px-14 md:py-16">
        <div className="absolute -right-20 -top-24 h-80 w-80 rounded-full bg-cyan-300/20 blur-3xl" />
        <div className="absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-violet-400/20 blur-3xl" />
        <div className="relative max-w-3xl">
          <Badge className="border-white/20 bg-white/10 text-white hover:bg-white/10"><Sparkles className="mr-1 h-3 w-3" /> HumanLink Earn & Empower</Badge>
          <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight md:text-6xl">Your network can create impact — and income.</h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-white/80 md:text-lg">Become a HumanLink Sales Partner. Help the right people discover useful subscriptions, grow a community platform and earn commission when a new customer makes a verified eligible payment.</p>
          <div className="mt-7 flex flex-wrap gap-3"><Button asChild size="lg" className="rounded-xl bg-white text-slate-900 hover:bg-white/90"><Link to="/auth" search={{ next: "partner" }}>Apply for free <ArrowRight className="ml-2 h-4 w-4" /></Link></Button><Button asChild size="lg" variant="outline" className="rounded-xl border-white/30 bg-white/5 text-white hover:bg-white/10"><Link to="/pricing">View customer plans</Link></Button></div>
          <div className="mt-7 flex flex-wrap gap-2 text-xs font-semibold"><span className="rounded-full bg-white/10 px-3 py-2">No joining fee</span><span className="rounded-full bg-white/10 px-3 py-2">No stock or inventory</span><span className="rounded-full bg-white/10 px-3 py-2">No recruitment commission</span></div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {([
          { icon: Users, title: "For people", body: "Students, professionals, freelancers and community members who want a flexible, independent sales opportunity.", gradient: "from-sky-500/15 to-blue-500/5" },
          { icon: HeartHandshake, title: "For organisations", body: "Introduce suitable NGOs, community groups and local businesses to relevant HumanLink services.", gradient: "from-emerald-500/15 to-teal-500/5" },
          { icon: Wallet, title: "For partners", body: "Track referral activity, verified sales, commissions, payout requests and payment history.", gradient: "from-amber-500/20 to-orange-500/5" },
        ] as const).map((item) => <article key={item.title} className={`rounded-3xl border bg-gradient-to-br ${item.gradient} p-6`}><item.icon className="h-7 w-7 text-primary" /><h2 className="mt-4 text-xl font-semibold">{item.title}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p></article>)}
      </section>

      <section className="space-y-6">
        <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Simple process</p><h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">How the partner programme works</h2></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{steps.map(([title, body], i) => <article key={title} className="rounded-2xl border bg-card p-5 shadow-soft"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span><h3 className="mt-4 font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p></article>)}</div>
      </section>

      <section className="rounded-3xl border bg-card p-6 shadow-soft md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Illustrative commission</p><h2 className="mt-2 text-2xl font-bold">Earn on real customer subscriptions</h2></div><Badge variant="secondary">20% first eligible payment</Badge></div>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {[["₹599","Pro subscription","₹119.80 illustrative commission"],["₹299","NGO subscription","₹59.80 illustrative commission"],["Business plans","Eligible business subscriptions","20% of first verified payment"]].map(([price,title,commission]) => <div key={title} className="rounded-2xl bg-muted/50 p-5"><p className="text-sm text-muted-foreground">{title}</p><p className="mt-2 text-2xl font-bold">{price}</p><p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">{commission}</p></div>)}
        </div>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">Figures are examples based on current proposed plan prices. Commission is calculated from the actual eligible captured payment, not a displayed price. It applies once per referred customer, is held for 7 days and requires admin approval before payout. Taxes, payment fees, refunds and chargebacks may affect amounts.</p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-3xl border bg-gradient-to-br from-primary/10 via-card to-emerald-500/10 p-7">
          <ShieldCheck className="h-8 w-8 text-primary" /><h2 className="mt-4 text-2xl font-bold">A fair and transparent programme</h2>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-muted-foreground">{["Free to apply; no mandatory package purchase.","Commission is paid only for genuine, verified customer payments.","No rewards for recruiting or signing up other partners.","Customers can always subscribe directly and choose freely.","No guaranteed income, guaranteed customers or guaranteed help outcomes.","Refunds, chargebacks, fraud or policy breaches can reverse commission."].map(x => <li key={x} className="flex gap-2"><BadgeCheck className="mt-1 h-4 w-4 shrink-0 text-emerald-600" />{x}</li>)}</ul>
        </div>
        <div className="rounded-3xl border bg-card p-7"><Handshake className="h-8 w-8 text-primary" /><h2 className="mt-4 text-2xl font-bold">Who is a good fit?</h2><p className="mt-3 text-sm leading-6 text-muted-foreground">People who communicate clearly, understand the product, respect customer choice and can build genuine relationships. Partners are independent promoters and are not employees or authorised to make promises on HumanLink's behalf.</p><div className="mt-6 rounded-2xl bg-muted/50 p-4"><p className="font-semibold">Example</p><p className="mt-2 text-sm leading-6 text-muted-foreground">A community member explains the NGO plan to a suitable organisation. The organisation reviews the plan, subscribes directly and pays successfully. The partner dashboard records the verified first-payment commission.</p></div><Button asChild className="mt-6 rounded-xl"><Link to="/auth" search={{ next: "partner" }}>Start your application <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div>
      </section>

      <section className="mx-auto max-w-3xl text-center"><h2 className="text-3xl font-bold">Want to grow with HumanLink?</h2><p className="mt-3 text-muted-foreground">Start with a free application. Once approved, your partner dashboard will guide you through sharing your referral link and tracking genuine sales.</p><Button asChild size="lg" className="mt-6 rounded-xl"><Link to="/auth" search={{ next: "partner" }}>Join the partner programme <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></section>
    </main>
    <Footer />
  </div>;
}
