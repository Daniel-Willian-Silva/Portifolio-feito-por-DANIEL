// ============================================================================
//  PORTFÓLIO DO DANIEL — TELA PRINCIPAL (App.tsx)
//  Aqui fica toda a interface: hero, sobre, projetos, habilidades, contato,
//  temas (preto/branco), idiomas, estudo de caso, currículo e o
//  painel de modificação escondido. LINKS ficam em src/dados/links.ts (edite lá).
//  Textos e traduções ficam em src/dados/conteudo.ts. Galáxia e buraco negro 3D
//  ficam em src/efeitos-3d/galaxia-e-buraco-negro.tsx. Cores e letras 3D ficam em src/estilos/tema.css.
// ============================================================================
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import gsap from "gsap";
import {
Award,
Briefcase,
Check,
ChevronRight,
Copy,
Download,
ExternalLink,
Eye,
FileText,
Github,
GraduationCap,
Home,
Languages,
Linkedin,
Lock,
Mail,
MapPin,
RotateCcw,
Save,
Send,
Sparkles,
User,
Wrench,
X,
} from "lucide-react";
import { api } from "./painel/cliente-api";
import { contentData } from "./dados/conteudo";
import { BlackHole, GalaxyBackground, type ThemeName } from "./efeitos-3d/galaxia-e-buraco-negro";
// Foto, currículo e TODOS os links vêm de src/dados/links.ts (arquivo comentado).
import { LINKS, aboutPhotoDarkUrl, aboutPhotoUrl, photoUrl, resumeUrl } from "./dados/links";

// Limites dos campos do painel de modificação (tamanho máximo de cada texto).
const FIELDS = {
  setupPassword: { password: { minLength: 6, maxLength: 128, required: true } },
  saveContent: { content: {
    name: { maxLength: 80 }, email: { maxLength: 120 }, location: { maxLength: 120 },
    topline: { maxLength: 160 }, availability: { maxLength: 160 },
    description: { maxLength: 300 }, about: { maxLength: 4000 },
  } },
};
// Visualizador do currículo: mostra o PDF dentro da janelinha do site.
function PdfViewer({ src, ariaLabel }: { src: string; ariaLabel: string }) {
  return (
    <iframe src={src} title={ariaLabel} className="h-[70vh] w-full rounded-2xl border-0 bg-white" />
  );
}

type View = "home" | "about" | "projects" | "skills" | "contact";
// Textos que o Daniel pode alterar pelo painel (sobrescrevem o padrão).
type Overrides = {
  name?: string; email?: string; location?: string; topline?: string;
  availability?: string; description?: string; about?: string;
  projects?: Record<string, string>;
};

// Dados fixos do perfil. E-mail, LinkedIn e GitHub vêm de src/dados/links.ts.
const PROFILE = {
  name: "Daniel William",
  firstName: "DANIEL",
  lastName: "WILLIAM",
  location: "Paulista, Pernambuco, Brasil",
  email: LINKS.email,
  linkedin: LINKS.linkedin,
  github: LINKS.github,
};

// Somente estes dois temas: preto e branco (nada de roxo).
const THEMES: ThemeName[] = ["black", "white"];

// Animações de entrada (GSAP): elementos sobem suaves; letras do nome giram em 3D.
function useGsapIn(deps: unknown[]) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".gs-in",
        { y: 22 },
        { y: 0, duration: 0.7, stagger: 0.06, ease: "power3.out", overwrite: true, clearProps: "transform" },
      );
      gsap.fromTo(
        ".hero-letter",
        { y: 34, rotateX: -55 },
        {
          y: 0,
          rotateX: 0,
          duration: 0.9,
          stagger: 0.045,
          ease: "back.out(1.6)",
          overwrite: true,
        },
      );
    });
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

// Card que inclina em 3D seguindo o mouse (efeito premium dos projetos).
function TiltCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      className={className}
      style={{ transformStyle: "preserve-3d", willChange: "transform" }}
      onMouseMove={(e) => {
        const el = ref.current;
        if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        gsap.to(el, {
          rotateY: px * 7,
          rotateX: -py * 7,
          y: -4,
          duration: 0.45,
          ease: "power2.out",
          transformPerspective: 900,
        });
      }}
      onMouseLeave={() => {
        if (ref.current)
          gsap.to(ref.current, { rotateX: 0, rotateY: 0, y: 0, duration: 0.6, ease: "elastic.out(1, 0.55)" });
      }}
    >
      {children}
    </div>
  );
}

// Componente principal: guarda tema, idioma, página atual e painel aberto.
export function App() {
  const queryClient = useQueryClient();
  // Tema salvo de visitas antigas: só "white" é aproveitado; qualquer outro
  // valor (inclusive o antigo tema laranja, já removido) cai para o preto.
  const [theme, setTheme] = useState<ThemeName>(() =>
    localStorage.getItem("dw-theme") === "white" ? "white" : "black",
  );
  const [lang, setLang] = useState<string>(() => localStorage.getItem("dw-lang") || "pt-BR");
  const [view, setView] = useState<View>("home");
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [certFilter, setCertFilter] = useState("all");
  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState<Overrides | null>(null);

  const stateQuery = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const saved: Overrides = stateQuery.data?.content ?? {};
  const overrides: Overrides = draft ?? saved;

  const ui = contentData.ui[lang] ?? contentData.ui["pt-BR"];
  const projects: any[] = contentData.projects;
  const certificates: any[] = contentData.certificates;

  const name = overrides.name || PROFILE.name;
  const email = overrides.email || PROFILE.email;
  const location = overrides.location || PROFILE.location;
  const topline = overrides.topline || ui.hero.topline;
  const availability = overrides.availability || ui.hero.availability;
  const description =
    overrides.description || `${ui.hero.descriptionTop} ${ui.hero.descriptionBottom}`;
  const aboutParagraphs: string[] = overrides.about
    ? overrides.about.split(/\n\s*\n/).filter(Boolean)
    : ui.about.paragraphs;

  useEffect(() => {
    localStorage.setItem("dw-theme", theme);
  }, [theme]);
  // Pré-carrega as duas fotos do "Sobre" (branca e escura com luz laranja)
  // para a troca de tema ser imediata, sem piscar nem esperar carregar.
  useEffect(() => {
    [aboutPhotoUrl, aboutPhotoDarkUrl].forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);
  useEffect(() => {
    localStorage.setItem("dw-lang", lang);
    document.documentElement.lang = lang;
    document.title = ui.metaTitle;
  }, [lang, ui.metaTitle]);

  useGsapIn([view, lang]);

  // Ticker marquee
  const tickerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!tickerRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tween = gsap.to(tickerRef.current, {
      xPercent: -50,
      duration: 26,
      ease: "none",
      repeat: -1,
    });
    return () => {
      tween.kill();
    };
  }, [view, lang]);

  const go = (v: View) => {
    setView(v);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  const navItems: Array<{ view: View; label: string; icon: ReactNode }> = [
    { view: "home", label: ui.extra.home, icon: <Home size={19} /> },
    { view: "about", label: ui.nav.about, icon: <User size={19} /> },
    { view: "projects", label: ui.nav.work, icon: <Briefcase size={19} /> },
    { view: "skills", label: ui.extra.skills, icon: <Wrench size={19} /> },
    { view: "contact", label: ui.nav.contact, icon: <Mail size={19} /> },
  ];

  const themeLabel = (t: ThemeName) =>
    t === "black" ? ui.extra.themeBlack : ui.extra.themeWhite;
  const holeLabel = theme === "black" ? ui.extra.blackHole : ui.extra.whiteHole;

  const themeSwitcher = (compact = false) => (
    <div className="flex items-center gap-1.5" role="group" aria-label={ui.nav.themeLabel}>
      {THEMES.map((t) => (
        <button
          key={t}
          type="button"
          aria-label={`${ui.nav.themeLabel}: ${themeLabel(t)}`}
          aria-pressed={theme === t}
          onClick={() => setTheme(t)}
          className={`flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-semibold transition ${
            theme === t
              ? "border-[var(--accent)] text-[var(--accent)]"
              : "hairline text-[var(--dim)] hover:text-[var(--text)]"
          }`}
          style={{ minHeight: 36 }}
        >
          <span
            aria-hidden="true"
            className="inline-block h-3.5 w-3.5 rounded-full border border-black/25"
            style={{
              background:
                t === "black"
                  ? "radial-gradient(circle at 35% 35%, #3a352f, #050505 70%)"
                  : "radial-gradient(circle at 35% 35%, #ffffff, #d8d8d5 78%)",
            }}
          />
          {!compact && themeLabel(t)}
        </button>
      ))}
    </div>
  );

  const languageSelect = (
    <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--dim)]">
      <Languages size={16} aria-hidden="true" />
      <span className="sr-only">{ui.nav.languageLabel}</span>
      <select
        aria-label={ui.nav.languageLabel}
        value={lang}
        onChange={(e) => setLang(e.target.value)}
        className="glass rounded-full px-2 py-1 text-xs font-bold text-[var(--text)]"
        style={{ minHeight: 36 }}
      >
        {contentData.languages.map((l: any) => (
          <option key={l.code} value={l.code}>
            {l.short} · {l.label}
          </option>
        ))}
      </select>
    </label>
  );

  const projectCard = (p: any, index: number) => {
    const item = ui.items[p.id];
    const desc = overrides.projects?.[p.id] || item.description;
    return (
      <TiltCard key={p.id} className="gs-in">
        <article className="glass flex h-full flex-col rounded-[var(--radius)] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <span className="font-display text-sm font-bold text-[var(--accent)]">{p.number}</span>
            <span className="text-[11px] font-bold tracking-[0.14em] text-[var(--dim)]">
              {item.category}
            </span>
          </div>
          <h3 className="font-display mt-4 text-xl font-bold leading-snug text-[var(--text)]">
            {p.name}
          </h3>
          <p className="mt-1 font-semibold text-[var(--accent)]">{item.title}</p>
          <p className="mt-3 flex-1 text-[15px] leading-relaxed text-[var(--dim)]">{desc}</p>
          <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={ui.extra.stackLabel}>
            {p.stack.map((s: string) => (
              <li
                key={s}
                className="hairline rounded-full border px-2.5 py-1 text-[11px] font-bold text-[var(--text)]"
              >
                {s}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setSelectedProject(p.id)}
            aria-label={`${ui.extra.details}: ${p.name}`}
            className="mt-5 inline-flex items-center gap-1 self-start rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] transition hover:brightness-110"
            style={{ minHeight: 40 }}
          >
            {ui.extra.details}
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          <span className="sr-only">{index + 1}</span>
        </article>
      </TiltCard>
    );
  };

  const sectionHeading = (label: string, top: string, accent: string) => (
    <div className="gs-in">
      <p className="text-xs font-extrabold tracking-[0.28em] text-[var(--accent)]">{label}</p>
      <h2 className="font-display letters-3d-soft mt-3 text-3xl font-extrabold leading-tight sm:text-5xl">
        {top} <span className="text-[var(--accent)]" style={{ textShadow: "none" }}>{accent}</span>
      </h2>
    </div>
  );

  const resumeCard = (
    <div className="glass gs-in flex flex-col gap-4 rounded-[var(--radius)] p-5 sm:flex-row sm:items-center sm:p-6">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--on-accent)]">
          <FileText size={22} aria-hidden="true" />
        </span>
        <div>
          <p className="font-display font-bold text-[var(--text)]">{ui.contact.resumeCardTitle}</p>
          <p className="text-sm text-[var(--dim)]">{ui.contact.resumeCardSub}</p>
        </div>
      </div>
      <div className="flex gap-2 sm:ml-auto">
        <button
          type="button"
          onClick={() => setResumeOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] hover:brightness-110"
          style={{ minHeight: 42 }}
        >
          <Eye size={16} aria-hidden="true" /> {ui.contact.viewResume}
        </button>
        <a
          href={resumeUrl}
          download="Curriculo_Daniel_William.pdf"
          className="hairline inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold text-[var(--text)]"
          style={{ minHeight: 42 }}
        >
          <Download size={16} aria-hidden="true" /> {ui.contact.downloadResume}
        </a>
      </div>
    </div>
  );

  const heroName = (overrides.name || `${PROFILE.firstName} ${PROFILE.lastName}`).toUpperCase();
  const heroLines = heroName.split(" ");

  // ===== Página inicial: nome gigante 3D, buraco negro/branco, foto, links =====
  const homeView = (
    <>
      <section className="relative grid items-center gap-4 pt-[5.5rem] lg:min-h-[92svh] lg:grid-cols-[1.05fr_0.95fr] lg:pt-16">
        <div className="readable relative z-10">
          <div className="gs-in flex items-center gap-3">
            <img
              src={photoUrl}
              alt={ui.about.photoAlt}
              className="h-14 w-14 rounded-full border-2 border-[var(--accent)] object-cover object-top lg:hidden"
            />
          <p className="hairline inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-extrabold tracking-[0.18em] text-[var(--text)]">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
            {availability}
          </p>
          </div>
          <p className="gs-in mt-6 text-xs font-extrabold tracking-[0.3em] text-[var(--accent)]">
            {topline}
          </p>
          <h1
            className="font-display mt-3 font-black leading-[0.98]"
            style={{ perspective: 800, fontSize: "clamp(2.35rem, 10vw, 5.6rem)" }}
            aria-label={name}
          >
            {heroLines.map((line, li) => (
              <span key={li} className="block" aria-hidden="true">
                {line.split("").map((ch, i) => (
                  <span key={i} className="hero-letter letters-3d inline-block">
                    {ch}
                  </span>
                ))}
              </span>
            ))}
          </h1>
          <p className="gs-in font-display mt-5 text-sm font-bold tracking-[0.22em] text-[var(--text)] sm:text-base">
            {ui.hero.role}
          </p>
          <p className="gs-in mt-4 max-w-xl text-base leading-relaxed text-[var(--dim)] sm:text-lg">
            {description}
          </p>
          <div className="gs-in mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => go("projects")}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)] shadow-[0_14px_34px_var(--glow)] transition hover:brightness-110"
              style={{ minHeight: 48 }}
            >
              <Briefcase size={18} aria-hidden="true" /> {ui.extra.seeProjects}
            </button>
            <button
              type="button"
              onClick={() => go("contact")}
              className="glass inline-flex items-center gap-2 rounded-full px-6 py-3 font-bold text-[var(--text)]"
              style={{ minHeight: 48 }}
            >
              <Mail size={18} aria-hidden="true" /> {ui.hero.letsTalk}
            </button>
            <button
              type="button"
              onClick={() => setResumeOpen(true)}
              className="hairline inline-flex items-center gap-2 rounded-full border px-5 py-3 font-bold text-[var(--text)]"
              style={{ minHeight: 48 }}
            >
              <FileText size={18} aria-hidden="true" /> {ui.nav.resume}
            </button>
          </div>
          <div className="gs-in mt-7 flex flex-wrap items-center gap-4 text-sm font-semibold text-[var(--dim)]">
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={16} aria-hidden="true" /> {location}
            </span>
            <a
              href={PROFILE.github}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--text)] underline-offset-4 hover:underline"
              style={{ minHeight: 36 }}
            >
              <Github size={16} aria-hidden="true" /> GitHub
            </a>
            <a
              href={PROFILE.linkedin}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--text)] underline-offset-4 hover:underline"
              style={{ minHeight: 36 }}
            >
              <Linkedin size={16} aria-hidden="true" /> LinkedIn
            </a>
          </div>
        </div>

        {/* No celular/tablet fica no fluxo da página (nunca vazando para fora
            da tela, para o buraco não ser cortado); no computador, coluna da direita. */}
        <div className="gs-in pointer-events-auto relative mx-auto mt-2 aspect-square w-full max-w-[340px] sm:max-w-[420px] lg:mt-0 lg:w-full lg:max-w-[560px]">
          <BlackHole theme={theme} label={holeLabel} />
          <img
            src={photoUrl}
            alt={ui.about.photoAlt}
            className="absolute bottom-[4%] left-[2%] hidden h-32 w-32 rounded-full border-2 border-[var(--accent)] object-cover object-top shadow-[0_16px_40px_rgba(0,0,0,0.45)] lg:block"
          />
          <p className="absolute bottom-0 right-24 hidden text-[10px] font-extrabold tracking-[0.22em] text-[var(--dim)] lg:right-1 lg:block">
            {ui.extra.dragHint}
          </p>
        </div>
      </section>

      {/* Faixa marquee em largura total: left-1/2 + -translate-x-1/2 com
          w-[100dvw] faz a linha encostar nos dois lados da tela, mesmo
          dentro do contêiner central com margem. */}
      <div
        className="hairline relative left-1/2 mt-10 w-[100dvw] -translate-x-1/2 overflow-hidden border-y py-3"
        aria-hidden="true"
      >
        <div ref={tickerRef} className="flex w-max gap-10 whitespace-nowrap">
          {[0, 1].map((half) => (
            <span key={half} className="flex gap-10">
              {[...ui.about.ticker, ...ui.about.ticker].map((t: string, i: number) => (
                <span
                  key={i}
                  className="font-display text-sm font-bold tracking-[0.2em] text-[var(--dim)]"
                >
                  {t} <span className="text-[var(--accent)]">✦</span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <section className="relative mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          {sectionHeading(ui.hero.selectedPortfolio, ui.extra.featured, "")}
          <button
            type="button"
            onClick={() => go("projects")}
            className="gs-in inline-flex items-center gap-1 font-bold text-[var(--accent)]"
            style={{ minHeight: 40 }}
          >
            {ui.extra.seeAll} <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {projects.slice(0, 3).map((p, i) => projectCard(p, i))}
        </div>
      </section>

      <section className="relative mt-16 grid gap-5 sm:grid-cols-3">
        {ui.about.stats.map((s: any) => (
          <div key={s.tag} className="glass gs-in rounded-[var(--radius)] p-6">
            <p className="text-[11px] font-extrabold tracking-[0.2em] text-[var(--accent)]">{s.tag}</p>
            <p className="font-display letters-3d-soft mt-3 text-4xl font-extrabold text-[var(--text)]">
              {s.value}
              <span className="text-[var(--accent)]">{s.symbol}</span>
            </p>
            <p className="mt-2 font-semibold text-[var(--dim)]">{s.label}</p>
          </div>
        ))}
      </section>
    </>
  );

  // ===== Página "Sobre": história, jornada, formação e foto =====
  const aboutView = (
    <section className="relative pt-24 lg:pt-28">
      {sectionHeading(ui.about.sectionLabel, ui.about.headingTop, ui.about.headingMuted)}
      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[0.85fr_1.15fr]">
        <figure className="gs-in relative mx-auto w-full max-w-md">
          {/* Só aqui (seção Sobre) a foto muda com o tema: tema branco =
              fundo branco; tema preto = fundo escuro com luzinha laranja
              atrás dele (ideia do Daniel). Hero/contato não mudam. */}
          <img
            src={theme === "white" ? aboutPhotoUrl : aboutPhotoDarkUrl}
            alt={ui.about.photoAlt}
            className="aspect-[4/5] w-full rounded-[calc(var(--radius)*1.4)] border border-[var(--border)] object-cover object-top shadow-[0_30px_70px_rgba(0,0,0,0.4)]"
          />
          {/* Legenda da foto: cargo em texto reto, sem selo/pílula e sem
              quebrar de linha (pedido do Daniel). No celular os dois textos
              empilham para cada um caber inteiro numa linha só; em telas
              maiores voltam a ficar lado a lado. */}
          <figcaption className="glass absolute inset-x-4 bottom-4 flex flex-col items-start gap-1 rounded-2xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <span className="whitespace-nowrap text-[10px] font-extrabold tracking-[0.14em] text-[var(--text)]">
              {ui.about.photoCaption}
            </span>
            <span className="whitespace-nowrap text-[10px] font-extrabold tracking-[0.1em] text-[var(--accent)]">
              {ui.about.photoBadge}
            </span>
          </figcaption>
        </figure>
        <div>
          {aboutParagraphs.map((p, i) => (
            <p key={i} className="gs-in mb-5 text-lg leading-relaxed text-[var(--dim)]">
              {p}
            </p>
          ))}
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {ui.about.stats.map((s: any) => (
              <div key={s.tag} className="glass gs-in rounded-[var(--radius)] p-5">
                <p className="text-[10px] font-extrabold tracking-[0.18em] text-[var(--accent)]">{s.tag}</p>
                <p className="font-display mt-2 text-3xl font-extrabold text-[var(--text)]">
                  {s.value}
                  <span className="text-[var(--accent)]">{s.symbol}</span>
                </p>
                <p className="mt-1 text-sm font-semibold text-[var(--dim)]">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-16">
        {sectionHeading(ui.journey.sectionLabel, ui.journey.headingTop, ui.journey.headingMuted)}
        <p className="gs-in mt-4 max-w-2xl text-lg text-[var(--dim)]">{ui.journey.copy}</p>
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <article className="glass gs-in rounded-[var(--radius)] p-6 sm:p-8">
            <p className="inline-flex items-center gap-2 text-[11px] font-extrabold tracking-[0.2em] text-[var(--accent)]">
              <Briefcase size={15} aria-hidden="true" /> {ui.journey.experienceTag}
            </p>
            <h3 className="font-display mt-3 text-2xl font-bold text-[var(--text)]">
              {ui.journey.experienceTitle}
            </h3>
            <p className="mt-1 font-bold text-[var(--accent)]">{ui.journey.experienceOrg}</p>
            <ul className="mt-5 space-y-3">
              {ui.journey.experiencePoints.map((point: string) => (
                <li key={point} className="flex gap-3 leading-relaxed text-[var(--dim)]">
                  <Check size={18} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
          </article>
          <article className="glass gs-in rounded-[var(--radius)] p-6 sm:p-8">
            <p className="inline-flex items-center gap-2 text-[11px] font-extrabold tracking-[0.2em] text-[var(--accent)]">
              <GraduationCap size={16} aria-hidden="true" /> {ui.journey.educationTag}
            </p>
            <h3 className="font-display mt-3 text-2xl font-bold text-[var(--text)]">
              {ui.journey.educationTitle}
            </h3>
            <p className="mt-1 font-bold text-[var(--accent)]">{ui.journey.educationOrg}</p>
            <p className="hairline mt-4 inline-block rounded-full border px-3 py-1 text-xs font-extrabold tracking-wider text-[var(--text)]">
              {ui.journey.educationDate}
            </p>
            <p className="mt-5 leading-relaxed text-[var(--dim)]">{ui.journey.educationDesc}</p>
          </article>
        </div>
        <div className="mt-6">{resumeCard}</div>
      </div>
    </section>
  );

  // ===== Página "Projetos": os 6 projetos do portfólio, com estudo de caso =====
  const projectsView = (
    <section className="relative pt-24 lg:pt-28">
      {sectionHeading(ui.projects.sectionLabel, ui.projects.heading.trim(), ui.projects.headingAccent)}
      <p className="gs-in mt-4 max-w-2xl text-lg text-[var(--dim)]">{ui.projects.subheading}</p>
      <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {projects.map((p, i) => projectCard(p, i))}
      </div>
      <div className="gs-in mt-10 text-center">
        <a
          href={PROFILE.github}
          target="_blank"
          rel="noreferrer"
          className="glass inline-flex items-center gap-2 rounded-full px-6 py-3 font-bold text-[var(--text)]"
          style={{ minHeight: 48 }}
        >
          <Github size={18} aria-hidden="true" /> {ui.projects.allRepos}
          <ExternalLink size={15} aria-hidden="true" />
        </a>
      </div>
    </section>
  );

  const visibleCerts = certificates.filter(
    (c) => certFilter === "all" || c.category === certFilter,
  );

  // ===== Página "Habilidades": stack, idiomas e os 7 certificados =====
  const skillsView = (
    <section className="relative pt-24 lg:pt-28">
      {sectionHeading(ui.skills.sectionLabel, ui.skills.headingTop, ui.skills.headingMuted)}
      <p className="gs-in mt-4 max-w-2xl text-lg text-[var(--dim)]">{ui.skills.copy}</p>
      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {ui.skills.groups.map((g: any) => (
          <TiltCard key={g.number} className="gs-in">
            <article className="glass h-full rounded-[var(--radius)] p-6 sm:p-7">
              <span className="font-display text-sm font-bold text-[var(--accent)]">{g.number}</span>
              <h3 className="font-display mt-3 text-xl font-bold text-[var(--text)]">{g.name}</h3>
              <p className="mt-1 text-[11px] font-extrabold tracking-[0.18em] text-[var(--dim)]">
                {g.subtitle}
              </p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {g.items.map((item: string) => (
                  <li
                    key={item}
                    className="hairline rounded-full border px-3 py-1.5 text-sm font-bold text-[var(--text)]"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          </TiltCard>
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <article className="glass gs-in rounded-[var(--radius)] p-6 sm:p-7">
          <h3 className="font-display inline-flex items-center gap-2 text-lg font-bold text-[var(--text)]">
            <Sparkles size={18} className="text-[var(--accent)]" aria-hidden="true" />
            {ui.skills.competenciesTitle}
          </h3>
          <ul className="mt-5 flex flex-wrap gap-2">
            {ui.skills.competencies.map((c: string) => (
              <li
                key={c}
                className="rounded-full bg-[var(--accent)]/15 px-3 py-1.5 text-sm font-bold text-[var(--text)]"
              >
                {c}
              </li>
            ))}
          </ul>
          <h4 className="mt-7 font-bold text-[var(--text)]">{ui.skills.officeTitle}</h4>
          <ul className="mt-3 flex flex-wrap gap-2">
            {ui.skills.officeItems.map((o: string) => (
              <li key={o} className="hairline rounded-full border px-3 py-1.5 text-sm font-semibold text-[var(--dim)]">
                {o}
              </li>
            ))}
          </ul>
        </article>
        <article className="glass gs-in rounded-[var(--radius)] p-6 sm:p-7">
          <h3 className="font-display inline-flex items-center gap-2 text-lg font-bold text-[var(--text)]">
            <Languages size={18} className="text-[var(--accent)]" aria-hidden="true" />
            {ui.skills.languagesTitle}
          </h3>
          <ul className="mt-5 divide-y divide-[var(--border)]">
            {ui.skills.spokenLanguages.map((l: any) => (
              <li key={l.name} className="flex items-center justify-between py-3.5">
                <span className="font-bold text-[var(--text)]">{l.name}</span>
                <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-extrabold text-[var(--on-accent)]">
                  {l.level}
                </span>
              </li>
            ))}
          </ul>
        </article>
      </div>

      <div className="mt-16">
        {sectionHeading(ui.certificates.sectionLabel, ui.certificates.headingTop.trim(), ui.certificates.headingAccent)}
        <p className="gs-in mt-4 max-w-2xl text-lg text-[var(--dim)]">{ui.certificates.copy}</p>
        <div
          className="gs-in mt-7 flex flex-wrap gap-2"
          role="group"
          aria-label={ui.extra.certFilter}
        >
          {Object.entries(ui.certificates.categories).map(([key, label]: [string, any]) => (
            <button
              key={key}
              type="button"
              aria-pressed={certFilter === key}
              onClick={() => setCertFilter(key)}
              className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                certFilter === key
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "glass text-[var(--dim)] hover:text-[var(--text)]"
              }`}
              style={{ minHeight: 40 }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-7 grid gap-4 md:grid-cols-2">
          {visibleCerts.map((c) => (
            <article key={c.id} className="glass gs-in flex gap-4 rounded-[var(--radius)] p-5 sm:p-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)]/15 text-[var(--accent)]">
                <Award size={21} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="font-display font-bold leading-snug text-[var(--text)]">{c.title}</h3>
                <p className="mt-1 font-semibold text-[var(--dim)]">{c.institution}</p>
                <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-[var(--dim)]">
                  <span>
                    {ui.certificates.completedAt}: {ui.certificates.dates[c.dateKey]}
                  </span>
                  {c.hours && (
                    <span>
                      {ui.certificates.workload}: {c.hours}
                    </span>
                  )}
                </p>
                {c.association === "upinfor" && (
                  <p className="mt-2 text-xs font-bold text-[var(--accent)]">
                    {ui.certificates.linkedUpinfor}
                  </p>
                )}
                {/* Link do certificado: definido em src/dados/links.ts (certificates).
                    Vazio = botão não aparece. */}
                {LINKS.certificates[c.id] && (
                  <a
                    href={LINKS.certificates[c.id]}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--accent)] hover:brightness-110"
                    style={{ minHeight: 36 }}
                  >
                    <ExternalLink size={15} aria-hidden="true" /> Ver certificado
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );

  // ===== Página "Contato": e-mail (enviar/copiar), LinkedIn e GitHub =====
  const contactView = (
    <section className="relative pt-24 lg:pt-28">
      {sectionHeading(ui.contact.sectionLabel, ui.contact.headingTop, ui.contact.headingAccent)}
      <p className="gs-in hairline mt-6 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-extrabold tracking-[0.18em] text-[var(--text)]">
        <span className="h-2 w-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
        {ui.contact.availability}
      </p>
      <p className="gs-in mt-5 text-sm font-extrabold tracking-[0.24em] text-[var(--accent)]">
        {ui.contact.emailPrompt}
      </p>

      <div className="glass gs-in mt-8 rounded-[calc(var(--radius)*1.3)] p-6 sm:p-9">
        <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <img
            src={photoUrl}
            alt={ui.about.photoAlt}
            className="h-24 w-24 rounded-full border-2 border-[var(--accent)] object-cover object-top"
          />
          <div className="min-w-0">
            <h3 className="font-display letters-3d-soft text-2xl font-extrabold text-[var(--text)] sm:text-3xl">
              {name}
            </h3>
            <p className="mt-1 font-bold tracking-wide text-[var(--accent)]">{ui.hero.role}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold text-[var(--dim)]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={15} aria-hidden="true" /> {ui.contact.locationLine}
              </span>
              <span>{ui.contact.timezoneNote}</span>
            </p>
          </div>
        </div>
        <p className="mt-7 break-all text-lg font-bold text-[var(--text)] sm:text-2xl">{email}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a
            href={`mailto:${email}`}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)] shadow-[0_14px_34px_var(--glow)] hover:brightness-110"
            style={{ minHeight: 48 }}
          >
            <Send size={17} aria-hidden="true" /> {ui.extra.sendEmail}
          </a>
          <button
            type="button"
            onClick={copyEmail}
            aria-label={ui.contact.copyEmail}
            className="glass inline-flex items-center gap-2 rounded-full px-6 py-3 font-bold text-[var(--text)]"
            style={{ minHeight: 48 }}
          >
            {copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
            {copied ? ui.contact.copied : ui.contact.copyEmail}
          </button>
        </div>
        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <a
            href={PROFILE.linkedin}
            target="_blank"
            rel="noreferrer"
            className="hairline flex items-center gap-3 rounded-2xl border p-4 font-bold text-[var(--text)] transition hover:border-[var(--accent)]"
            style={{ minHeight: 56 }}
          >
            <Linkedin size={20} className="text-[var(--accent)]" aria-hidden="true" />
            LinkedIn · daniel-william-dev
            <ExternalLink size={15} className="ml-auto text-[var(--dim)]" aria-hidden="true" />
          </a>
          <a
            href={PROFILE.github}
            target="_blank"
            rel="noreferrer"
            className="hairline flex items-center gap-3 rounded-2xl border p-4 font-bold text-[var(--text)] transition hover:border-[var(--accent)]"
            style={{ minHeight: 56 }}
          >
            <Github size={20} className="text-[var(--accent)]" aria-hidden="true" />
            GitHub · Daniel-Willian-Silva
            <ExternalLink size={15} className="ml-auto text-[var(--dim)]" aria-hidden="true" />
          </a>
        </div>
      </div>
      <div className="mt-6">{resumeCard}</div>
    </section>
  );

  const selected = selectedProject
    ? projects.find((p) => p.id === selectedProject)
    : undefined;
  const selectedItem = selected ? ui.items[selected.id] : undefined;

  return (
    <div data-theme={theme} className="min-h-svh text-[var(--text)]">
      <GalaxyBackground theme={theme} />

      {/* Desktop: menu card, top-right corner */}
      <header className="glass fixed right-5 top-5 z-40 hidden rounded-3xl p-3 lg:block">
        <nav aria-label={ui.extra.mainNav} className="flex items-center gap-1">
          {navItems.map((item) => (
            <button
              key={item.view}
              type="button"
              onClick={() => go(item.view)}
              aria-current={view === item.view ? "page" : undefined}
              className={`rounded-full px-3.5 py-2 text-sm font-bold transition ${
                view === item.view
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "text-[var(--dim)] hover:text-[var(--text)]"
              }`}
              style={{ minHeight: 40 }}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="hairline mt-2.5 flex items-center justify-between gap-3 border-t pt-2.5">
          {themeSwitcher()}
          {languageSelect}
        </div>
      </header>

      {/* Mobile / tablet: compact top controls */}
      <div className="glass fixed right-3 top-3 z-40 flex items-center gap-2 rounded-full p-1.5 lg:hidden">
        {themeSwitcher(true)}
        {languageSelect}
      </div>

      {/* Sem overflow-x-clip aqui para a faixa marquee poder encostar nos
          dois lados da tela; o recorte horizontal fica no html/body
          (estilos/tema.css), então não surge rolagem lateral. */}
      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-32 sm:px-6 lg:px-10 lg:pb-20">
        {view === "home" && homeView}
        {view === "about" && aboutView}
        {view === "projects" && projectsView}
        {view === "skills" && skillsView}
        {view === "contact" && contactView}

        <footer className="hairline relative mt-20 flex flex-wrap items-center justify-between gap-3 border-t pt-6 text-sm font-semibold text-[var(--dim)]">
          <span>
            © {new Date().getFullYear()} {name} · {location}
          </span>
          <button
            type="button"
            onClick={() => go("home")}
            className="font-bold text-[var(--accent)]"
            style={{ minHeight: 36 }}
          >
            {ui.contact.backToTop} ↑
          </button>
        </footer>
      </main>

      {/* Mobile: bottom menu */}
      <nav
        aria-label={ui.extra.mainNav}
        className="glass fixed inset-x-3 bottom-3 z-40 rounded-3xl pb-safe lg:hidden"
      >
        <div className="grid grid-cols-5">
          {navItems.map((item) => (
            <button
              key={item.view}
              type="button"
              onClick={() => go(item.view)}
              aria-current={view === item.view ? "page" : undefined}
              className={`flex flex-col items-center gap-1 rounded-3xl px-1 py-2.5 text-[11px] font-bold transition ${
                view === item.view ? "text-[var(--accent)]" : "text-[var(--dim)]"
              }`}
              style={{ minHeight: 56 }}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Hidden edit-area dot */}
      <button
        type="button"
        aria-label={ui.extra.editArea}
        title={ui.extra.editArea}
        onClick={() => setEditOpen(true)}
        className="fixed bottom-24 left-3 z-40 flex h-9 w-9 items-center justify-center lg:bottom-5"
      >
        <span
          aria-hidden="true"
          className="block h-2 w-2 rounded-full bg-[var(--accent)] opacity-40 transition hover:opacity-100"
        />
      </button>

      {/* Project case-study modal */}
      {selected && selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`${ui.extra.details}: ${selected.name}`}
          onClick={() => setSelectedProject(null)}
        >
          <article
            className="glass max-h-[92svh] w-full max-w-3xl overflow-y-auto rounded-t-[28px] p-6 sm:rounded-[28px] sm:p-9"
            style={{ background: "var(--surface-solid)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-extrabold tracking-[0.22em] text-[var(--accent)]">
                  {selected.number} · {selectedItem.category}
                </p>
                <h3 className="font-display letters-3d-soft mt-2 text-3xl font-extrabold text-[var(--text)]">
                  {selected.name}
                </h3>
                <p className="mt-1 font-bold text-[var(--accent)]">{selectedItem.fullName}</p>
              </div>
              <button
                type="button"
                aria-label={ui.extra.close}
                onClick={() => setSelectedProject(null)}
                className="glass flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text)]"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <p className="mt-5 text-lg leading-relaxed text-[var(--dim)]">
              {overrides.projects?.[selected.id] || selectedItem.description}
            </p>
            <div className="mt-7 grid gap-4 sm:grid-cols-3">
              {[
                [ui.extra.challenge, selectedItem.challenge],
                [ui.extra.approach, selectedItem.approach],
                [ui.extra.outcome, selectedItem.outcome],
              ].map(([label, text]) => (
                <div key={label} className="hairline rounded-2xl border p-4">
                  <h4 className="text-[11px] font-extrabold tracking-[0.2em] text-[var(--accent)]">
                    {label.toUpperCase()}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{text}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 grid grid-cols-3 gap-4">
              {selectedItem.metrics.map((m: any) => (
                <div key={m.label} className="text-center">
                  <p className="font-display text-xl font-extrabold text-[var(--text)] sm:text-2xl">
                    {m.value}
                  </p>
                  <p className="mt-1 text-xs font-bold text-[var(--dim)]">{m.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-2">
              {selected.stack.map((s: string) => (
                <span
                  key={s}
                  className="hairline rounded-full border px-3 py-1.5 text-xs font-bold text-[var(--text)]"
                >
                  {s}
                </span>
              ))}
              <a
                href={LINKS.projects[selected.id] || selected.github}
                target="_blank"
                rel="noreferrer"
                className="ml-auto inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)] hover:brightness-110"
                style={{ minHeight: 44 }}
              >
                <Github size={17} aria-hidden="true" /> {ui.projects.githubLabel}
              </a>
            </div>
          </article>
        </div>
      )}

      {/* Résumé modal */}
      {resumeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={ui.resumeModal.title}
          onClick={() => setResumeOpen(false)}
        >
          <article
            className="glass flex max-h-[94svh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px]"
            style={{ background: "var(--surface-solid)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 p-5 sm:p-6">
              <div className="min-w-0">
                <h3 className="font-display truncate font-bold text-[var(--text)]">
                  {ui.resumeModal.title}
                </h3>
                <p className="truncate text-sm text-[var(--dim)]">{ui.resumeModal.subtitle}</p>
              </div>
              <a
                href={resumeUrl}
                download="Curriculo_Daniel_William.pdf"
                className="ml-auto inline-flex shrink-0 items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] hover:brightness-110"
                style={{ minHeight: 42 }}
              >
                <Download size={15} aria-hidden="true" /> {ui.contact.downloadResume}
              </a>
              <button
                type="button"
                aria-label={ui.resumeModal.close}
                onClick={() => setResumeOpen(false)}
                className="glass flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text)]"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto px-5 pb-6 sm:px-6">
              <PdfViewer src={resumeUrl} ariaLabel={ui.resumeModal.title} />
              <a
                href={resumeUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-2 font-bold text-[var(--accent)]"
                style={{ minHeight: 40 }}
              >
                {ui.resumeModal.openNewTab} <ExternalLink size={15} aria-hidden="true" />
              </a>
            </div>
          </article>
        </div>
      )}

      {editOpen && (
        <EditPanel
          hasPassword={Boolean(stateQuery.data?.hasPassword)}
          passwordEnvRequired={Boolean(stateQuery.data?.envRequired)}
          saved={saved}
          projectDefaults={projects.map((p) => ({
            id: p.id,
            name: p.name,
            description: ui.items[p.id].description as string,
          }))}
          defaults={{
            name: PROFILE.name,
            email: PROFILE.email,
            location: PROFILE.location,
            topline: ui.hero.topline,
            availability: ui.hero.availability,
            description: `${ui.hero.descriptionTop} ${ui.hero.descriptionBottom}`,
            about: (ui.about.paragraphs as string[]).join("\n\n"),
          }}
          onDraft={setDraft}
          onClose={() => {
            setDraft(null);
            setEditOpen(false);
          }}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ["state"] });
          }}
        />
      )}
    </div>
  );
}

// ===== Painel de modificação escondido (só senha, pelo pontinho) =====
// Local: na primeira abertura define a senha. Na Vercel: a senha vem das
// variáveis de ambiente do projeto (fora do código); sem elas, o painel
// fica bloqueado e ninguém consegue criar a senha pelo site.
// Depois de entrar: editar com prévia, salvar/publicar e restaurar.

function EditPanel(props: {
  hasPassword: boolean;
  // true = site na Vercel sem senha configurada nas variáveis de ambiente.
  passwordEnvRequired: boolean;
  saved: Overrides;
  defaults: Required<Omit<Overrides, "projects">>;
  projectDefaults: Array<{ id: string; name: string; description: string }>;
  onDraft: (draft: Overrides | null) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [fields, setFields] = useState(() => ({
    name: props.saved.name ?? props.defaults.name,
    email: props.saved.email ?? props.defaults.email,
    location: props.saved.location ?? props.defaults.location,
    topline: props.saved.topline ?? props.defaults.topline,
    availability: props.saved.availability ?? props.defaults.availability,
    description: props.saved.description ?? props.defaults.description,
    about: props.saved.about ?? props.defaults.about,
    projects: Object.fromEntries(
      props.projectDefaults.map((p) => [p.id, props.saved.projects?.[p.id] ?? p.description]),
    ) as Record<string, string>,
  }));

  const pushDraft = (next: typeof fields) => {
    setFields(next);
    props.onDraft({ ...next });
  };

  const authError = (code: string | null, lockedSeconds: number) => {
    if (code === "wrong") return "Senha incorreta. Tente novamente.";
    if (code === "locked")
      return `Muitas tentativas. Painel bloqueado por ${Math.ceil(lockedSeconds / 60)} min.`;
    if (code === "already-set") return "A senha já foi definida. Entre com ela.";
    if (code === "not-set") return "Nenhuma senha definida ainda.";
    if (code === "env-required")
      return "Painel bloqueado.";
    if (code === "weak") return "A senha precisa ter pelo menos 6 caracteres.";
    return "Não foi possível entrar. Tente de novo.";
  };

  const setup = useMutation({
    mutationFn: () => api.setupPassword({ password }),
    onSuccess: (res) => {
      if (res.ok && res.token) {
        setToken(res.token);
        setError("");
        props.onSaved();
      } else setError(authError(res.error, res.lockedSeconds));
    },
    onError: () => setError("Não foi possível definir a senha. Tente de novo."),
  });

  const login = useMutation({
    mutationFn: () => api.login({ password }),
    onSuccess: (res) => {
      if (res.ok && res.token) {
        setToken(res.token);
        setError("");
      } else setError(authError(res.error, res.lockedSeconds));
    },
    onError: () => setError("Não foi possível entrar. Tente de novo."),
  });

  const save = useMutation({
    mutationFn: () => {
      // Save only what Daniel actually changed, so untouched fields keep
      // following the selected language instead of freezing one language.
      const content: Overrides = {};
      (Object.keys(props.defaults) as Array<keyof typeof props.defaults>).forEach((key) => {
        if (fields[key] !== props.defaults[key]) content[key] = fields[key];
      });
      const changedProjects = Object.fromEntries(
        props.projectDefaults
          .filter((p) => fields.projects[p.id] !== p.description)
          .map((p) => [p.id, fields.projects[p.id] ?? ""]),
      );
      if (Object.keys(changedProjects).length) content.projects = changedProjects;
      return api.saveContent({ token: token ?? "", content });
    },
    onSuccess: (res) => {
      if (res.ok) {
        setNotice("Salvo.");
        setError("");
        props.onSaved();
      } else if (res.error === "invalid-email") setError("E-mail inválido. Confira o endereço.");
      else setError("Sessão expirada. Feche e entre novamente com sua senha.");
    },
    onError: () => setError("Não foi possível salvar. Tente de novo."),
  });

  const restore = useMutation({
    mutationFn: () => api.resetContent({ token: token ?? "" }),
    onSuccess: (res) => {
      if (res.ok) {
        const fresh = {
          ...props.defaults,
          projects: Object.fromEntries(
            props.projectDefaults.map((p) => [p.id, p.description]),
          ) as Record<string, string>,
        };
        setFields(fresh);
        props.onDraft(null);
        setNotice("Restaurado.");
        setError("");
        props.onSaved();
      } else setError("Sessão expirada. Feche e entre novamente com sua senha.");
    },
    onError: () => setError("Não foi possível restaurar. Tente de novo."),
  });

  const submitAuth = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!props.hasPassword) {
      if (password.length < 6) return setError("A senha precisa ter pelo menos 6 caracteres.");
      if (password !== confirm) return setError("As senhas não conferem. Digite a mesma senha duas vezes.");
      setup.mutate();
    } else {
      if (!password) return setError("Digite sua senha.");
      login.mutate();
    }
  };

  const submitSave = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(fields.email.trim()))
      return setError("E-mail inválido. Confira o endereço antes de salvar.");
    if (!fields.name.trim()) return setError("O nome não pode ficar vazio.");
    save.mutate();
  };

  const inputCls =
    "hairline w-full rounded-2xl border bg-transparent px-4 py-2.5 font-semibold text-[var(--text)] outline-none focus:border-[var(--accent)]";
  const labelCls = "mb-1.5 block text-sm font-bold text-[var(--text)]";

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/65 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Área de modificação"
    >
      <div
        className="glass max-h-[94svh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] p-6 sm:rounded-[28px] sm:p-8"
        style={{ background: "var(--surface-solid)" }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-display inline-flex items-center gap-2 text-xl font-extrabold text-[var(--text)]">
              <Lock size={19} className="text-[var(--accent)]" aria-hidden="true" />
              Área de modificação
            </h3>
          </div>
          <button
            type="button"
            aria-label="Fechar área de modificação"
            onClick={props.onClose}
            className="glass flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text)]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-2xl bg-red-500/15 px-4 py-3 font-bold text-red-600 dark:text-red-300">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-4 rounded-2xl bg-[var(--accent)]/15 px-4 py-3 font-bold text-[var(--text)]">
            {notice}
          </p>
        )}

        {!token && props.passwordEnvRequired ? (
          // Na Vercel sem variável de ambiente, o painel fica bloqueado.
          <p className="mt-6 text-sm font-semibold text-[var(--dim)]">
            Painel bloqueado.
          </p>
        ) : !token ? (
          <form onSubmit={submitAuth} className="mt-6 space-y-4">
            <div>
              <label htmlFor="edit-password" className={labelCls}>
                {props.hasPassword ? "Sua senha" : "Defina sua senha"}
              </label>
              <input
                id="edit-password"
                type="password"
                autoComplete={props.hasPassword ? "current-password" : "new-password"}
                {...FIELDS.setupPassword.password}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputCls}
                style={{ minHeight: 48 }}
              />
            </div>
            {!props.hasPassword && (
              <div>
                <label htmlFor="edit-confirm" className={labelCls}>
                  Repita a senha
                </label>
                <input
                  id="edit-confirm"
                  type="password"
                  autoComplete="new-password"
                  {...FIELDS.setupPassword.password}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className={inputCls}
                  style={{ minHeight: 48 }}
                />
              </div>
            )}
            <button
              type="submit"
              disabled={setup.isPending || login.isPending}
              className="w-full rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)] hover:brightness-110 disabled:opacity-60"
              style={{ minHeight: 50 }}
            >
              {props.hasPassword ? "Entrar" : "Definir senha e entrar"}
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={submitSave} className="mt-6 space-y-4">
              {(
                [
                  ["name", "Nome exibido"],
                  ["email", "E-mail de contato"],
                  ["location", "Localização"],
                  ["topline", "Frase do topo (hero)"],
                  ["availability", "Disponibilidade"],
                  ["description", "Descrição do hero"],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label htmlFor={`edit-${key}`} className={labelCls}>
                    {label}
                  </label>
                  <input
                    id={`edit-${key}`}
                    {...FIELDS.saveContent.content[key]}
                    type={key === "email" ? "email" : "text"}
                    value={fields[key]}
                    onChange={(e) => pushDraft({ ...fields, [key]: e.target.value })}
                    className={inputCls}
                    style={{ minHeight: 46 }}
                  />
                </div>
              ))}
              <div>
                <label htmlFor="edit-about" className={labelCls}>
                  Sobre mim (separe parágrafos com linha em branco)
                </label>
                <textarea
                  id="edit-about"
                  {...FIELDS.saveContent.content.about}
                  rows={7}
                  value={fields.about}
                  onChange={(e) => pushDraft({ ...fields, about: e.target.value })}
                  className={inputCls}
                />
              </div>
              {props.projectDefaults.map((p) => (
                <div key={p.id}>
                  <label htmlFor={`edit-project-${p.id}`} className={labelCls}>
                    Descrição do projeto {p.name}
                  </label>
                  <textarea
                    id={`edit-project-${p.id}`}
                    maxLength={1200}
                    rows={3}
                    value={fields.projects[p.id] ?? ""}
                    onChange={(e) =>
                      pushDraft({
                        ...fields,
                        projects: { ...fields.projects, [p.id]: e.target.value },
                      })
                    }
                    className={inputCls}
                  />
                </div>
              ))}
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="submit"
                  disabled={save.isPending}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)] hover:brightness-110 disabled:opacity-60"
                  style={{ minHeight: 48 }}
                >
                  <Save size={17} aria-hidden="true" /> Salvar e publicar
                </button>
                <button
                  type="button"
                  disabled={restore.isPending}
                  onClick={() => restore.mutate()}
                  className="glass inline-flex items-center gap-2 rounded-full px-6 py-3 font-bold text-[var(--text)] disabled:opacity-60"
                  style={{ minHeight: 48 }}
                >
                  <RotateCcw size={17} aria-hidden="true" /> Restaurar original
                </button>
              </div>
            </form>

          </>
        )}
      </div>
    </div>
  );
}
